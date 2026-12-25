import * as THREE from 'three';
import { simulate, castle, cloneState, ROCKS, KINDS, LANDS, PER_LAND, LEVELS, bestShot, rng, SOLID } from './sim.js';

const $ = id => document.getElementById(id);
const TEST = location.search.includes('test');
const app = $('app'), cv = $('cv');

// ---------------- save ----------------
const SKEY = 'keepfall_v1';
let saved = {}; try { saved = JSON.parse(localStorage.getItem(SKEY) || '{}'); } catch (e) { }
const save = Object.assign({ unlocked: 1, stars: {}, coins: 0, inv: { boulder: 2, iron: 1, bomb: 1 }, up: { heart: 0, rock: 0 }, daily: '', tut: 0, music: 1 }, saved);
const persist = () => { try { localStorage.setItem(SKEY, JSON.stringify(save)); } catch (e) { } };

// ---------------- renderer ----------------
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.5));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 9 / 16, 0.5, 400);
const hemi = new THREE.HemisphereLight(0xdcefff, 0x7a5a3a, 1.35); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1d6, 2.6);
sun.position.set(-14, 26, 18); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 26, bottom: -14, near: 1, far: 90 });
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
scene.add(sun); scene.add(sun.target);
const fill = new THREE.DirectionalLight(0xbcd8ff, 0.55); fill.position.set(12, 8, 10); scene.add(fill);

function resize() {
  const w = app.clientWidth, h = app.clientHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); fitCamera();
}
window.addEventListener('resize', resize);

// ---------------- assets ----------------
const texLoader = new THREE.TextureLoader();
const TEX = {};
function loadTex(name) {
  return new Promise(res => texLoader.load(`a/t_${name}.jpg`, t => {
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; TEX[name] = t; res();
  }, undefined, () => res()));
}
const MODELS = {};
async function loadModel(name) { const r = await fetch(`a/m/${name}.json`); MODELS[name] = await r.json(); }
let LEVELROCKS = {};

// voxel model -> merged geometry (only exposed faces), front turned to +Z, feet at y=0
function voxelGeometry(m, height, sat = 1.18) {
  const [X, Y, Z] = m.dims; const s = height / Y;
  const set = new Set(m.v.map(v => v[0] + ',' + v[1] + ',' + v[2]));
  const pos = [], nor = [], col = [];
  const faces = [
    [[1, 0, 0], [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]]], [[-1, 0, 0], [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]]],
    [[0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]], [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]],
    [[0, 0, 1], [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]]], [[0, 0, -1], [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]]]];
  const c = new THREE.Color(), hsl = {};
  for (const [x, y, z, hex] of m.v) {
    c.setHex(parseInt(hex, 16)); c.getHSL(hsl); c.setHSL(hsl.h, Math.min(1, hsl.s * sat), Math.min(1, (hsl.l - .5) * 1.1 + .5));
    for (const [n, q] of faces) {
      if (set.has((x + n[0]) + ',' + (y + n[1]) + ',' + (z + n[2]))) continue;
      const shade = n[1] > 0 ? 1.0 : n[1] < 0 ? .7 : .9;
      const v = q.map(p => [(x + p[0] - X / 2) * s, (y + p[1]) * s, (z + p[2] - Z / 2) * s]);
      for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...v[i]); nor.push(...n); col.push(c.r * shade, c.g * shade, c.b * shade); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.rotateY(-Math.PI / 2); // models face +X
  return g;
}
const GEO = {};
const charMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: 0 });

// ---------------- audio ----------------
const AC = window.AudioContext ? new AudioContext() : null;
const SFX = {};
async function loadSfx(n) { try { const r = await fetch(`a/s/${n}.mp3`); SFX[n] = await AC.decodeAudioData(await r.arrayBuffer()); } catch (e) { } }
function play(n, vol = 1, rate = 1) {
  if (!AC || !SFX[n] || TEST) return;
  const s = AC.createBufferSource(); s.buffer = SFX[n]; s.playbackRate.value = rate * (0.94 + Math.random() * .12);
  const g = AC.createGain(); g.gain.value = vol; s.connect(g).connect(AC.destination); s.start();
}
const music = new Audio('a/s/music.mp3'); music.loop = true; music.volume = .32;
function unlockAudio() { if (AC && AC.state !== 'running') AC.resume(); if (save.music && music.paused && !TEST) music.play().catch(() => { }); }
window.addEventListener('pointerdown', unlockAudio);

// ---------------- world ----------------
const box = new THREE.BoxGeometry(1, 1, 1);
let landKey = 'grass';
const ground = new THREE.Group(); scene.add(ground);
function buildGround(key) {
  ground.clear();
  const top = key === 'snow' ? 'snow' : key === 'sand' ? 'sandf' : 'grasstop';
  const side = key === 'snow' ? 'dirt' : key === 'sand' ? 'sand' : 'grassside';
  const mats = [TEX[side], TEX[side], TEX[top], TEX.dirt, TEX[side], TEX[side]].map(t => new THREE.MeshStandardMaterial({ map: t, roughness: .9 }));
  const pathMat = new THREE.MeshStandardMaterial({ map: TEX[key === 'sand' ? 'sand' : 'cobble'], roughness: .9 });
  const cells = [], trees = []; const R = rng(key.length * 77 + 3);
  for (let x = -24; x <= 24; x++) for (let z = -16; z <= 24; z++) {
    let h = 0; const ax = Math.abs(x);
    if (z < -2) h = 1 + Math.floor((-z - 2) / 3);
    if (ax > 9) h = Math.max(h, 1 + Math.floor((ax - 9) / 3) - (z > 8 ? 1 : 0));
    if (h > 0 && R() < .18) h += 1;
    h = Math.min(h, 5);
    const path = Math.abs(x - Math.round(Math.sin(z * .35) * 1.2)) <= 1 && z > 3;
    cells.push([x, z, h, path]);
    if (h > 0 && h < 4 && R() < .07 && (ax > 10 || z < -4)) trees.push([x, h, z, R()]);
  }
  let n = 0; for (const c of cells) n += c[2] + 1;
  const im = new THREE.InstancedMesh(box, mats, n); const pm = new THREE.InstancedMesh(box, pathMat, cells.filter(c => c[3]).length);
  const M = new THREE.Matrix4(); let i = 0, j = 0;
  for (const [x, z, h, path] of cells) {
    if (path) { M.makeTranslation(x, -0.5, z); pm.setMatrixAt(j++, M); }
    for (let y = path ? 0 : -1; y < h; y++) { if (y === -1 || !path) { M.makeTranslation(x, y + .5 - (y === -1 ? 0 : 0), z); im.setMatrixAt(i++, M); } }
  }
  im.count = i; im.receiveShadow = true; im.castShadow = true; pm.receiveShadow = true;
  ground.add(im, pm);
  if (GEO.tree && key !== 'sand') for (const [x, h, z, r] of trees) { const t = new THREE.Mesh(GEO.tree, charMat); t.position.set(x, h, z); t.rotation.y = r * 6.28; t.scale.setScalar(.8 + r * .6); t.castShadow = true; ground.add(t); }
}

// castle rendering
const castleG = new THREE.Group(); scene.add(castleG);
const TYPES = [1, 2, 3, 4, 5, 6, 9];
let blockMesh = {}; let bpos = []; const flags = []; // per block render pos
function typeTex(t) {
  if (t === 1) return landKey === 'sand' ? TEX.sand : TEX.stone;
  if (t === 6) return landKey === 'snow' ? TEX.ice : landKey === 'sand' ? TEX.sand : TEX.moss;
  return { 2: TEX.plank, 3: TEX.gold, 4: TEX.iron, 5: TEX.roof, 9: TEX.beam }[t];
}
function buildCastleMeshes() {
  castleG.clear(); blockMesh = {}; flags.length = 0;
  if (GEO.flag) for (const b of S.blocks) if (b.t === 5 && (b.x === 0 || b.x === S.W - 1)) { const f = new THREE.Mesh(GEO.flag, charMat); f.castShadow = true; castleG.add(f); flags.push({ f, b }); }
  for (const t of TYPES) {
    const n = S.blocks.filter(b => b.t === t).length; if (!n) continue;
    const mat = new THREE.MeshStandardMaterial({ map: typeTex(t), roughness: t === 3 ? .35 : .8, metalness: t === 4 ? .3 : 0, color: t === 9 ? 0xd8b088 : 0xffffff });
    const m = new THREE.InstancedMesh(box, mat, n * (t === 9 ? 1 : 3));
    m.castShadow = t !== 9; m.receiveShadow = true; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(m.count * 3).fill(1), 3);
    castleG.add(m); blockMesh[t] = m;
  }
}
const ox = () => -S.W / 2 + .5;
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3(), tmpC = new THREE.Color();
function updateCastleMeshes() {
  const idx = {}; for (const t in blockMesh) idx[t] = 0;
  const pul = .5 + .5 * Math.sin(performance.now() / 120); const redC = new THREE.Color(1.0, .55 + pul * .2, .5 + pul * .2), white = new THREE.Color(1, 1, 1), hot = new THREE.Color(1.25, 1.15, .55);
  for (const b of S.blocks) {
    if (!b.alive && !(b.dying > 0)) continue;
    const m = blockMesh[b.t]; if (!m) continue;
    const p = bpos[b.id];
    const sc = b.dying > 0 ? b.dying : 1;
    const col = previewFall.has(b.id) ? redC : aimCells.has(b.x + ',' + b.y) && b.alive ? hot : white;
    if (b.t === 9) {
      tmpS.set(sc, sc, .3 * sc); tmpP.set(ox() + p[0], p[1] + .5, -1.35);
      tmpM.compose(tmpP, tmpQ, tmpS); m.setMatrixAt(idx[9], tmpM); m.setColorAt(idx[9], col); idx[9]++;
    } else {
      for (const z of [1, 0, -1]) {
        tmpS.set(sc, sc, sc); tmpP.set(ox() + p[0], p[1] + .5, z);
        tmpM.compose(tmpP, tmpQ, tmpS); m.setMatrixAt(idx[b.t], tmpM); m.setColorAt(idx[b.t], col); idx[b.t]++;
      }
    }
  }
  for (const { f, b } of flags) { f.visible = b.alive; const p = bpos[b.id]; f.position.set(ox() + p[0] + (b.x === 0 ? -.3 : .3), p[1] + 1, -1.1); f.rotation.y = .4 + Math.sin(performance.now() / 500 + b.x) * .08; }
  for (const t in blockMesh) { const m = blockMesh[t]; m.count = idx[t]; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
}

// aim highlight cubes (glowing)
const aimMat = new THREE.MeshBasicMaterial({ color: 0xffe14a, transparent: true, opacity: .38, depthWrite: false });
const aimBoxes = []; for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.06, 3.08), aimMat); m.visible = false; scene.add(m); aimBoxes.push(m); }

// debris (voxel chunks)
const DEB_N = 700;
const debMat = new THREE.MeshStandardMaterial({ map: null, roughness: .8 });
const deb = new THREE.InstancedMesh(new THREE.BoxGeometry(.32, .32, .32), debMat, DEB_N);
deb.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(DEB_N * 3).fill(1), 3);
deb.castShadow = true; deb.frustumCulled = false; scene.add(deb);
const debris = [];
const BLOCKCOL = { 1: 0xa9a49c, 2: 0xa8703c, 3: 0xffcc33, 4: 0x55585e, 5: 0xc4513a, 6: 0x86a05a, 9: 0x7a5636, red: 0xd63a2c, iron: 0xb8bcc4, skin: 0xf2c49a, dust: 0xe9e2d4 };
function burst(x, y, z, colHex, n, power = 1, size = 1) {
  for (let i = 0; i < n; i++) {
    if (debris.length >= DEB_N) debris.shift();
    debris.push({ p: new THREE.Vector3(x + (Math.random() - .5) * .8, y + (Math.random() - .5) * .8, z + (Math.random() - .5) * 1.2), v: new THREE.Vector3((Math.random() - .5) * 7 * power, (Math.random() * 6 + 2) * power, (Math.random() * 4 + 1) * power), r: new THREE.Vector3(Math.random() * 6, Math.random() * 6, 0), s: (.5 + Math.random() * .7) * size, c: new THREE.Color(colHex).multiplyScalar(.85 + Math.random() * .3), life: 2.2 + Math.random() });
  }
}
function updateDebris(dt) {
  const e = new THREE.Euler();
  for (let i = debris.length - 1; i >= 0; i--) {
    const d = debris[i]; d.life -= dt; if (d.life <= 0) { debris.splice(i, 1); continue; }
    d.v.y -= 22 * dt; d.p.addScaledVector(d.v, dt);
    if (d.p.y < .16) { d.p.y = .16; d.v.y *= -.3; d.v.x *= .6; d.v.z *= .6; }
    d.r.x += d.v.z * dt; d.r.y += d.v.x * dt;
  }
  for (let i = 0; i < DEB_N; i++) {
    const d = debris[i];
    if (!d) { tmpM.makeScale(0, 0, 0); deb.setMatrixAt(i, tmpM); continue; }
    const s = d.s * Math.min(1, d.life * 2);
    e.set(d.r.x, d.r.y, 0); tmpQ.setFromEuler(e); tmpS.set(s, s, s); tmpM.compose(d.p, tmpQ, tmpS);
    deb.setMatrixAt(i, tmpM); deb.setColorAt(i, d.c);
  }
  tmpQ.identity();
  deb.instanceMatrix.needsUpdate = true; deb.instanceColor.needsUpdate = true;
}

// rock projectile: a voxel ball
function rockGeo(r, palette) {
  const v = []; const R = rng(r * 31 + palette.length);
  for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) for (let z = -r; z <= r; z++) if (x * x + y * y + z * z <= r * r + .5) v.push([x + r, y + r, z + r, palette[Math.floor(R() * palette.length)]]);
  return voxelGeometry({ dims: [2 * r + 1, 2 * r + 1, 2 * r + 1], v }, 1, 1);
}
const ROCKGEO = {};
let rockMesh = null;

// characters
const solMeshes = new Map();
function makeSol(s) {
  const geo = s.kind === 'K' ? GEO.king : s.kind === 'a' ? GEO.archer : GEO.soldier;
  const m = new THREE.Mesh(geo, charMat); m.castShadow = true; m.receiveShadow = true;
  if (s.kind === 'k') { m.scale.setScalar(1.12); }
  const g = new THREE.Group(); g.add(m); scene.add(g);
  return { g, m, rx: s.x, ry: s.y, walkT: 0, flash: 0, bob: Math.random() * 6, dir: 1, wait: 1 + Math.random() * 2, panic: 0 };
}
const knightTint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .4, metalness: .25, color: 0xb9c6ff });

let catapult;

// ---------------- level state ----------------
let S = null;            // sim state
let level = 1, daily = false;
let rocksLeft = 0, shotsUsed = 0, par = 3, hearts = 3, coinsRun = 0;
let phase = 'menu';      // menu | aim | fly | fall | end
let sel = 'stone';
let previewFall = new Set(), aimCells = new Set(), previewRes = null;
let aim = null;          // {x,y}
let playback = null;
const archers = new Map(); // id -> timer
let castleTop = 10;
let shake = 0;
let idleT = 0, tutStep = 0;

function startLevel(n, isDaily = false) {
  level = n; daily = isDaily;
  const land = isDaily ? LANDS[new Date().getDate() % 3] : LANDS[Math.floor((n - 1) / PER_LAND)];
  const newLand = land.key;
  if (newLand !== landKey || !ground.children.length) { landKey = newLand; buildGround(landKey); }
  const L = LEVELROCKS[n] || {};
  S = isDaily ? castle(10 + (dayIndex() % 14), dayIndex() * 7717 + 5) : castle(n, L.seed || undefined);
  par = isDaily ? Math.ceil(S.sol.length * 1.4) + 2 : (L.par || 6);
  rocksLeft = par + 2 + save.up.rock;
  shotsUsed = 0; hearts = 3 + save.up.heart; coinsRun = 0;
  bpos = S.blocks.map(b => [b.x, b.y]);
  S.blocks.forEach(b => b.dying = 0);
  buildCastleMeshes();
  for (const v of solMeshes.values()) scene.remove(v.g);
  solMeshes.clear();
  for (const s of S.sol) solMeshes.set(s.id, makeSol(s));
  archers.clear();
  const aRate = Math.max(7, 11 - n * .17);
  for (const s of S.sol) if (s.kind === 'a') archers.set(s.id, { t: aRate + 3, rate: aRate });
  castleTop = Math.max(...S.blocks.map(b => b.y)) + 1;
  previewFall.clear(); aimCells.clear(); aim = null; playback = null;
  sel = 'stone';
  phase = 'aim';
  fitCamera();
  showHud(true); buildBar(); updateHud();
  $('sign').textContent = isDaily ? 'DAILY' : n % PER_LAND === 0 ? `KING ${n}` : `CASTLE ${n}`;
  idleT = 0; tutStep = 0;
  $('tip').style.display = 'none';
  if (!isDaily && n === 1 && save.tut < 1) startTutorial();
  else if (!isDaily && n === 2 && save.tut < 2) tip('Both legs hold it up. Cut both!', 4);
  else if (!isDaily && n === 3 && save.tut < 3) tip('The archer shoots your catapult. Get him!', 4);
  if (!isDaily && n === 8) tip(`The King has ${S.sol.find(s => s.kind === 'K')?.hp || 4} hearts: drop that many blocks on him!`, 4);
}
function dayIndex() { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); }

// ---------------- camera ----------------
const camLook = new THREE.Vector3(); let camAz = .38, camD = 20, camTilt = .36;
function fitCamera() {
  if (!S) { camera.position.set(0, 9, 34); camLook.set(0, 6, 0); camera.lookAt(camLook); return; }
  const H = castleTop + 1.5, W = S.W + 2;
  const vfov = camera.fov * Math.PI / 180, hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect);
  // castle should fill ~62% of height between HUD and bar; also fit width
  const distH = (H / .56) / 2 / Math.tan(vfov / 2), distW = (W / .9) / 2 / Math.tan(hfov / 2);
  const d = Math.max(distH, distW, 12);
  const tilt = .36, az = .38;
  camLook.set(.4, H * .34, 0);
  camAz = az; camD = d; camTilt = tilt;
  camera.position.set(camLook.x + Math.sin(az) * Math.cos(tilt) * d * 1.06, camLook.y + d * Math.sin(tilt), Math.cos(az) * Math.cos(tilt) * d * 1.06);
  camera.lookAt(camLook);
  camera.updateMatrixWorld();
  if (catapult) {
    // stand the catapult on the ground just above the ammo bar
    ray.setFromCamera(new THREE.Vector2(-0.3, -0.66), camera);
    const hit = new THREE.Vector3(); ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit);
    catapult.position.set(hit.x, 0, Math.max(3, hit.z)); catapult.scale.setScalar(Math.max(.6, d / 36));
    catapult.rotation.y = Math.atan2(-hit.x, -Math.max(3, hit.z)) + Math.PI;
  }
  sun.target.position.set(0, H * .4, 0);
}

// ---------------- HUD ----------------
function showHud(on) {
  $('hud').style.display = on ? 'block' : 'none'; $('bar').style.display = on ? 'flex' : 'none'; $('rocksLbl').style.display = on ? 'block' : 'none';
  $('labels').style.display = on ? 'block' : 'none';
}
const ICON = { stone: 'i_rock', boulder: 'i_boulder', iron: 'i_iron', bomb: 'i_bomb' };
function buildBar() {
  const bar = $('bar'); bar.innerHTML = '';
  for (const r of ['stone', 'boulder', 'iron', 'bomb']) {
    const b = document.createElement('button'); b.className = 'slot'; b.dataset.r = r;
    b.innerHTML = `<b style="background-image:url(a/ui/${ICON[r]}.webp)"></b><span class="txt"></span>`;
    b.onpointerdown = e => { e.stopPropagation(); if (r !== 'stone' && !save.inv[r]) { tip('Buy more in the SHOP', 1.5); return; } sel = r; play('coin', .3, 1.6); updateHud(); refreshPreview(); };
    bar.appendChild(b);
  }
}
function updateHud() {
  $('hearts').innerHTML = ''; const mh = 3 + save.up.heart;
  for (let i = 0; i < mh; i++) { const e = document.createElement('i'); if (i >= hearts) e.className = 'off'; $('hearts').appendChild(e); }
  $('coinN').textContent = save.coins + coinsRun;
  $('foeN').textContent = S ? S.sol.filter(s => s.alive).length : 0;
  $('rocksLbl').textContent = `ROCKS ${rocksLeft}`;
  for (const b of $('bar').children) {
    const r = b.dataset.r; b.classList.toggle('sel', r === sel);
    const n = r === 'stone' ? rocksLeft : save.inv[r];
    b.classList.toggle('off', r !== 'stone' && !n);
    b.querySelector('span').textContent = r === 'stone' ? '' : 'x' + n;
  }
}
let tipTimer = 0;
function tip(t, sec = 3) { const e = $('tip'); e.textContent = t; e.style.display = 'block'; tipTimer = sec; }
function combo(t) { const e = $('combo'); e.textContent = t; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
function popAt(wx, wy, wz, text, cls = '') {
  const p = project(wx, wy, wz); const e = document.createElement('div'); e.className = 'pop txt ' + cls; e.textContent = text;
  e.style.left = p.x + 'px'; e.style.top = p.y + 'px'; $('labels').appendChild(e); setTimeout(() => e.remove(), 1000);
}
function coinFly(wx, wy, wz, n) {
  const p = project(wx, wy, wz); const t = $('coins').getBoundingClientRect(), a = app.getBoundingClientRect();
  for (let i = 0; i < Math.min(n, 6); i++) {
    const e = document.createElement('div'); e.className = 'coinfly'; e.style.left = (p.x - 13 + (Math.random() - .5) * 30) + 'px'; e.style.top = (p.y - 13) + 'px';
    app.appendChild(e);
    setTimeout(() => { e.style.left = (t.left - a.left + 4) + 'px'; e.style.top = (t.top - a.top + 4) + 'px'; e.style.opacity = .6; }, 30 + i * 60);
    setTimeout(() => { e.remove(); }, 720 + i * 60);
  }
  setTimeout(() => play('coin', .5), 600);
}
const _v = new THREE.Vector3();
function project(x, y, z) { _v.set(x, y, z).project(camera); return { x: (_v.x * .5 + .5) * app.clientWidth, y: (-_v.y * .5 + .5) * app.clientHeight, z: _v.z }; }

// labels over enemies
const labEls = new Map();
function updateLabels() {
  const L = $('labels');
  const seen = new Set();
  if (S && phase !== 'menu') for (const s of S.sol) {
    if (!s.alive) continue; seen.add(s.id);
    let e = labEls.get(s.id); if (!e) { e = document.createElement('div'); e.className = 'lab txt'; L.appendChild(e); labEls.set(s.id, e); }
    const sm = solMeshes.get(s.id);
    const h = s.kind === 'K' ? 2.25 : 2.05;
    const p = project(ox() + sm.rx, sm.ry + h, .3);
    e.style.left = p.x + 'px'; e.style.top = p.y + 'px';
    let html = '';
    const dmg = previewRes ? (previewRes.hits[s.id] || 0) : 0;
    if (dmg > 0) html = `<span class="dmg ${dmg >= s.hp ? 'kill' : ''}">-${dmg}</span>`;
    else {
      html = `<span class="hp">${Array.from({ length: s.maxhp }, (_, i) => `<i class="${i < s.hp ? '' : 'off'}"></i>`).join('')}</span>`;
      const a = archers.get(s.id);
      if (a && phase !== 'end' && a.t <= 5) { const t = Math.ceil(a.t); html += `<span class="timer ${t <= 2 ? 'hot' : ''}">${t}</span>`; }
    }
    if (e._h !== html) { e.innerHTML = html; e._h = html; }
  }
  for (const [id, e] of labEls) if (!seen.has(id)) { e.remove(); labEls.delete(id); }
  const hp = $('hearts');
  if (catapult && phase !== 'menu') { const p = project(catapult.position.x, 3.6 * catapult.scale.y, catapult.position.z); hp.style.left = p.x + 'px'; hp.style.top = p.y + 'px'; hp.style.display = 'flex'; } else hp.style.display = 'none';
  // aim info
  let ai = $('aimInfo');
  if (aim && previewRes && phase === 'aim') {
    if (!ai) { ai = document.createElement('div'); ai.id = 'aimInfo'; ai.className = 'lab txt'; L.appendChild(ai); }
    const p = project(ox() + aim.x, aim.y + 1.6, 1.2);
    ai.style.left = p.x + 'px'; ai.style.top = p.y + 'px';
    const fallN = previewRes.fallen.size;
    const iron = previewRes.frames[0].ev.some(e => e.t === 'clank');
    const t = iron ? 'IRON! Needs iron ball or bomb' : fallN ? `${fallN} BLOCKS FALL` : 'STILL HOLDS';
    if (ai._t !== t) { ai.textContent = t; ai._t = t; ai.style.color = fallN ? '#ffd23a' : '#fff'; }
  } else if (ai) ai.remove();
}

// ---------------- input ----------------
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const aimPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -1.5);
let pointerDown = false;
function cellFromPointer(e) {
  const r = cv.getBoundingClientRect();
  const offY = e.pointerType === 'touch' ? 56 : 0; // aim a bit above the finger
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - offY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  // nearest front face hit among castle cells
  const hit = new THREE.Vector3();
  if (!ray.ray.intersectPlane(aimPlane, hit)) return null;
  const x = Math.round(hit.x - ox()), y = Math.floor(hit.y);
  if (x < -1 || y < 0 || x > S.W || y > castleTop + 1) return null;
  return { x: Math.max(0, Math.min(S.W - 1, x)), y: Math.max(0, y) };
}
cv.addEventListener('pointerdown', e => {
  if (phase !== 'aim') return;
  pointerDown = true; cv.setPointerCapture(e.pointerId); hideHand(); idleT = 0;
  setAim(cellFromPointer(e));
});
cv.addEventListener('pointermove', e => { if (pointerDown && phase === 'aim') setAim(cellFromPointer(e)); });
cv.addEventListener('pointerup', e => {
  if (!pointerDown) return; pointerDown = false;
  if (phase === 'aim' && aim) fire(aim.x, aim.y, sel);
  else clearAim();
});
cv.addEventListener('pointercancel', () => { pointerDown = false; clearAim(); });
function setAim(c) {
  if (!c) { clearAim(); return; }
  if (aim && aim.x === c.x && aim.y === c.y) return;
  aim = c; refreshPreview();
}
function clearAim() { aim = null; previewRes = null; previewFall.clear(); aimCells.clear(); for (const b of aimBoxes) b.visible = false; }
function refreshPreview() {
  if (!aim || phase !== 'aim') return;
  previewRes = simulate(S, aim.x, aim.y, sel);
  previewFall = previewRes.fallen;
  aimCells.clear();
  ROCKS[sel].cells.forEach(([dx, dy], i) => {
    const x = aim.x + dx, y = aim.y + dy; const b = aimBoxes[i];
    if (x < 0 || y < 0 || x >= S.W) { b.visible = false; return; }
    aimCells.add(x + ',' + y); b.visible = true; b.position.set(ox() + x, y + .5, 0);
  });
  for (let i = ROCKS[sel].cells.length; i < 9; i++) aimBoxes[i].visible = false;
}

// ---------------- firing & playback ----------------
function fire(x, y, r) {
  if (rocksLeft <= 0) return;
  if (r !== 'stone') { if (!save.inv[r]) { r = 'stone'; } else { save.inv[r]--; persist(); } }
  const res = simulate(S, x, y, r);
  clearAim();
  rocksLeft--; shotsUsed++;
  if (r !== 'stone' && !save.inv[r]) sel = 'stone';
  updateHud();
  phase = 'fly';
  for (const s of S.sol) { const m = solMeshes.get(s.id); if (m) { m.rx = s.x; m.ry = s.y; m.panic = 1; } }
  // projectile
  const from = new THREE.Vector3(catapult.position.x, 2.6, catapult.position.z - .6);
  const tc = ROCKS[r].cells; let cx = 0, cy = 0; tc.forEach(([dx, dy]) => { cx += dx; cy += dy; }); cx /= tc.length; cy /= tc.length;
  const to = new THREE.Vector3(ox() + x + cx, y + cy + .5, 1.6);
  if (!ROCKGEO[r]) ROCKGEO[r] = rockGeo(r === 'boulder' ? 5 : r === 'bomb' ? 4 : 3, r === 'iron' ? ['3a3d42', '55585e', '2a2c30', '6b6f77'] : r === 'bomb' ? ['222226', '33333a', '1a1a1e', 'c0392b'] : r === 'boulder' ? ['8a8d84', '6f7a5a', '9da08f', '5e6b48'] : ['9b9890', 'b5b2aa', '7f7c75', 'a8a59e']);
  if (rockMesh) scene.remove(rockMesh);
  rockMesh = new THREE.Mesh(ROCKGEO[r], charMat); rockMesh.castShadow = true;
  rockMesh.scale.setScalar(r === 'boulder' ? 1.7 : r === 'stone' ? .9 : 1.05);
  scene.add(rockMesh);
  const dist = from.distanceTo(to);
  playback = { res, r, t: 0, flyT: Math.min(.75, .35 + dist * .018), from, to, frame: 0, ft: 0, kills0: S.sol.filter(s => !s.alive).length };
  catKick = 1;
  play('launch', .8);
  if (save.tut < 1 && level === 1) { save.tut = 1; persist(); }
}
let catKick = 0;
function stepPlayback(dt) {
  const pb = playback;
  if (phase === 'fly') {
    pb.t += dt; const k = Math.min(1, pb.t / pb.flyT);
    const p = pb.from.clone().lerp(pb.to, k); p.y += Math.sin(k * Math.PI) * (4 + pb.from.distanceTo(pb.to) * .12);
    rockMesh.position.copy(p); rockMesh.rotation.x += dt * 9; rockMesh.rotation.z += dt * 5;
    if (k >= 1) { impact(); phase = 'fall'; pb.ft = 0; pb.frame = 1; }
    return;
  }
  if (phase === 'fall') {
    const stepDur = Math.max(.045, .11 - pb.frame * .008);
    pb.ft += dt;
    const fr = pb.res.frames;
    // interpolate block positions toward frame pb.frame
    while (pb.ft >= stepDur && pb.frame < fr.length) { applyFrame(fr[pb.frame]); pb.frame++; pb.ft -= stepDur; }
    const k = Math.min(1, pb.ft / stepDur);
    if (pb.frame < fr.length) {
      const f = fr[pb.frame];
      for (const [id, [x, y]] of f.bp) { const b = S.blocks[id]; bpos[id][1] = (y + 1) - k * k; }
      for (const [id, x, y] of f.sp) { const m = solMeshes.get(id); const s = S.sol[id]; if (m && s.alive && y < m.ry) m.ryVis = m.ry - k * k * (m.ry - y); }
    }
    if (pb.frame >= fr.length) finishPlayback();
  }
}
function impact() {
  const pb = playback; const f0 = pb.res.frames[0];
  scene.remove(rockMesh); rockMesh = null;
  shake = pb.r === 'bomb' ? .7 : .35;
  play(pb.r === 'bomb' ? 'boom' : 'crash', pb.r === 'bomb' ? 1 : .7, pb.r === 'stone' ? 1.15 : .95);
  burst(pb.to.x, pb.to.y, pb.to.z, BLOCKCOL.dust, pb.r === 'bomb' ? 26 : 10, 1, .7);
  if (pb.r === 'bomb') burst(pb.to.x, pb.to.y, pb.to.z, 0xff9a3a, 18, 1.4, .6);
  applyFrame(f0);
}
function applyFrame(f) {
  for (const [id, [x, y]] of f.bp) { bpos[id][0] = x; bpos[id][1] = y; S.blocks[id].y = y; }
  for (const [id, x, y] of f.sp) { const m = solMeshes.get(id); if (m) { m.rx = x; m.ry = y; m.ryVis = undefined; } S.sol[id].x = x; S.sol[id].y = y; }
  let crushes = 0;
  for (const e of f.ev) {
    if (e.t === 'smash' || e.t === 'crush' || e.t === 'crumble') {
      const b = S.blocks[e.id]; b.alive = false; b.dying = e.t === 'crumble' ? 0 : 0;
      bpos[e.id] = [e.x, e.y];
      if (e.t !== 'crumble' || b.t !== 9) burst(ox() + e.x, e.y + .5, .3, BLOCKCOL[b.t] || BLOCKCOL[1], e.t === 'crush' ? 7 : 5, e.t === 'smash' ? 1.2 : .8);
      else burst(ox() + e.x, e.y + .5, -.8, BLOCKCOL[9], 2, .5);
      if (b.t === 3 && e.t !== 'crumble') { coinFly(ox() + e.x, e.y + .5, .5, 4); popAt(ox() + e.x, e.y + 1, .5, '+25'); }
      if (e.t === 'crush') { crushes++; }
    } else if (e.t === 'clank') { burst(ox() + e.x, e.y + .5, 1, BLOCKCOL.iron, 6, .6, .5); play('arrow', .6, .7); popAt(ox() + e.x, e.y + 1, 1, 'CLANK!'); }
    else if (e.t === 'hit') {
      const s = S.sol[e.id]; s.hp -= e.n; const m = solMeshes.get(e.id);
      if (m) { m.flash = 1; popAt(ox() + m.rx, m.ry + 1.6, .5, `-${e.n}`, 'dmg'); }
      play('squash', .8);
    } else if (e.t === 'die') {
      const s = S.sol[e.id]; s.alive = false; const m = solMeshes.get(e.id);
      if (m) { burst(ox() + m.rx, m.ry + .8, .4, s.kind === 'K' ? 0xffcc33 : s.kind === 'a' ? 0x8a4a2a : BLOCKCOL.red, 16, 1, .7); burst(ox() + m.rx, m.ry + 1.3, .4, BLOCKCOL.iron, 6, 1, .6); scene.remove(m.g); solMeshes.delete(e.id); }
      archers.delete(e.id);
      const c = KINDS[s.kind].coins; coinsRun += c; coinFly(ox() + s.x, s.y + 1, .4, 3);
      shake = Math.max(shake, .25);
    }
  }
  if (crushes) shake = Math.max(shake, Math.min(.6, .15 + crushes * .05));
  updateHud();
}
function finishPlayback() {
  const pb = playback;
  S = pb.res.state;
  // keep alive flags consistent
  S.blocks.forEach((b, i) => { bpos[i] = [b.x, b.y]; b.dying = 0; });
  for (const s of S.sol) { const m = solMeshes.get(s.id); if (m) { m.rx = s.x; m.ry = s.y; m.ryVis = undefined; m.panic = 0; } if (!s.alive && m) { scene.remove(m.g); solMeshes.delete(s.id); } }
  const kills = pb.res.killed.length;
  if (kills >= 3) { combo(`CRUSH x${kills}!`); play('win', .25, 1.4); }
  else if (kills === 2) combo('DOUBLE!');
  else if (pb.res.fallen.size >= 20) combo('KEEPFALL!');
  coinsRun += pb.res.broken.filter(id => S.blocks[id].t === 3).length * 25;
  playback = null;
  updateHud();
  if (!S.sol.some(s => s.alive)) { phase = 'end'; setTimeout(() => endLevel(true), 900); return; }
  if (rocksLeft <= 0) { phase = 'end'; setTimeout(() => endLevel(false, 'Out of rocks!'), 900); return; }
  phase = 'aim';
}

// archers & arrows
const arrows = [];
const arrowGeo = (() => voxelGeometry({ dims: [2, 2, 12], v: [...Array.from({ length: 10 }, (_, i) => [0, 0, i, '7a4a24']), [0, 0, 10, 'c8ccd2'], [0, 0, 11, 'c8ccd2'], [1, 0, 0, 'e8e0d0'], [0, 1, 0, 'e8e0d0'], [1, 0, 1, 'e8e0d0'], [0, 1, 1, 'e8e0d0']] }, .2, 1))();
function updateArchers(dt) {
  if (phase !== 'aim' && phase !== 'fly') return;
  for (const [id, a] of archers) {
    const s = S.sol[id]; if (!s.alive) continue;
    a.t -= dt;
    if (a.t <= 0) {
      a.t = a.rate;
      const m = solMeshes.get(id);
      const from = new THREE.Vector3(ox() + s.x, s.y + 1.3, .4), to = catapult.position.clone().add(new THREE.Vector3(0, 1.4, 0));
      const mesh = new THREE.Mesh(arrowGeo, charMat); mesh.scale.setScalar(2.2); scene.add(mesh);
      arrows.push({ mesh, from, to, t: 0, dur: .9 });
      play('arrow', .7);
      if (m) m.flash = .3;
    }
  }
}
function updateArrows(dt) {
  for (let i = arrows.length - 1; i >= 0; i--) {
    const a = arrows[i]; a.t += dt; const k = Math.min(1, a.t / a.dur);
    const p = a.from.clone().lerp(a.to, k); p.y += Math.sin(k * Math.PI) * 3;
    const p2 = a.from.clone().lerp(a.to, Math.min(1, k + .02)); p2.y += Math.sin(Math.min(1, k + .02) * Math.PI) * 3;
    a.mesh.position.copy(p); a.mesh.lookAt(p2);
    if (k >= 1) {
      scene.remove(a.mesh); arrows.splice(i, 1);
      if (phase === 'end' || phase === 'menu') continue;
      hearts--; updateHud(); catKick = .6; shake = .3; burst(a.to.x, a.to.y, a.to.z, BLOCKCOL[2], 6, .6, .5);
      popAt(a.to.x, a.to.y + 1, a.to.z, '-1 ♥', 'dmg');
      if (hearts <= 0 && phase === 'aim') { phase = 'end'; setTimeout(() => endLevel(false, 'Your catapult broke!'), 700); }
    }
  }
}

// patrol
function updatePatrol(dt) {
  if (phase !== 'aim' || !S || (level <= 3 && !daily)) return;
  const grid = new Int32Array(S.W * S.H).fill(-1); S.blocks.forEach((b, i) => { if (b.alive) grid[b.x + b.y * S.W] = i; });
  const solid = (x, y) => { if (x < 0 || x >= S.W) return true; if (y < 0) return true; const i = grid[x + y * S.W]; return i >= 0 && SOLID(S.blocks[i].t); };
  for (const s of S.sol) {
    if (!s.alive || s.kind === 'a') continue;
    const m = solMeshes.get(s.id); if (!m) continue;
    if (m.walk) {
      m.walk.t += dt / .55;
      m.rx = m.walk.x0 + (m.walk.x1 - m.walk.x0) * Math.min(1, m.walk.t);
      if (m.walk.t >= 1) { m.walk = null; m.wait = 1.4 + Math.random() * 1.6; }
      continue;
    }
    m.wait -= dt; if (m.wait > 0) continue;
    if (pointerDown) { m.wait = .3; continue; } // hold still while the player aims: what you see is what you get
    const nx = s.x + m.dir;
    const occupied = S.sol.some(o => o !== s && o.alive && o.x === nx && Math.abs(o.y - s.y) < 2);
    if (!solid(nx, s.y) && !solid(nx, s.y + 1) && solid(nx, s.y - 1) && !occupied) { m.walk = { x0: s.x, x1: nx, t: 0 }; s.x = nx; m.facing = m.dir; }
    else { m.dir *= -1; m.wait = .6; }
  }
}

// ---------------- end / screens ----------------
function endLevel(win, why = '') {
  showHud(false); hideHand(); $('tip').style.display = 'none'; tipTimer = 0;
  clearAim();
  let stars = 0;
  if (win) stars = shotsUsed <= par ? 3 : shotsUsed <= par + 1 ? 2 : 1;
  const bonus = win ? rocksLeft * 20 + stars * 20 : 0;
  const earned = coinsRun + bonus;
  save.coins += earned;
  if (win && !daily) {
    save.stars[level] = Math.max(save.stars[level] || 0, stars);
    save.unlocked = Math.max(save.unlocked, Math.min(LEVELS, level + 1));
    if (level === 3 && save.tut < 3) save.tut = 3;
    if (level === 2 && save.tut < 2) save.tut = 2;
    if (stars === 3) { const r = ['boulder', 'iron', 'bomb'][level % 3]; save.inv[r]++; }
  }
  if (win && daily) { save.daily = new Date().toDateString(); save.coins += 150; save.inv.bomb++; }
  persist();
  $('resT').textContent = win ? (level % PER_LAND === 0 && !daily ? 'KING CRUSHED!' : 'CASTLE FALLS!') : 'RETREAT!';
  const st = $('resStars').children;
  for (let i = 0; i < 3; i++) { st[i].className = i < stars ? 'on' : ''; st[i].style.animationDelay = (.2 + i * .25) + 's'; }
  $('resStars').style.display = win ? 'flex' : 'none';
  let info = win ? `+${earned} gold<br>Rocks used: ${shotsUsed} · 3 stars: ${par}` : `${why}<br>+${earned} gold`;
  if (win && stars === 3 && !daily) info += `<br>Bonus: +1 ${['Boulder', 'Iron Ball', 'Bomb'][level % 3]}`;
  if (win && daily) info += '<br>Daily reward: +150 gold, +1 Bomb';
  $('resInfo').innerHTML = info;
  $('resNext').style.display = win && !daily && level < LEVELS ? '' : 'none';
  $('result').classList.add('on');
  if (win) play('win', .7);
}
function openScr(id) { for (const e of document.querySelectorAll('.scr')) if (e.id !== id) e.classList.remove('on'); $(id).classList.add('on'); }
function closeAll() { for (const e of document.querySelectorAll('.scr')) e.classList.remove('on'); }
function toMenu() { closeAll(); phase = 'menu'; showHud(false); clearAim(); if (!S) previewCastle(); openScr('title'); }
function previewCastle() { startLevel(Math.min(save.unlocked, LEVELS)); phase = 'menu'; showHud(false); hideHand(); $('tip').style.display = 'none'; archers.clear(); }
$('bPlay').onclick = () => { closeAll(); startLevel(Math.min(save.unlocked, LEVELS)); };
$('bMap').onclick = () => { buildMap(Math.floor((Math.min(save.unlocked, LEVELS) - 1) / PER_LAND)); openScr('map'); };
$('bShop').onclick = () => { buildShop(); openScr('shop'); };
$('bRules').onclick = () => { openScr('rules'); $('rules')._back = 'title'; };
$('bDaily').onclick = () => {
  if (save.daily === new Date().toDateString()) { $('bDaily').textContent = 'COME BACK TOMORROW'; setTimeout(() => $('bDaily').textContent = 'DAILY CASTLE', 1500); return; }
  closeAll(); startLevel(0, true);
};
for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => {
  const scr = b.closest('.scr');
  if (scr.id === 'rules' && $('rules')._back === 'pause') { openScr('pause'); return; }
  if (phase === 'menu') openScr('title'); else closeAll();
};
$('resRetry').onclick = () => { closeAll(); startLevel(level, daily); };
$('resNext').onclick = () => { closeAll(); startLevel(level + 1); };
$('resMenu').onclick = toMenu;
$('pauseB').onclick = e => { e.stopPropagation(); if (phase !== 'aim') return; paused = true; openScr('pause'); };
$('pResume').onclick = () => { paused = false; closeAll(); };
$('pRetry').onclick = () => { paused = false; closeAll(); startLevel(level, daily); };
$('pRules').onclick = () => { $('rules')._back = 'pause'; openScr('rules'); };
$('pMenu').onclick = () => { paused = false; toMenu(); };
let paused = false;
function buildMap(landI) {
  $('landName').textContent = LANDS[landI].name;
  const lands = $('lands'); lands.innerHTML = '';
  LANDS.forEach((l, i) => { const b = document.createElement('button'); b.className = 'btn sm ' + (i === landI ? '' : 'o'); b.style.minWidth = '78px'; b.style.height = '44px'; b.style.fontSize = '18px'; b.textContent = ['I', 'II', 'III'][i]; b.onclick = () => buildMap(i); lands.appendChild(b); });
  const grid = $('grid'); grid.innerHTML = '';
  for (let k = 1; k <= PER_LAND; k++) {
    const n = landI * PER_LAND + k; const b = document.createElement('button');
    b.className = 'lv' + (n > save.unlocked ? ' lock' : '') + (n % PER_LAND === 0 ? ' boss' : '');
    const st = save.stars[n] || 0;
    b.innerHTML = `${n}<span class="st">${[0, 1, 2].map(i => `<i class="${i < st ? 'on' : ''}"></i>`).join('')}</span>`;
    b.onclick = () => { if (n > save.unlocked) return; closeAll(); startLevel(n); };
    grid.appendChild(b);
  }
}
const SHOP = [
  { id: 'boulder', name: 'Boulder', desc: 'Breaks a 2x2 square', icon: 'i_boulder', cost: () => 60, buy: () => save.inv.boulder++ },
  { id: 'iron', name: 'Iron Ball', desc: 'Breaks 3 in a row, even iron', icon: 'i_iron', cost: () => 90, buy: () => save.inv.iron++ },
  { id: 'bomb', name: 'Bomb', desc: 'Breaks a 3x3 square, even iron', icon: 'i_bomb', cost: () => 120, buy: () => save.inv.bomb++ },
  { id: 'rock', name: 'Bigger Cart', desc: '+1 rock every castle', icon: 'i_rock', cost: () => save.up.rock < 3 ? [150, 350, 700][save.up.rock] : 0, buy: () => save.up.rock++ },
  { id: 'heart', name: 'Oak Frame', desc: 'Catapult +1 heart', icon: 'heart', cost: () => save.up.heart < 2 ? [200, 500][save.up.heart] : 0, buy: () => save.up.heart++ },
];
function buildShop() {
  $('shopCoins').innerHTML = `<span class="cost">${save.coins}</span>`;
  const L = $('shopList'); L.innerHTML = '';
  for (const it of SHOP) {
    const c = it.cost(); const own = it.id in save.inv ? `You have ${save.inv[it.id]}` : it.id === 'rock' ? `Level ${save.up.rock}/3` : `Level ${save.up.heart}/2`;
    const d = document.createElement('div'); d.className = 'shopItem';
    d.innerHTML = `<b style="background-image:url(a/ui/${it.icon}.webp)"></b><div class="txt">${it.name}<small>${it.desc} · ${own}</small></div>`;
    const b = document.createElement('button'); b.className = 'btn sm' + (c && save.coins >= c ? '' : ' off');
    b.innerHTML = c ? `<span class="cost">${c}</span>` : 'MAX';
    b.onclick = () => { if (!c || save.coins < c) return; save.coins -= c; it.buy(); persist(); play('coin', .7); buildShop(); updateHud(); };
    d.appendChild(b); L.appendChild(d);
  }
}

// ---------------- tutorial ----------------
const handEl = $('hand');
let handAnim = null;
function startTutorial() {
  // finger comes in, presses on the neck block, slides onto it, lifts
  const target = { x: 3, y: 1 };
  handAnim = { t: 0, target };
  handEl.style.display = 'block';
  tip('Drag onto a block. Let go to throw!', 99);
}
function hideHand() { if (handAnim) { handAnim = null; handEl.style.display = 'none'; $('tip').style.display = 'none'; } }
function updateHand(dt) {
  if (!handAnim) return;
  handAnim.t += dt; const T = handAnim.t % 3.2;
  const tg = project(ox() + handAnim.target.x, handAnim.target.y + .5, 1);
  const start = { x: tg.x + 70, y: tg.y + 150 };
  let x, y, press = false;
  if (T < .6) { const k = T / .6; x = start.x; y = start.y + (1 - k) * 40; handEl.style.opacity = k; }
  else if (T < 1.6) { const k = (T - .6) / 1; const e = k * k * (3 - 2 * k); x = start.x + (tg.x - start.x) * e; y = start.y + (tg.y - start.y) * e; press = true; }
  else if (T < 2.4) { x = tg.x; y = tg.y; press = true; }
  else { x = tg.x; y = tg.y - (T - 2.4) * 40; handEl.style.opacity = 1 - (T - 2.4) / .8; }
  handEl.style.left = x + 'px'; handEl.style.top = y + 'px';
  handEl.style.transform = `translate(-30%,-6%) scale(${press ? .88 : 1})`;
  // ghost preview follows the hand so the player sees what will happen
  if (press && T > 1.1) { if (!aim || aim.x !== handAnim.target.x) { aim = { ...handAnim.target }; refreshPreview(); } }
  else if (aim && !pointerDown) clearAim();
}

// ---------------- main loop ----------------
let last = performance.now();
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (!paused) tick(dt);
  render();
  requestAnimationFrame(loop);
}
function tick(dt) {
  if (playback) stepPlayback(dt);
  updatePatrol(dt);
  if (!paused && !handAnim) updateArchers(dt);
  updateArrows(dt);
  updateDebris(dt);
  updateHand(dt);
  if (tipTimer > 0) { tipTimer -= dt; if (tipTimer <= 0 && !handAnim) $('tip').style.display = 'none'; }
  // idle hint after 12 s
  if (phase === 'aim' && !pointerDown) { idleT += dt; if (idleT > 12 && !handAnim) { idleT = -8; const b = bestShot(S, ['stone']); if (b) { handAnim = { t: .6, target: { x: b.x, y: b.y } }; handEl.style.display = 'block'; } } }
  // characters
  const t = performance.now() / 1000;
  for (const s of (S ? S.sol : [])) {
    const m = solMeshes.get(s.id); if (!m) continue;
    const ry = m.ryVis !== undefined ? m.ryVis : m.ry;
    const walking = !!m.walk;
    const hop = walking ? Math.abs(Math.sin(m.walk.t * Math.PI * 2)) * .12 : Math.max(0, Math.sin(t * 2 + m.bob)) * .03;
    m.g.position.set(ox() + m.rx, ry + hop, .3);
    const face = walking ? (m.walk.x1 > m.walk.x0 ? .7 : -.7) : (m.panic ? Math.sin(t * 30) * .15 : 0);
    m.g.rotation.y += (face - m.g.rotation.y) * Math.min(1, dt * 10);
    m.g.rotation.z = walking ? Math.sin(m.walk.t * Math.PI * 2) * .08 : 0;
    if (m.flash > 0) { m.flash -= dt * 3; m.m.scale.set(1 + m.flash * .25, 1 - m.flash * .3, 1 + m.flash * .25).multiplyScalar(s.kind === 'k' ? 1.12 : 1); }
    else m.m.scale.setScalar(s.kind === 'k' ? 1.12 : 1);
  }
  if (catapult) { catKick = Math.max(0, catKick - dt * 2.5); catapult.rotation.x = -Math.sin(catKick * Math.PI) * .12; catapult.position.y = Math.sin(catKick * Math.PI) * .15; }
  if (phase === 'menu') { const a = camAz + Math.sin(t * .15) * .25; camera.position.set(camLook.x + Math.sin(a) * Math.cos(camTilt) * camD * 1.06, camera.position.y, Math.cos(a) * Math.cos(camTilt) * camD * 1.06); camera.lookAt(camLook); }
}
function render() {
  if (S) updateCastleMeshes();
  const base = camera.position.clone();
  if (shake > 0) { shake = Math.max(0, shake - 1 / 60 * 1.6); camera.position.x += (Math.random() - .5) * shake; camera.position.y += (Math.random() - .5) * shake; }
  updateLabels();
  renderer.render(scene, camera);
  camera.position.copy(base);
}

// ---------------- boot ----------------
async function boot() {
  const texNames = ['stone', 'moss', 'iron', 'gold', 'plank', 'carpet', 'sand', 'beam', 'grasstop', 'grassside', 'dirt', 'cobble', 'snow', 'ice', 'roof', 'sandf'];
  await Promise.all([...texNames.map(loadTex), ...['soldier', 'king', 'archer', 'catapult', 'tree', 'flag'].map(loadModel), fetch('levels.json').then(r => r.json()).then(j => LEVELROCKS = j).catch(() => { }), ...(AC ? ['crash', 'launch', 'squash', 'win', 'arrow', 'boom', 'coin'].map(loadSfx) : [])]);
  debMat.map = TEX.stone; debMat.needsUpdate = true;
  GEO.soldier = voxelGeometry(MODELS.soldier, 1.8);
  GEO.king = voxelGeometry(MODELS.king, 2.05);
  GEO.archer = voxelGeometry(MODELS.archer, 1.75);
  GEO.catapult = voxelGeometry(MODELS.catapult, 3.4);
  if (MODELS.tree) GEO.tree = voxelGeometry(MODELS.tree, 3.2);
  if (MODELS.flag) GEO.flag = voxelGeometry(MODELS.flag, 1.8);
  catapult = new THREE.Mesh(GEO.catapult, charMat); catapult.castShadow = true; catapult.rotation.y = Math.PI; scene.add(catapult);
  const cg = new THREE.Group(); scene.remove(catapult); cg.add(catapult); catapult.rotation.y = Math.PI * 1.5; scene.add(cg);
  const realCat = catapult; catapult = cg; // group moves; inner mesh rotated so the throwing arm points at the castle
  resize();
  $('load').remove();
  if (TEST) { window.__kf = { startLevel, fire, get S() { return S; }, get phase() { return phase; }, simulate, bestShot, setAim: c => { aim = c; refreshPreview(); }, tick, render, camera, save, endLevel, openScr, toMenu }; }
  if (TEST && location.search.includes('play')) { closeAll(); startLevel(+(new URLSearchParams(location.search).get('lv') || 1)); }
  else toMenu();
  requestAnimationFrame(loop);
}
boot();

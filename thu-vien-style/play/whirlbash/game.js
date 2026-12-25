import * as THREE from 'three';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';
import { RoomEnvironment } from './vendor/environments/RoomEnvironment.js';

// ---------- constants ----------
const W = 9, L = 19, FZ = -7.6, GZ = 8.7;          // arena width, length, fortress z, gate z
const HALF = W / 2 - 0.45;
const BZ0 = -3.5, BZ1 = 1.0, BW = 5.2, BHALF = BW / 2 - 0.45;   // narrow bridge between the two plazas
const inBridge = z => z > BZ0 && z < BZ1;
const halfAt = z => inBridge(z) ? BHALF : HALF;
const TEST = /[?&]test/.test(location.search);
const $ = id => document.getElementById(id);

// ---------- save ----------
const DEF = { level: 1, coins: 0, up: { ring: 0, reach: 0, power: 0 }, tut: 0 };
let save;
try { save = Object.assign(structuredClone(DEF), JSON.parse(localStorage.getItem('whirlbash') || '{}')); } catch (e) { save = structuredClone(DEF); }
save.up = Object.assign({ ring: 0, reach: 0, power: 0 }, save.up);
if (save.tutV !== 2) { save.tut = 0; save.tutV = 2; } // new tutorial: show it once to players who saw the old one
const persist = () => { try { localStorage.setItem('whirlbash', JSON.stringify(save)); } catch (e) {} };
window.claude?.hot?.snapshot?.(() => save);

const UPS = [
  { k: 'ring', name: 'RING', ic: 'a/swirl.webp', desc: l => `holds ${cap(l)}` },
  { k: 'reach', name: 'REACH', ic: 'a/ui/hand.webp', desc: l => `grab +${Math.round(l * 15)}%` },
  { k: 'power', name: 'POWER', ic: 'a/ui/star.webp', desc: l => `hit x${(1 + l * 0.5).toFixed(1)}` },
];
const cap = l => 8 + l * 3;
const cost = l => Math.round(80 * Math.pow(1.6, l));
const MAXUP = 10;

// ---------- renderer ----------
const cv = $('cv');
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene();
scene.background = null;
{ const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; }
const camera = new THREE.PerspectiveCamera(42, 9 / 16, 1, 120);
const camBase = new THREE.Vector3(0, 16.5, 15.5), camLook = new THREE.Vector3(0, 0, 0.3);

scene.add(new THREE.HemisphereLight(0xffffff, 0xa9a3c6, 0.75));
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(-4, 22, 7); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 15, bottom: -15, near: 1, far: 60 });
sun.shadow.radius = 4; sun.shadow.bias = -0.0008;
scene.add(sun);

function resize() {
  const r = $('app').getBoundingClientRect();
  renderer.setSize(r.width, r.height, false);
  camera.aspect = r.width / r.height;
  // keep arena width in view on narrow phones
  const k = Math.max(1, 0.5625 / camera.aspect);
  camBase.set(0, 16.5 * k, 15.5 * k);
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

// ---------- loading ----------
const mgr = new THREE.LoadingManager();
mgr.onProgress = () => {};
const tl = new THREE.TextureLoader(mgr), gl = new GLTFLoader(mgr);
const tex = (u, rx = 1, ry = 1) => { const t = tl.load(u); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return t; };
const MODELS = {};
// models ship as one JSON of base64 GLBs so every viewer can load them
mgr.itemStart('models');
(async () => {
  const r = await fetch('a/m/models.json'); const total = 4760000; const rd = r.body.getReader(); const chunks = []; let got = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; chunks.push(value); got += value.length; $('lpct').textContent = `Loading ${Math.min(99, Math.round(got / total * 100))}%`; $('load').querySelector('i').style.width = Math.min(99, got / total * 100) + '%'; }
  const data = JSON.parse(new TextDecoder().decode(await new Blob(chunks).arrayBuffer()));
  await Promise.all(Object.entries(data).map(([n, b64]) => new Promise((ok, bad) => {
    const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    gl.parse(bin.buffer, '', g => { MODELS[n] = g.scene; ok(); }, bad);
  })));
  mgr.itemEnd('models');
})().catch(e => { $('lpct').textContent = 'Could not load models'; console.error(e); });
const T = { swirl: tl.load('a/swirl.webp'), tile: tex('a/tile.webp'), cliff: tex('a/cliff.webp') };
T.swirl.colorSpace = THREE.SRGBColorSpace;

// make a model: normalise to height h, feet at y=0, centred
function makeModel(name, h, flip) {
  const src = MODELS[name]; const g0 = { userData: {} };
  const m = src.clone(true);
  const box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const s = h / size.y;
  m.scale.setScalar(s);
  m.position.set(-c.x * s, -box.min.y * s, -c.z * s);
  m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (o.material) { o.material.roughness = 0.42; o.material.metalness = 0; o.material.envMapIntensity = 0.22; } g0.userData.mesh = o; } });
  const g = new THREE.Group(); const inner = new THREE.Group();
  const pivot = new THREE.Group(); pivot.add(m); pivot.rotation.y = flip === true ? Math.PI : (flip || 0);
  inner.add(pivot); g.add(inner); g.userData.inner = inner; g.userData.mesh = g0.userData.mesh;
  return g;
}

// ---------- instanced crowd (grunts + runners) ----------
let crowd = null; const RUNNER_TINT = new THREE.Color(1.0, 0.72, 0.42), WHITE = new THREE.Color(1, 1, 1);
function buildCrowd() {
  const g = makeModel('grunt', 1, -Math.PI / 2), mesh = g.userData.mesh;
  crowd = new THREE.InstancedMesh(mesh.geometry, mesh.material, 500);
  crowd.castShadow = crowd.receiveShadow = true; crowd.frustumCulled = false; crowd.count = 0;
  crowd.setColorAt(0, WHITE); scene.add(crowd);
}
const _m = new THREE.Matrix4();
function syncCrowd() {
  let i = 0;
  if (G) for (const e of G.en) {
    if (!e.inst || e.state === 'dead') continue;
    e.g.updateMatrixWorld(true);
    crowd.setMatrixAt(i, e.g.userData.mesh.matrixWorld); crowd.setColorAt(i, e.type === 'runner' ? RUNNER_TINT : WHITE); i++;
  }
  crowd.count = i; crowd.instanceMatrix.needsUpdate = true; if (crowd.instanceColor) crowd.instanceColor.needsUpdate = true;
}

// ---------- arena ----------
let fortObj, gateObj, swirlMesh, shieldMesh, aimMesh;
function buildArena() {
  const hw = W / 2, bw = BW / 2, zT = -L / 2, zB = L / 2, TH = 3.2;
  const rep = (t, x, y) => { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c; };
  const tileTex = (w, d) => rep(T.tile, w / 3.6, d / 3.6), cliffTex = (w) => rep(T.cliff, w / 3.2, 1);
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xd6ad70, roughness: 0.45, envMapIntensity: 0.4 });
  const wallTop = new THREE.MeshStandardMaterial({ color: 0xe8cd9c, roughness: 0.4, envMapIntensity: 0.4 });
  // a slab of floating island: tiled top, rock cliff sides
  const slab = (x0, x1, z0, z1) => {
    const w = x1 - x0, d = z1 - z0;
    const top = new THREE.MeshStandardMaterial({ map: tileTex(w, d), roughness: 0.6, envMapIntensity: 0.25 });
    const sx = new THREE.MeshStandardMaterial({ map: cliffTex(d), roughness: 0.8 }), sz = new THREE.MeshStandardMaterial({ map: cliffTex(w), roughness: 0.8 });
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, TH, d), [sx, sx, top, top, sz, sz]);
    m.position.set((x0 + x1) / 2, -TH / 2, (z0 + z1) / 2); m.receiveShadow = true; scene.add(m);
  };
  slab(-hw - 0.6, hw + 0.6, zT - 0.6, BZ0);
  slab(-bw - 0.6, bw + 0.6, BZ0 - 0.01, BZ1 + 0.01);
  slab(-hw - 0.6, hw + 0.6, BZ1, zB + 0.6);
  // low rounded walls along every edge
  const wall = (x0, z0, x1, z1) => {
    const w = Math.max(0.5, Math.abs(x1 - x0)), d = Math.max(0.5, Math.abs(z1 - z0));
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, 0.55, d, 3, 0.14), wallMat);
    m.position.set((x0 + x1) / 2, 0.27, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true; scene.add(m);
    const t = new THREE.Mesh(new RoundedBoxGeometry(w + 0.08, 0.16, d + 0.08, 2, 0.07), wallTop);
    t.position.set((x0 + x1) / 2, 0.6, (z0 + z1) / 2); t.castShadow = true; scene.add(t);
  };
  const e = hw + 0.35, eb = bw + 0.35;
  wall(-e, zT - 0.35, e, zT - 0.35);                       // behind castle
  for (const s of [-1, 1]) {
    wall(s * e, zT - 0.35, s * e, BZ0 + 0.25);             // top plaza sides
    wall(s * eb, BZ0 + 0.25, s * e, BZ0 + 0.25);           // top plaza lower lip
    wall(s * eb, BZ0, s * eb, BZ1);                        // bridge sides
    wall(s * eb, BZ1 - 0.25, s * e, BZ1 - 0.25);           // bottom plaza upper lip
    wall(s * e, BZ1 - 0.25, s * e, zB + 0.35);             // bottom plaza sides
    wall(s * 1.9, zB + 0.35, s * e, zB + 0.35);            // beside the gate
  }
  fortObj = makeModel('fort', 3.0);
  fortObj.position.set(0, 0, FZ - 0.9); scene.add(fortObj);
  gateObj = makeModel('gate', 2.0); gateObj.rotation.y = Math.PI / 2; gateObj.scale.setScalar(1.25); gateObj.position.set(0, 0, GZ + 0.3); scene.add(gateObj);
  // aim strip: chevrons on the ground from the hero to the fortress (shows where the ring will fly)
  { const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d');
    x.lineCap = 'round'; x.lineJoin = 'round';
    for (const [c, w] of [['#3b2a6e', 17], ['#fff', 9]]) { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.moveTo(12, 44); x.lineTo(32, 22); x.lineTo(52, 44); x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
    aimMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false, opacity: 0, color: 0xffffff }));
    aimMesh.rotation.x = -Math.PI / 2; aimMesh.position.y = 0.06; aimMesh.renderOrder = 2; scene.add(aimMesh); }
  // swirl decal
  swirlMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: T.swirl, transparent: true, depthWrite: false, opacity: 0 }));
  swirlMesh.rotation.x = -Math.PI / 2; swirlMesh.position.y = 0.04; scene.add(swirlMesh);
  shieldMesh = new THREE.Mesh(new THREE.SphereGeometry(3.4, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xc58bff, transparent: true, opacity: 0.28, roughness: 0.3, depthWrite: false }));
  shieldMesh.position.set(0, 0, FZ - 0.6); shieldMesh.scale.set(1.45, 0.8, 0.6); shieldMesh.visible = false; scene.add(shieldMesh);
}

// ---------- particles ----------
const parts = [];
const puffGeo = new THREE.IcosahedronGeometry(0.22, 1), confGeo = new THREE.BoxGeometry(0.16, 0.04, 0.1);
const puffMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true });
const confMats = [0xffcf3a, 0x4fb3ff, 0xff6b6b, 0x7ed957, 0xffffff].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }));
function puff(x, y, z, n = 6, s = 1, color) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(puffGeo, color ? new THREE.MeshStandardMaterial({ color, roughness: 1, transparent: true }) : puffMat.clone());
    m.position.set(x, y, z);
    const a = Math.random() * 6.28, sp = 1.5 + Math.random() * 2.5;
    parts.push({ m, vx: Math.cos(a) * sp, vy: 1 + Math.random() * 2.5, vz: Math.sin(a) * sp, t: 0, life: 0.45 + Math.random() * 0.25, s: s * (0.7 + Math.random() * 0.7), kind: 'puff' });
    scene.add(m);
  }
}
function confetti(x, y, z, n = 24, up = 6) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(confGeo, confMats[i % confMats.length]); m.position.set(x, y, z);
    const a = Math.random() * 6.28, sp = 1 + Math.random() * 4;
    parts.push({ m, vx: Math.cos(a) * sp, vy: up * (0.6 + Math.random() * 0.6), vz: Math.sin(a) * sp, t: 0, life: 1.4, s: 1, kind: 'conf', r: Math.random() * 10 });
    scene.add(m);
  }
}
function stepParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.t += dt;
    p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt;
    if (p.kind === 'puff') { p.vy -= 3 * dt; const k = p.t / p.life; p.m.scale.setScalar(p.s * (0.6 + k)); p.m.material.opacity = 1 - k; }
    else { p.vy -= 12 * dt; if (p.m.position.y < 0.03) { p.m.position.y = 0.03; p.vx *= 0.8; p.vz *= 0.8; p.vy = 0; } else { p.m.rotation.x += p.r * dt; p.m.rotation.z += p.r * dt; } }
    if (p.t > p.life) { scene.remove(p.m); parts.splice(i, 1); }
  }
}

// ---------- audio ----------
let ac;
function snd(type, k = 0) {
  if (!ac) return;
  const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
  o.connect(g); g.connect(ac.destination);
  if (type === 'pop') { o.type = 'sine'; o.frequency.setValueAtTime(380 + k * 40, t); o.frequency.exponentialRampToValueAtTime(760 + k * 60, t + 0.08); g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.12); o.start(t); o.stop(t + 0.13); }
  else if (type === 'grab') { o.type = 'triangle'; o.frequency.setValueAtTime(520 + k * 30, t); g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.07); o.start(t); o.stop(t + 0.08); }
  else if (type === 'thud') { o.type = 'sine'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(50, t + 0.18); g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22); o.start(t); o.stop(t + 0.23); }
  else if (type === 'whoosh') {
    o.disconnect(); const n = ac.createBufferSource(), b = ac.createBuffer(1, ac.sampleRate * 0.35, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(2400, t + 0.3); f.Q.value = 1.2;
    n.buffer = b; n.connect(f); f.connect(g); g.gain.setValueAtTime(0.4, t); n.start(t);
  }
  else if (type === 'win') { o.type = 'triangle'; [523, 659, 784, 1046].forEach((f, i) => o.frequency.setValueAtTime(f, t + i * 0.11)); g.gain.setValueAtTime(0.15, t); g.gain.setValueAtTime(0.15, t + 0.4); g.gain.exponentialRampToValueAtTime(0.001, t + 0.7); o.start(t); o.stop(t + 0.72); }
  else if (type === 'hurt') { o.type = 'square'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(110, t + 0.15); g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16); o.start(t); o.stop(t + 0.17); }
}

// ---------- game state ----------
let G = null;      // current run
let mode = 'load'; // load | home | play | win | lose | pause
const hero = { x: 0, z: 5, r: 0.62, ang: 0, spin: 0, stun: 0, obj: null, face: 0 };
const input = { down: false, sx: 0, sy: 0, x: 0, y: 0 };

function levelCfg(n) {
  const boss = n % 5 === 0;
  return {
    n, boss,
    fortHp: Math.round(60 + n * 22 + (boss ? 30 : 0)),
    every: Math.max(2.1, 4.0 - n * 0.14),          // seconds between squads
    squad: Math.min(42, 10 + Math.floor(n * 1.8)),   // soldiers per squad
    runner: n >= 2 ? Math.min(0.3, 0.08 + n * 0.02) : 0,
    brute: n >= 3 ? Math.min(0.12, 0.03 + n * 0.008) : 0,
    speed: Math.min(1.75, 1.1 + n * 0.035),
    bruteN: 5 + Math.floor(n / 4),                  // big soldier's number: carry that many to push it, or hit it that many times
    kingN: 6 + n,
  };
}

function clearRun() {
  if (!G) return;
  for (const e of G.en) scene.remove(e.g);
}

function startLevel() {
  clearRun();
  const cfg = levelCfg(save.level);
  G = { cfg, en: [], orbit: [], fort: cfg.fortHp, fortMax: cfg.fortHp, gate: 10, t: 0, spawnT: 0.6, kills: 0, coinsRun: 0, combo: 0, comboT: 0, shake: 0, king: null, tutStage: save.tut || cfg.boss ? 9 : 0, over: 0 };
  hero.x = 0; hero.z = 5; hero.spin = 0; hero.stun = 0;
  fortObj.visible = true; fortObj.scale.y = 1; fortObj.position.y = 0;
  G.intro = 2.6; // SMASH / DEFEND labels
  if (G.tutStage === 0) { // scripted first squad: a full ring's worth, standing still, right in front of the hero
    G.spawnT = 99; const k = cap(save.up.ring);
    for (let i = 0; i < k; i++) { const e = spawn('grunt', (i % 4 - 1.5) * 0.6, 2.6 - Math.floor(i / 4) * 0.6); e.spd = cfg.speed; }
  }
  if (cfg.boss) { G.king = spawn('king', 0, FZ + 2.6); G.king.hp = cfg.kingN; G.king.spd = 0.55; G.bossTip = 2.5; }
  shieldMesh.visible = !!G.king; $('shield').style.display = G.king ? 'block' : 'none';
  $('lvl').textContent = cfg.boss ? `BOSS ${cfg.n}` : `LEVEL ${cfg.n}`;
  setMode('play');
  updHud();
}

const TYPES = {
  grunt: { h: 0.85, r: 0.27, hp: 1, model: 'grunt', grab: true, dmg: 1 },
  runner: { h: 0.7, r: 0.23, hp: 1, model: 'grunt', grab: true, dmg: 1, fast: 1.7 },
  brute: { h: 1.75, r: 0.65, hp: 3, model: 'brute', grab: false, dmg: 2 },
  king: { h: 2.9, r: 1.0, hp: 14, model: 'brute', grab: false, dmg: 6 },
};
function spawn(type, x, z) {
  const ty = TYPES[type];
  const g = makeModel(ty.model, ty.h, -Math.PI / 2);
  const inst = ty.model === 'grunt';
  g.position.set(x, 0, z); if (!inst) scene.add(g);
  const e = { inst, type, ty, g, x, z, vx: 0, vz: 0, y: 0, vy: 0, hp: ty.hp, state: 'walk', t: Math.random() * 6, stun: 0, r: ty.r, gen: 0, pierce: 0, life: 0, spd: (G ? G.cfg.speed : 1.4) * (ty.fast || 1) * (type === 'brute' ? 0.7 : type === 'king' ? 0.45 : 1) * (0.9 + Math.random() * 0.2) };
  if (type === 'brute') e.hp = G.cfg.bruteN;
  G.en.push(e);
  return e;
}

function kill(e) { e.state = 'dead'; scene.remove(e.g); }

// launch an enemy as a projectile
function launch(e, dx, dz, speed, gen, pierce) {
  const l = Math.hypot(dx, dz) || 1;
  e.state = 'fly'; e.vx = dx / l * speed; e.vz = dz / l * speed; e.gen = gen; e.pierce = pierce; e.life = 0;
  e.range = (gen === 0 ? 15 : 8) + save.up.power * 0.6; e.dist = 0; e.y = 0.55; e.vy = 2.2; e.spinR = (Math.random() < 0.5 ? -1 : 1) * (10 + Math.random() * 8);
  e.hit = new Set();
}

function addCombo(x, z) {
  G.combo++; G.comboT = 1.1; G.kills++; G.coinsRun += 1;
  snd('pop', Math.min(G.combo, 20));
  if (G.combo >= 3) showCombo();
}
let comboEl = $('combo'), comboHide = 0;
function showCombo() {
  const c = G.combo;
  const word = c >= 25 ? 'TORNADO!' : c >= 15 ? 'WHIRL!' : c >= 8 ? 'SPIN!' : 'NICE!';
  comboEl.textContent = `x${c} ${word}`;
  comboEl.classList.remove('on'); void comboEl.offsetWidth; comboEl.classList.add('on');
  comboEl.style.fontSize = Math.min(64, 36 + c) + 'px';
  comboHide = 1.2;
}

function release() {
  const n = G.orbit.length;
  if (!n) return;
  snd('whoosh');
  for (const e of G.orbit) {
    const rx = e.x - hero.x, rz = e.z - hero.z, rl = Math.hypot(rx, rz) || 1;
    const fx = 0 - e.x, fz = FZ + 0.5 - e.z, fl = Math.hypot(fx, fz) || 1;
    launch(e, rx / rl * 0.3 + fx / fl, rz / rl * 0.3 + fz / fl, 15 + save.up.power * 0.4, 0, 2 + Math.floor(save.up.power / 3));
  }
  G.orbit = [];
  puff(hero.x, 0.3, hero.z, 10, 1.4);
  if (G.tutStage === 1) { G.tutStage = 2; G.slow = 0; G.smashT = 2.2; G.spawnT = 2.0; }
}

// ---------- update ----------
function update(dt) {
  if (mode !== 'play') { idleAnim(dt); return; }
  if (G.slow) dt *= G.slow;
  G.t += dt;
  const cfg = G.cfg;
  const tutHold = G.tutStage < 2;
  // --- spawning
  G.spawnT -= dt;
  if (G.spawnT <= 0 && G.fort > 0 && !tutHold) {
    G.spawnT = cfg.every * (0.85 + Math.random() * 0.3);
    const k = G.tutStage < 9 ? Math.min(cfg.squad, 6) : cfg.squad;
    const cx = (Math.random() - 0.5) * 2.4, cols = Math.min(7, Math.ceil(Math.sqrt(k * 1.5)));
    for (let i = 0; i < k; i++) {
      const r = Math.random();
      const type = r < cfg.brute ? 'brute' : r < cfg.brute + cfg.runner ? 'runner' : 'grunt';
      const e = spawn(type, cx + (i % cols - (cols - 1) / 2) * 0.55 + (Math.random() - 0.5) * 0.2, FZ + 2.0 - Math.floor(i / cols) * 0.55);
      e.spd = cfg.speed * (e.ty.fast || 1) * (type === 'brute' ? 0.7 : 1) * (0.97 + Math.random() * 0.06);
    }
  }
  // --- hero
  const reach = 0.42 * (1 + save.up.reach * 0.15);
  const capN = cap(save.up.ring);
  if (hero.stun > 0) hero.stun -= dt;
  if (input.down && hero.stun <= 0) {
    let dx = input.x - input.sx, dy = input.y - input.sy; const l = Math.hypot(dx, dy);
    const dead = 6;
    if (l > dead) {
      const m = Math.min(1, (l - dead) / 50) * 7.2;
      const nx = hero.x + dx / l * m * dt, nz = hero.z + dy / l * m * dt;
      hero.x = nx; if (!(inBridge(nz) && Math.abs(nx) > BHALF - 0.25)) hero.z = nz;
      hero.face = Math.atan2(dx, dy);
      if (l > 70) { input.sx = input.x - dx / l * 70; input.sy = input.y - dy / l * 70; }
    }
    hero.spin = Math.min(1, hero.spin + dt * 4);
  } else hero.spin = Math.max(0, hero.spin - dt * 5);
  { const hh = halfAt(hero.z) - 0.25; hero.x = Math.max(-hh, Math.min(hh, hero.x)); }
  hero.z = Math.max(FZ + 2.4, Math.min(GZ - 0.9, hero.z));
  hero.ang += dt * (2 + hero.spin * 13);
  const whirling = hero.spin > 0.5;
  // --- enemies
  const orbitR = 1.45 + G.orbit.length * 0.06;
  for (const e of G.en) {
    if (e.state === 'dead') continue;
    e.t += dt;
    if (e.state === 'walk') {
      if (e.stun > 0) { e.stun -= dt; e.y = Math.max(0, e.y + e.vy * dt); e.vy -= 18 * dt; e.x += e.vx * dt; e.z += e.vz * dt; e.vx *= 0.9; e.vz *= 0.9; }
      else if (!tutHold) {
        // walk toward gate, drift to centre near the gate
        let tx = e.z < BZ1 + 0.5 ? Math.max(-BHALF + 0.4, Math.min(BHALF - 0.4, e.x)) : e.x * (e.z > GZ - 4 ? 0.6 : 1), tz = e.z < BZ0 - 0.2 ? BZ0 + 1 : GZ + 1;
        if (e.z < BZ0 - 0.2) tz = BZ0 + 0.5, tx = Math.max(-BHALF + 0.5, Math.min(BHALF - 0.5, e.x * 0.7));
        let dx = tx - e.x, dz = tz - e.z; const l = Math.hypot(dx, dz) || 1;
        e.x += dx / l * e.spd * dt; e.z += dz / l * e.spd * dt; e.y = 0;
      }
      // separation
      for (const o of G.en) {
        if (o === e || o.state !== 'walk') continue;
        const dx = e.x - o.x, dz = e.z - o.z, d2 = dx * dx + dz * dz, rr = e.r + o.r;
        if (d2 < rr * rr && d2 > 1e-5) { const d = Math.sqrt(d2), p = (rr - d) * 0.5; e.x += dx / d * p; e.z += dz / d * p; }
      }
      { const hh = halfAt(e.z) - e.r * 0.5; e.x = Math.max(-hh, Math.min(hh, e.x)); }
      // touch hero
      const hx = e.x - hero.x, hz = e.z - hero.z, hd = Math.hypot(hx, hz);
      if (whirling && hd < hero.r + e.r + reach) {
        if (e.ty.grab && G.orbit.length < capN) { e.state = 'orbit'; G.orbit.push(e); snd('grab', G.orbit.length); }
      }
      // big soldiers: one fixed rule, held or not. Carry at least its number -> you smash it toward the fortress; fewer -> you bounce off and drop one
      if (!e.ty.grab && hd < hero.r + e.r + 0.15) {
        const need = Math.ceil(e.hp);
        if (G.orbit.length >= need) {
          addCombo(e.x, e.z); snd('thud'); G.shake = Math.max(G.shake, 0.3); puff(e.x, 0.8, e.z, 8, 1.4, 0xffe08a);
          if (e.type === 'king') { e.hp = 0; confetti(e.x, 1.5, e.z, 50, 8); G.king = null; shieldMesh.visible = false; $('shield').style.display = 'none'; kill(e); G.coinsRun += 25; G.shake = 0.5; }
          else { const fx = 0 - e.x, fz = FZ + 0.5 - e.z, fl = Math.hypot(fx, fz) || 1; launch(e, hx / (hd || 1) * 0.4 + fx / fl, hz / (hd || 1) * 0.4 + fz / fl, 14, 1, 5); e.r = 0.5; }
        } else if (hero.stun <= 0) {
          hero.stun = 0.45; const k = 1.6 / (hd || 1); hero.x -= hx * k; hero.z -= hz * k; snd('hurt'); puff(hero.x, 0.6, hero.z, 5);
          e.g.userData.inner.scale.set(1.15, 0.85, 1.15);
          if (G.orbit.length) { const lost = G.orbit.pop(); launch(lost, lost.x - hero.x, lost.z - hero.z, 9, 1, 1); }
        } else { const k = (hero.r + e.r + 0.15 - hd) / (hd || 1); hero.x -= hx * k; hero.z -= hz * k; }
      }
      // reach gate
      if (e.z > GZ - 0.6) { G.gate -= e.ty.dmg; kill(e); if (e === G.king) { G.king = null; shieldMesh.visible = false; $('shield').style.display = 'none'; } puff(e.x, 0.5, e.z, 8, 1.2, 0xff8a8a); snd('hurt'); G.shake = 0.25; gateObj.userData.inner.scale.set(1.08, 0.92, 1.08); updHud(); }
    } else if (e.state === 'orbit') {
      const i = G.orbit.indexOf(e), n = G.orbit.length;
      const a = hero.ang + i / n * Math.PI * 2;
      const tx = hero.x + Math.cos(a) * orbitR, tz = hero.z + Math.sin(a) * orbitR;
      e.x += (tx - e.x) * Math.min(1, dt * 14); e.z += (tz - e.z) * Math.min(1, dt * 14); e.y += (0.45 - e.y) * Math.min(1, dt * 10);
      e.ang = a;
      // orbiters knock or collect walkers
      for (const o of G.en) {
        if (o.state !== 'walk' || o.stun > 0) continue;
        const dx = o.x - e.x, dz = o.z - e.z, d = Math.hypot(dx, dz);
        if (d < e.r + o.r + 0.12) {
          if (o.ty.grab && G.orbit.length < capN) { o.state = 'orbit'; G.orbit.push(o); snd('grab', G.orbit.length); }
          else if (o.ty.grab) { o.stun = 0.6; o.vx = dx / (d || 1) * 5; o.vz = dz / (d || 1) * 5; o.vy = 4; o.y = 0.01; }
        }
      }
      if (!input.down && hero.spin < 0.5) { /* handled by release */ }
    } else if (e.state === 'fly') {
      e.life += dt;
      const sp = Math.hypot(e.vx, e.vz);
      const pz = e.z;
      e.x += e.vx * dt; e.z += e.vz * dt; e.dist += sp * dt;
      if (inBridge(e.z) && Math.abs(e.x) > BHALF) { if (!inBridge(pz)) { e.z = pz; e.vz *= -0.8; } else { e.x = Math.sign(e.x) * BHALF; e.vx *= -0.85; } }
      e.vy -= 9 * dt; e.y += e.vy * dt; if (e.y < 0.35) { e.y = 0.35; e.vy = Math.abs(e.vy) * 0.6 + 1.2; }
      if (Math.abs(e.x) > HALF) { e.x = Math.sign(e.x) * HALF; e.vx *= -0.85; }
      // hit walkers
      for (const o of G.en) {
        if (o === e || o.state !== 'walk' || e.hit.has(o)) continue;
        const dx = o.x - e.x, dz = o.z - e.z, rr = o.r + e.r + 0.15;
        if (dx * dx + dz * dz < rr * rr) {
          e.hit.add(o);
          if (o.type === 'king' || o.type === 'brute') {
            o.hp -= 1 + save.up.power * 0.5; o.stun = 0.25; o.vx = e.vx * 0.06; o.vz = e.vz * 0.06; o.vy = 2;
            o.g.userData.inner.scale.set(1.15, 0.85, 1.15); puff(o.x, 0.8, o.z, 4, 1, 0xffd0d0); snd('thud');
            if (o.hp <= 0) {
              addCombo(o.x, o.z);
              if (o.type === 'king') { confetti(o.x, 1.5, o.z, 50, 8); G.king = null; shieldMesh.visible = false; $('shield').style.display = 'none'; kill(o); G.coinsRun += 25; G.shake = 0.5; }
              else { launch(o, e.vx, e.vz, sp * 0.8, e.gen + 1, 5); o.r = 0.5; }
            }
            e.pierce = 0;
          } else {
            addCombo(o.x, o.z);
            if (e.gen < 4) { const a = Math.atan2(e.vz, e.vx) + (Math.random() - 0.5) * 1.1; launch(o, Math.cos(a), Math.sin(a), sp * 0.85, e.gen + 1, 1); }
            else { kill(o); puff(o.x, 0.5, o.z, 5); }
            e.pierce--;
          }
          if (e.pierce < 0) { e.dist = e.range; break; }
        }
      }
      // hit fortress
      if (e.z < FZ + 1.1) {
        if (G.king) { puff(e.x, 1, e.z, 6, 1, 0xd9b3ff); kill(e); snd('hurt'); }
        else {
          const dmg = (1 + save.up.power * 0.5) * (Math.abs(e.x) < 1.6 ? 1.5 : 1);
          G.fort = Math.max(0, G.fort - dmg); kill(e); puff(e.x, 1.2, FZ + 0.9, 6, 1.2); confetti(e.x, 1.6, FZ + 1.0, 6, 5); snd('thud'); G.shake = Math.max(G.shake, 0.12);
          fortObj.userData.inner.scale.set(1.04, 0.96, 1.04); G.coinsRun += 1; updHud();
          if (G.fort <= 0) winLevel();
        }
        continue;
      }
      if (e.z > GZ - 0.4) { e.vz *= -0.8; e.z = GZ - 0.4; }
      if (e.dist >= e.range) { puff(e.x, 0.4, e.z, 6); kill(e); }
    }
  }
  if (G.tutStage === 0 && G.orbit.length && (G.orbit.length >= capN || !G.en.some(e => e.state === 'walk' && e.ty.grab))) { G.tutStage = 1; G.slow = 0.3; }
  G.full = G.orbit.length >= capN; G.fullT = G.full && input.down ? (G.fullT || 0) + dt : 0;
  if (!input.down && G.orbit.length && hero.spin < 0.95) release();
  G.en = G.en.filter(e => e.state !== 'dead');
  // combo decay
  if (G.comboT > 0) { G.comboT -= dt; if (G.comboT <= 0) G.combo = 0; }
  if (comboHide > 0) { comboHide -= dt; if (comboHide <= 0) comboEl.classList.remove('on'); }
  if (G.gate <= 0 && mode === 'play') loseLevel();
  tutorial(dt);
}

function idleAnim(dt) {
  hero.ang += dt * 2;
  if (G && mode === 'win') { fortObj.position.y = Math.max(-3.6, fortObj.position.y - dt * 3); }
}

// ---------- render sync ----------
const v3 = new THREE.Vector3();
function sync(dt) {
  if (!hero.obj) return;
  const ho = hero.obj; ho.position.set(hero.x, 0, hero.z);
  const inner = ho.userData.inner;
  if (hero.spin > 0.05) { ho.rotation.y = hero.ang * 1.0; inner.rotation.z = Math.sin(hero.ang * 2) * 0.06 * hero.spin; }
  else { let d = hero.face - ho.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); ho.rotation.y += d * Math.min(1, dt * 10); inner.rotation.z = 0; }
  const moving = input.down && Math.hypot(input.x - input.sx, input.y - input.sy) > 6;
  inner.position.y = moving ? Math.abs(Math.sin(performance.now() / 90)) * 0.12 : 0;
  inner.scale.lerp(v3.set(1, 1, 1), Math.min(1, dt * 8));
  if (hero.stun > 0) inner.rotation.x = Math.sin(hero.stun * 30) * 0.2; else inner.rotation.x = 0;
  // swirl decal
  const n = G ? G.orbit.length : 0;
  swirlMesh.position.set(hero.x, 0.05, hero.z);
  const sc = (1.6 + n * 0.09) * 2.1 * (0.6 + hero.spin * 0.4);
  swirlMesh.scale.set(sc, sc, sc); swirlMesh.rotation.z = hero.ang * 1.3; swirlMesh.material.opacity = hero.spin * 0.85;
  if (!G) return;
  // aim strip toward the fortress while holding soldiers
  { const show = mode === 'play' && input.down && n > 0;
    const fx = 0 - hero.x, fz = FZ + 0.8 - hero.z, len = Math.max(0.1, Math.hypot(fx, fz) - 1.6);
    aimMesh.material.opacity += ((show ? (G.full ? 1 : 0.75) : 0) - aimMesh.material.opacity) * Math.min(1, dt * 10);
    aimMesh.visible = aimMesh.material.opacity > 0.02;
    aimMesh.scale.set(G.full ? 1.5 : 1.1, len, 1);
    const k = (1.6 + len / 2) / Math.hypot(fx, fz);
    aimMesh.position.set(hero.x + fx * k, 0.06, hero.z + fz * k);
    aimMesh.rotation.set(-Math.PI / 2, 0, Math.atan2(-fx, -fz) + Math.PI);
    aimMesh.material.map.repeat.set(1, len / 0.9); aimMesh.material.map.offset.y -= dt * (G.full ? 2.4 : 1.2);
    aimMesh.material.color.setHex(G.full ? 0xffe14a : 0xffffff);
    swirlMesh.material.color.setHex(G.full ? 0xffd84a : 0xffffff);
    if (G.full) swirlMesh.scale.multiplyScalar(1 + Math.sin(performance.now() / 70) * 0.05);
  }
  labels(dt);
  for (const e of G.en) {
    const g = e.g, ii = g.userData.inner;
    g.position.set(e.x, e.y, e.z);
    if (e.state === 'walk') {
      g.rotation.set(0, e.stun > 0 ? g.rotation.y + dt * 12 : Math.PI * 0 + Math.atan2(GZ - e.z, 0) * 0, 0);
      g.rotation.y = 0;
      ii.rotation.z = Math.sin(e.t * 11 * (e.ty.fast || 1)) * 0.16; ii.position.y = Math.abs(Math.sin(e.t * 11 * (e.ty.fast || 1))) * 0.07;
      ii.rotation.x = 0;
    } else if (e.state === 'orbit') {
      g.rotation.set(0, -e.ang, 0); ii.rotation.set(0, 0, -Math.PI / 2 * 0.85); ii.position.y = 0;
    } else if (e.state === 'fly') {
      ii.rotation.x += e.spinR * dt; ii.rotation.z += e.spinR * 0.6 * dt;
    }
    ii.scale.lerp(v3.set(1, 1, 1), Math.min(1, dt * 8));
  }
  syncCrowd();
  fortObj.userData.inner.scale.lerp(v3.set(1, 1, 1), Math.min(1, dt * 6));
  gateObj.userData.inner.scale.lerp(v3.set(1, 1, 1), Math.min(1, dt * 6));
  if (shieldMesh.visible) shieldMesh.material.opacity = 0.22 + Math.sin(performance.now() / 300) * 0.06;
  // fortress bar position
  if (mode === 'play') {
    v3.set(0, 0.6, FZ + 1.2).project(camera);
    const r = $('app').getBoundingClientRect();
    const fb = $('fbar'); fb.style.left = ((v3.x + 1) / 2 * r.width) + 'px'; fb.style.top = ((1 - v3.y) / 2 * r.height) + 'px';
  }
}

function updHud() {
  $('coins').textContent = save.coins + (G && mode === 'play' ? G.coinsRun : 0);
  if (!G) return;
  $('fbar').querySelector('i').style.width = Math.max(0, G.fort / G.fortMax * 100) + '%';
  $('gbar').querySelector('i').style.width = Math.max(0, G.gate / 10 * 100) + '%';
}

// ---------- in-world labels: ring count, SMASH / DEFEND ----------
function place(el, x, y, z) {
  v3.set(x, y, z).project(camera); const r = $('app').getBoundingClientRect();
  el.style.left = (v3.x + 1) / 2 * r.width + 'px'; el.style.top = (1 - v3.y) / 2 * r.height + 'px';
}
const badges = [];
function badge(i) {
  if (!badges[i]) { const d = document.createElement('div'); d.className = 'ui badge'; $('app').appendChild(d); badges[i] = d; }
  return badges[i];
}
function labels(dt) {
  { let i = 0; const n = G.orbit.length;
    if (mode === 'play') for (const e of G.en) {
      if (e.ty.grab || e.state !== 'walk') continue;
      const need = Math.ceil(e.hp), b = badge(i++);
      b.style.display = 'flex'; b.textContent = need; b.classList.toggle('win', n >= need); b.classList.toggle('king', e.type === 'king');
      place(b, e.x, e.ty.h + 0.55, e.z);
    }
    for (; i < badges.length; i++) badges[i].style.display = 'none'; }
  const play = mode === 'play', rc = $('ringc'), tg = $('tgt'), df = $('def');
  const n = G.orbit.length, capN = cap(save.up.ring);
  rc.style.display = play && n > 0 ? 'flex' : 'none';
  if (n > 0) { rc.textContent = G.full ? 'FULL!' : `${n}/${capN}`; rc.classList.toggle('full', G.full); place(rc, hero.x, 2.9, hero.z); }
  if (G.intro > 0) G.intro -= dt; if (G.smashT > 0) G.smashT -= dt;
  if (G.defT > 0) G.defT -= dt;
  const showT = play && !G.king && (G.intro > 0 || G.smashT > 0 || G.fullT > 0.6 || G.tutStage === 1);
  tg.style.display = showT ? 'flex' : 'none'; if (showT) place(tg, 0, 3.6, FZ - 0.6);
  // first time a soldier gets close to the gate, tell the player to defend it
  if (!G.defShown && G.cfg.n <= 2 && G.en.some(e => e.state === 'walk' && e.z > BZ1 + 1.5)) { G.defShown = 1; G.defT = 2.4; }
  const showD = play && (G.intro > 0 || G.defT > 0);
  df.style.display = showD ? 'flex' : 'none'; if (showD) place(df, 0, 2.4, GZ + 0.3);
}

// ---------- tutorial (level 1, first time): drag into soldiers -> ring fills -> let go ----------
let tutT = 0;
function tutorial(dt) {
  const hand = $('hand'), tip = $('tip');
  if (G.bossTip > 0) { G.bossTip -= dt; tip.style.display = G.bossTip > 0 ? 'block' : 'none'; tip.textContent = 'THROW AT THE KING!'; return; }
  // outside the tutorial: if the ring is full and the player keeps holding, remind them once in a while
  if (G.tutStage >= 2) {
    hand.style.display = 'none';
    const nag = G.cfg.n <= 3 && G.fullT > 1.2;
    tip.style.display = nag ? 'block' : 'none'; if (nag) tip.textContent = 'LET GO!';
    if (G.tutStage === 2 && G.t > 0 && !G.en.some(e => e.state === 'fly')) { G.tutStage = 3; save.tut = 1; persist(); }
    return;
  }
  tutT += dt;
  const r = $('app').getBoundingClientRect();
  const scr = (x, y, z) => { v3.set(x, y, z).project(camera); return [(v3.x + 1) / 2 * r.width, (1 - v3.y) / 2 * r.height]; };
  if (G.tutStage === 0) {
    tip.style.display = 'block'; tip.textContent = 'DRAG INTO THEM';
    tip.style.top = '66%';
    if (input.down) { hand.style.display = 'none'; return; }
    // hand presses on the hero, then slides straight into the group (a drag, not a circle)
    const grp = G.en.filter(e => e.state === 'walk' && e.ty.grab); if (!grp.length) return;
    const gx = grp.reduce((s, e) => s + e.x, 0) / grp.length, gz = grp.reduce((s, e) => s + e.z, 0) / grp.length;
    const [ax, ay] = scr(hero.x, 0.4, hero.z), [bx, by] = scr(gx, 0.4, gz);
    const c = (tutT % 1.8) / 1.8, k = c < 0.2 ? 0 : c < 0.75 ? (c - 0.2) / 0.55 : 1, e = k * k * (3 - 2 * k);
    hand.style.display = 'block'; hand.classList.toggle('press', c > 0.12 && c < 0.85);
    hand.style.opacity = c > 0.9 ? (1 - c) * 10 : 1;
    hand.style.left = ax + (bx - ax) * e + 'px'; hand.style.top = ay + (by - ay) * e + 'px';
  } else if (G.tutStage === 1) {
    tip.style.display = 'block'; tip.textContent = 'LET GO!'; tip.style.top = '66%';
    // hand lifts off the screen
    const [ax, ay] = scr(hero.x, 0.4, hero.z), c = (tutT % 1.2) / 1.2;
    hand.classList.remove('press'); hand.style.display = 'block'; hand.style.opacity = 1 - c;
    hand.style.left = ax + 'px'; hand.style.top = ay - c * 70 + 'px';
  }
}

// ---------- flow ----------
function setMode(m) {
  mode = m;
  ['home', 'win', 'lose', 'paused'].forEach(s => $(s).classList.toggle('on', s === m || (s === 'paused' && m === 'pause')));
  const playing = m === 'play' || m === 'pause';
  $('hud').style.display = playing || m === 'home' ? 'flex' : 'none';
  $('lvl').style.visibility = playing ? 'visible' : 'hidden'; $('pause').style.visibility = playing ? 'visible' : 'hidden';
  $('fbar').style.display = m === 'play' ? 'block' : 'none';
  $('gbar').style.display = m === 'play' ? 'block' : 'none';
  if (m !== 'play') { $('tip').style.display = 'none'; $('hand').style.display = 'none'; }
  if (m === 'home') renderHome();
  updHud();
}
function stars() { return G.gate >= 8 ? 3 : G.gate >= 4 ? 2 : 1; }
function winLevel() {
  const s = stars();
  const gain = G.coinsRun + (20 + G.cfg.n * 5) * s;
  save.coins += gain; save.level++; persist();
  confetti(0, 3, FZ, 70, 10); snd('win');
  for (const e of G.en) if (e.state !== 'fly') { puff(e.x, 0.5, e.z, 3); kill(e); }
  G.orbit = [];
  mode = 'win';
  $('fbar').style.display = 'none';
  setTimeout(() => {
    setMode('win');
    $('win').querySelectorAll('.stars i').forEach((el, i) => el.classList.toggle('on', i < s));
    $('wgain').textContent = '+' + gain;
  }, 1100);
}
function loseLevel() {
  const gain = Math.round(G.coinsRun * 0.5);
  save.coins += gain; persist();
  G.orbit = [];
  setMode('lose'); $('lgain').textContent = '+' + gain;
}
function renderHome() {
  $('homelvl').textContent = (save.level % 5 === 0 ? 'BOSS ' : 'LEVEL ') + save.level;
  $('ups').innerHTML = UPS.map(u => {
    const l = save.up[u.k], c = cost(l), max = l >= MAXUP;
    return `<button class="card" data-k="${u.k}"><b>${u.name}</b><div class="ic" style="background-image:url(${u.ic})"></div><small>LV ${l + 1} · ${u.desc(l)}</small><span class="cost ${(!max && save.coins >= c) ? '' : 'no'}">${max ? 'MAX' : `<i></i>${c}`}</span></button>`;
  }).join('');
  if (G) { clearRun(); G.en = []; }
  fortObj.visible = true; fortObj.position.y = 0;
}
$('ups').addEventListener('click', ev => {
  const b = ev.target.closest('.card'); if (!b) return;
  const k = b.dataset.k, l = save.up[k], c = cost(l);
  if (l >= MAXUP || save.coins < c) { b.animate([{ transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], 200); return; }
  save.coins -= c; save.up[k]++; persist(); renderHome(); updHud(); unlockAudio(); snd('win');
});
function unlockAudio() { try { if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)(); ac.resume?.(); } catch (e) {} }
$('play').onclick = () => { unlockAudio(); startLevel(); };
$('next').onclick = () => setMode('home');
$('retry').onclick = () => startLevel();
$('pause').onclick = ev => { ev.stopPropagation(); setMode('pause'); };
$('resume').onclick = () => setMode('play');
$('quit').onclick = () => setMode('home');

// ---------- input ----------
const app = $('app');
app.addEventListener('pointerdown', ev => {
  if (mode !== 'play' || ev.target.closest('button')) return;
  unlockAudio();
  input.down = true; input.sx = input.x = ev.clientX; input.sy = input.y = ev.clientY;
  app.setPointerCapture?.(ev.pointerId);
});
app.addEventListener('pointermove', ev => { if (input.down) { input.x = ev.clientX; input.y = ev.clientY; } });
const up = () => { input.down = false; };
app.addEventListener('pointerup', up); app.addEventListener('pointercancel', up);

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000); last = now;
  step(dt);
  requestAnimationFrame(frame);
}
function step(dt, norender) {
  update(dt); stepParts(dt); if (norender) return;
  // camera: slight follow of hero + shake
  const sh = G ? G.shake : 0; if (G) G.shake = Math.max(0, G.shake - dt);
  camera.position.copy(camBase); camera.position.x += hero.x * 0.12 + (Math.random() - 0.5) * sh * 0.8; camera.position.y += (Math.random() - 0.5) * sh * 0.8;
  camera.lookAt(camLook.x + hero.x * 0.12, camLook.y, camLook.z + (hero.z - 4) * 0.1);
  camera.updateMatrixWorld(); sync(dt);
  renderer.render(scene, camera);
}

mgr.onLoad = () => {
  buildArena();
  hero.obj = makeModel('hero', 2.2, -Math.PI / 2); scene.add(hero.obj); buildCrowd();
  resize();
  $('load').style.display = 'none';
  setMode('home');
  if (TEST) { window.__wb = { renderer, scene, aim: () => aimMesh, crowd: () => crowd, step, startLevel, input, hero, get G() { return G; }, save, setMode, release, camera }; window.__ready = true; }
  else requestAnimationFrame(frame);
};

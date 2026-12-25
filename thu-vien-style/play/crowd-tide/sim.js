// Crowd Tide — game rules and physics, no rendering (runs in the browser and in node for bot tests).
// Local island coordinates: x across, z along the island (castle is at negative z, top of the screen).

export const R = 0.165;            // body radius of one person
export const MAXB = 520;          // hard cap of blue people on screen
const GACC = 15, DAMP = 2.4, VMAX = 6.2, COH = 0.9, CELL = 0.4;

// ---------- level building ----------
// A level is a list of floor rects plus things standing on them. Builder walks from z=0 toward negative z.
function track() {
  const t = { z: 0, rects: [], walls: [], gates: [], greys: [], squads: [], brutes: [], king: null, castle: null, path: [], start: null, tips: [] };
  // floor section: length, width, centre x, walls 'both' | 'none' | 'l' | 'r'
  t.sec = (len, w, x = 0, walls = 'both') => {
    const z1 = t.z, z0 = t.z - len, x0 = x - w / 2, x1 = x + w / 2;
    t.rects.push([x0, z0, x1, z1]);
    if (walls === 'both' || walls === 'l') t.walls.push([x0 - 0.3, z0, x0, z1]);
    if (walls === 'both' || walls === 'r') t.walls.push([x1, z0, x1 + 0.3, z1]);
    t.z = z0; return { x, z0, z1, zm: (z0 + z1) / 2, w };
  };
  t.endWall = (x0, x1, z) => t.walls.push([x0, z - 0.3, x1, z]);
  return t;
}

function L(fn) { const t = track(); fn(t); delete t.sec; delete t.endWall; return t; }

// hand-made levels; numbers are what you see on badges
export const LEVELS = [
  // 1 — tilt + one big gate
  L(t => { const a = t.sec(9, 8.4); t.endWall(-4.2, 4.2, 0.3); t.start = { x: 0, z: -2.2, n: 10 };
    const b = t.sec(4, 5.2); const c = t.sec(9, 8.4);
    t.gates.push({ x: 0, z: b.zm, w: 5.2, op: 'x', v: 2 });
    t.castle = { x: 0, z: c.z0 + 2.2, n: 12 }; t.endWall(-4.2, 4.2, c.z0);
    t.path = [[0, b.zm], [0, c.z0 + 2.2]]; t.tips = ['tilt']; }),
  // 2 — choose a gate, pick up grey people, open edges
  L(t => { const a = t.sec(8, 8.4); t.endWall(-4.2, 4.2, 0.3); t.start = { x: 0, z: -2, n: 8 };
    t.greys.push({ x: -2.6, z: -6, n: 6 });
    const b = t.sec(7, 8.4, 0, 'none');
    t.gates.push({ x: -2.1, z: b.zm, w: 3.6, op: 'x', v: 2 }, { x: 2.1, z: b.zm, w: 3.6, op: '+', v: 3 });
    const c = t.sec(9, 8.4); t.greys.push({ x: 2.4, z: c.z1 - 2.5, n: 8 });
    t.castle = { x: 0, z: c.z0 + 2.2, n: 30 }; t.endWall(-4.2, 4.2, c.z0);
    t.path = [[-2.6, -6], [-2.1, b.zm], [2.4, c.z1 - 2.5], [0, c.z0 + 2.2]]; t.tips = ['grey', 'edge']; }),
  // 3 — red squad: 1 blue knocks out 1 red
  L(t => { t.sec(8, 8.4); t.endWall(-4.2, 4.2, 0.3); t.start = { x: 0, z: -2, n: 12 };
    const b = t.sec(5, 8.4, 0, 'none'); t.gates.push({ x: 2.1, z: b.zm, w: 3.6, op: 'x', v: 2 }, { x: -2.1, z: b.zm, w: 3.6, op: '+', v: 5 });
    const c = t.sec(8, 8.4); t.squads.push({ x: 0, z: c.zm, n: 9 }); t.greys.push({ x: -3, z: c.zm + 2.5, n: 5 });
    const d = t.sec(9, 8.4); t.castle = { x: 0, z: d.z0 + 2.2, n: 25 }; t.endWall(-4.2, 4.2, d.z0);
    t.path = [[2.1, b.zm], [-3, c.zm + 2.5], [0, c.zm], [0, d.z0 + 2.2]]; t.tips = ['red']; }),
  // 4 — big red: 5 blues to beat a 5
  L(t => { t.sec(8, 8.4); t.endWall(-4.2, 4.2, 0.3); t.start = { x: 0, z: -2, n: 14 };
    const b = t.sec(6, 4.4, 0, 'none'); t.gates.push({ x: 0, z: b.zm, w: 4.4, op: 'x', v: 2 });
    const c = t.sec(8, 8.4); t.brutes.push({ x: -1.6, z: c.zm, n: 5 }); t.squads.push({ x: 2, z: c.zm - 1, n: 8 });
    t.greys.push({ x: 2.8, z: c.z1 - 1.5, n: 6 });
    const d = t.sec(9, 8.4); t.gates.push({ x: 0, z: d.z1 - 1.8, w: 8.4, op: 'x', v: 2 });
    t.castle = { x: 0, z: d.z0 + 2.2, n: 50 }; t.endWall(-4.2, 4.2, d.z0);
    t.path = [[0, b.zm], [2.8, c.z1 - 1.5], [-1.6, c.zm], [0, d.z1 - 1.8], [0, d.z0 + 2.2]]; t.tips = ['big']; }),
  // 5 — BOSS: the king shields the castle
  L(t => { t.sec(8, 8.4); t.endWall(-4.2, 4.2, 0.3); t.start = { x: 0, z: -2, n: 16 };
    const b = t.sec(6, 8.4, 0, 'none'); t.gates.push({ x: -2.1, z: b.zm, w: 3.6, op: 'x', v: 3 }, { x: 2.1, z: b.zm, w: 3.6, op: '+', v: 10 });
    const c = t.sec(7, 8.4); t.squads.push({ x: 1.8, z: c.zm, n: 10 }); t.greys.push({ x: -2.8, z: c.zm, n: 8 });
    const d = t.sec(4, 5.2, 0, 'none'); t.gates.push({ x: 0, z: d.zm, w: 5.2, op: 'x', v: 2 });
    const e = t.sec(11, 8.4); t.king = { x: 0, z: e.zm + 1.2, n: 30 };
    t.castle = { x: 0, z: e.z0 + 2.2, n: 40 }; t.endWall(-4.2, 4.2, e.z0);
    t.path = [[-2.1, b.zm], [-2.8, c.zm], [1.8, c.zm], [0, d.zm], [0, e.zm + 1.2], [0, e.z0 + 2.2]]; t.tips = ['king']; }),
  // 6 — red trap gate next to a good one, narrow bridge
  L(t => { t.sec(7, 8.4); t.endWall(-4.2, 4.2, 0.3); t.start = { x: 0, z: -2, n: 14 };
    const b = t.sec(6, 8.4, 0, 'none'); t.gates.push({ x: -2.1, z: b.zm, w: 3.6, op: '-', v: 10 }, { x: 2.1, z: b.zm, w: 3.6, op: 'x', v: 2 });
    const c = t.sec(7, 3.2, 2.4, 'none'); t.greys.push({ x: 2.4, z: c.zm, n: 6 });
    const d = t.sec(8, 8.4); t.squads.push({ x: -2, z: d.zm, n: 12 }); t.brutes.push({ x: 2, z: d.zm - 1, n: 5 });
    t.gates.push({ x: 0, z: d.z0 + 1.6, w: 8.4, op: 'x', v: 2 });
    const e = t.sec(8, 8.4); t.castle = { x: 0, z: e.z0 + 2.2, n: 45 }; t.endWall(-4.2, 4.2, e.z0);
    t.path = [[2.1, b.zm], [2.4, c.zm], [2, d.zm - 1], [-2, d.zm], [0, d.z0 + 1.6], [0, e.z0 + 2.2]]; t.tips = ['trap']; }),
  // 7 — marching squads
  L(t => { t.sec(7, 8.4); t.endWall(-4.2, 4.2, 0.3); t.start = { x: 0, z: -2, n: 18 };
    const b = t.sec(5, 8.4, 0, 'none'); t.gates.push({ x: -2.1, z: b.zm, w: 3.6, op: 'x', v: 2 }, { x: 2.1, z: b.zm, w: 3.6, op: '+', v: 8 });
    const c = t.sec(10, 8.4); t.squads.push({ x: 0, z: c.zm - 2, n: 14, march: 1 }); t.greys.push({ x: 3, z: c.z1 - 1.5, n: 6 }, { x: -3, z: c.z1 - 1.5, n: 6 });
    const d = t.sec(5, 4.4, 0, 'none'); t.gates.push({ x: 0, z: d.zm, w: 4.4, op: 'x', v: 2 });
    const e = t.sec(9, 8.4); t.squads.push({ x: 0, z: e.zm + 1, n: 12, march: 1 });
    t.castle = { x: 0, z: e.z0 + 2.2, n: 50 }; t.endWall(-4.2, 4.2, e.z0);
    t.path = [[-2.1, b.zm], [-3, c.z1 - 1.5], [3, c.z1 - 2], [0, c.zm - 2], [0, d.zm], [0, e.zm + 1], [0, e.z0 + 2.2]]; t.tips = ['march']; }),
  // 8 — zigzag bridges without walls
  L(t => { t.sec(7, 8.4); t.endWall(-4.2, 4.2, 0.3); t.start = { x: -2, z: -2, n: 16 };
    const b = t.sec(6, 3.4, -2.4, 'none'); t.gates.push({ x: -2.4, z: b.zm, w: 3.4, op: 'x', v: 2 });
    const c = t.sec(3.4, 8.4, 0, 'none'); t.greys.push({ x: 0, z: c.zm, n: 8 });
    const d = t.sec(6, 3.4, 2.4, 'none'); t.gates.push({ x: 2.4, z: d.zm, w: 3.4, op: 'x', v: 2 });
    const e = t.sec(8, 8.4); t.squads.push({ x: -1.5, z: e.zm, n: 16 }); t.brutes.push({ x: 2, z: e.zm, n: 8 });
    const f = t.sec(8, 8.4); t.castle = { x: 0, z: f.z0 + 2.2, n: 45 }; t.endWall(-4.2, 4.2, f.z0);
    t.path = [[-2.4, b.z1 - 0.5], [-2.4, b.z0 + 0.6], [0, c.zm], [2.4, d.z1 - 0.5], [2.4, d.z0 + 0.6], [2, e.zm], [-1.5, e.zm], [0, f.z0 + 2.2]]; t.tips = []; }),
  // 9 — x3 and big numbers
  L(t => { t.sec(7, 8.4); t.endWall(-4.2, 4.2, 0.3); t.start = { x: 0, z: -2, n: 15 };
    const b = t.sec(5, 8.4, 0, 'none'); t.gates.push({ x: -2.1, z: b.zm, w: 3.6, op: 'x', v: 3 }, { x: 2.1, z: b.zm, w: 3.6, op: '-', v: 8 });
    const c = t.sec(9, 8.4); t.squads.push({ x: 2, z: c.zm, n: 20, march: 1 }, { x: -2, z: c.zm - 2.5, n: 10 }); t.brutes.push({ x: 0, z: c.z0 + 1.2, n: 10 });
    const d = t.sec(5, 8.4, 0, 'none'); t.gates.push({ x: -2.1, z: d.zm, w: 3.6, op: '+', v: 15 }, { x: 2.1, z: d.zm, w: 3.6, op: 'x', v: 2 });
    const e = t.sec(9, 8.4); t.castle = { x: 0, z: e.z0 + 2.2, n: 60 }; t.endWall(-4.2, 4.2, e.z0);
    t.path = [[-2.1, b.zm], [-2, c.zm - 1], [2, c.zm], [0, c.z0 + 1.2], [2.1, d.zm], [0, e.z0 + 2.2]]; t.tips = []; }),
  // 10 — BOSS 2
  L(t => { t.sec(7, 8.4); t.endWall(-4.2, 4.2, 0.3); t.start = { x: 0, z: -2, n: 20 };
    const b = t.sec(5, 8.4, 0, 'none'); t.gates.push({ x: -2.1, z: b.zm, w: 3.6, op: '+', v: 12 }, { x: 2.1, z: b.zm, w: 3.6, op: 'x', v: 2 });
    const c = t.sec(8, 8.4); t.squads.push({ x: -2, z: c.zm, n: 16, march: 1 }); t.brutes.push({ x: 2, z: c.zm - 1, n: 8 }); t.greys.push({ x: 3, z: c.z1 - 1.4, n: 8 });
    const d = t.sec(5, 4.4, 0, 'none'); t.gates.push({ x: 0, z: d.zm, w: 4.4, op: 'x', v: 3 });
    const e = t.sec(12, 8.4); t.king = { x: 0, z: e.zm + 1.5, n: 60 }; t.squads.push({ x: 2.6, z: e.zm + 1, n: 10 });
    t.castle = { x: 0, z: e.z0 + 2.2, n: 60 }; t.endWall(-4.2, 4.2, e.z0);
    t.path = [[2.1, b.zm], [3, c.z1 - 1.4], [2, c.zm - 1], [-2, c.zm], [0, d.zm], [2.6, e.zm + 1], [0, e.zm + 1.5], [0, e.z0 + 2.2]]; t.tips = []; }),
];

// ---------- endless levels: seeded generator ----------
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

export function genLevel(n, seed = n * 7919) {
  const r = rng(seed), pick = a => a[Math.floor(r() * a.length)];
  const k = n - 10; // difficulty step beyond hand-made levels
  return L(t => {
    t.sec(7, 8.4); t.endWall(-4.2, 4.2, 0.3); t.start = { x: 0, z: -2, n: 16 + Math.min(14, k) };
    let est = t.start.n; // rough expected crowd for the designed path, used to size enemies
    const blocks = 4 + Math.min(3, Math.floor(k / 4));
    for (let i = 0; i < blocks; i++) {
      const type = i === 0 ? 'gates' : pick(['gates', 'enemy', 'enemy', 'bridge', 'grey', 'gates']);
      if (type === 'gates') {
        const b = t.sec(5, 8.4, 0, 'none'), good = r() < 0.5 ? -1 : 1;
        const gv = est < 40 ? pick([2, 2, 3]) : 2;
        const other = pick([{ op: '+', v: 5 + Math.floor(r() * 10) }, { op: '-', v: 5 + Math.floor(r() * 8) }, { op: 'x', v: 2 }]);
        t.gates.push({ x: 2.1 * good, z: b.zm, w: 3.6, op: 'x', v: gv }, { x: -2.1 * good, z: b.zm, w: 3.6, ...other });
        t.path.push([2.1 * good, b.zm]); est = Math.min(MAXB, est * gv);
      } else if (type === 'bridge') {
        const off = pick([-2.4, 0, 2.4]), b = t.sec(5 + r() * 2, 3.2 + r() * 0.8, off, 'none');
        t.gates.push({ x: off, z: b.zm, w: 3.2, op: 'x', v: 2 });
        t.path.push([off, b.z1 - 0.4], [off, b.z0 + 0.5]); est = Math.min(MAXB, est * 2 * 0.9);
      } else if (type === 'grey') {
        const b = t.sec(6, 8.4), gx = pick([-2.6, 2.6]); const gn = 6 + Math.floor(r() * 8);
        t.greys.push({ x: gx, z: b.zm, n: gn }); t.path.push([gx, b.zm]); est += gn;
      } else {
        const b = t.sec(8, 8.4), sx = pick([-1.8, 1.8]);
        const sn = Math.max(6, Math.round(est * (0.25 + 0.03 * Math.min(8, k))));
        t.squads.push({ x: sx, z: b.zm, n: Math.min(40, sn), march: k > 2 && r() < 0.5 ? 1 : 0 });
        if (k > 1 && r() < 0.6) { const bn = 5 + 5 * Math.floor(r() * (1 + k / 6)); t.brutes.push({ x: -sx, z: b.zm - 1, n: bn }); est -= bn; t.path.push([-sx, b.zm - 1]); }
        t.path.push([sx, b.zm]); est -= Math.min(40, sn);
      }
    }
    const boss = n % 5 === 0;
    const e = t.sec(boss ? 12 : 9, 8.4);
    if (boss) { const kn = Math.round(Math.max(20, est * 0.35)); t.king = { x: 0, z: e.zm + 1.5, n: kn }; est -= kn; t.path.push([0, e.zm + 1.5]); }
    t.castle = { x: 0, z: e.z0 + 2.2, n: Math.max(20, Math.round(est * (0.45 + 0.02 * Math.min(10, k)))) };
    t.endWall(-4.2, 4.2, e.z0); t.path.push([0, e.z0 + 2.2]);
  });
}

export const WORLDS = [
  { name: 'SKY STONE', fric: 1, tint: 0xffffff, sky: '' },
  { name: 'FROST ISLES', fric: 0.55, tint: 0xd6ecff, sky: 'hue-rotate(-12deg) saturate(.8) brightness(1.08)', note: 'SLIPPERY ICE!' },
  { name: 'SUNSET CLIFFS', fric: 1.3, tint: 0xffd9a8, sky: 'sepia(.45) hue-rotate(-28deg) saturate(1.5)', note: 'STICKY SAND' },
];
export const worldOf = n => WORLDS[Math.floor((n - 1) / 10) % 3];
export const levelFor = n => n <= LEVELS.length ? LEVELS[n - 1] : genLevel(n);
export const daily = dayNum => genLevel(14 + (dayNum % 9), dayNum * 104729 + 17);

// ---------- world state ----------
// opts: { start: extra start people, reach: grey join bonus, grip: edge grip, fric: floor friction mult }
export function createWorld(level, opts = {}) {
  const w = {
    lv: level, t: 0, tilt: { x: 0, z: 0 }, input: { x: 0, z: 0 },
    blue: [], grey: [], red: [], brutes: [], king: null, castle: null, gates: [], fx: [],
    state: 'play', peak: 0, fallen: 0, killed: 0, joined: 0,
    grip: 0.08 + (opts.grip || 0) * 0.05, reach: (opts.reach || 0) * 0.07, fric: opts.fric || 1,
  };
  const sn = level.start.n + (opts.start || 0);
  for (let i = 0; i < sn; i++) addBlue(w, level.start.x + spiral(i).x, level.start.z + spiral(i).z, 0);
  for (const g of level.greys) for (let i = 0; i < g.n; i++) { const p = spiral(i, 0.62); w.grey.push({ x: g.x + p.x, z: g.z + p.z, alive: true, a: i * 2.1 }); }
  level.squads.forEach((s, si) => { s.alive = s.n; const cols = Math.ceil(Math.sqrt(s.n * 1.4)); for (let i = 0; i < s.n; i++) { const c = i % cols, rr = Math.floor(i / cols); w.red.push({ x: s.x + (c - (cols - 1) / 2) * 0.46, z: s.z + rr * 0.46 - Math.floor((s.n - 1) / cols) * 0.23, sq: si, alive: true, ph: i * 0.7 }); } });
  w.squads = level.squads.map(s => ({ ...s, alive: s.n }));
  w.brutes = level.brutes.map(b => ({ x: b.x, z: b.z, hp: b.n, max: b.n, r: 0.58, alive: true, hit: 0 }));
  if (level.king) w.king = { x: level.king.x, z: level.king.z, hp: level.king.n, max: level.king.n, r: 0.85, alive: true, hit: 0 };
  w.castle = { x: level.castle.x, z: level.castle.z, hp: level.castle.n, max: level.castle.n, hw: 1.55, hd: 1.35, hit: 0 };
  w.gates = level.gates.map((g, i) => ({ ...g, id: i, used: false, alive: true, pulse: 0 }));
  w.peak = w.blue.length;
  return w;
}

function spiral(i, s = 0.36) { const a = i * 2.39996, r = s * Math.sqrt(i); return { x: Math.cos(a) * r, z: Math.sin(a) * r }; }

function addBlue(w, x, z, mask, vx = 0, vz = 0) {
  if (w.blue.length >= MAXB) return null;
  const b = { x, z, px: x, pz: z, vx, vz, y: 0, vy: 0, mask, fall: false, dead: false, ph: (w.blue.length * 0.37) % 6.28, spawn: 0.25 };
  w.blue.push(b); return b;
}

export function onGround(w, x, z, m = 0) {
  for (const r of w.lv.rects) if (x > r[0] - m && x < r[2] + m && z > r[1] - m && z < r[3] + m) return true;
  return false;
}

export const aliveBlue = w => { let n = 0; for (const b of w.blue) if (!b.dead && !b.fall) n++; return n; };
export function centroid(w) {
  let x = 0, z = 0, n = 0; for (const b of w.blue) if (!b.dead && !b.fall) { x += b.x; z += b.z; n++; }
  return n ? { x: x / n, z: z / n, n } : null;
}

const ev = (w, type, x, z, extra) => w.fx.push({ type, x, z, ...extra });

// ---------- step ----------
export function step(w, dt) {
  if (w.state !== 'play') { w.t += dt; return; }
  w.t += dt;
  // tilt eases toward input (spring back to flat when released)
  const k = 1 - Math.exp(-dt * 9);
  w.tilt.x += (w.input.x - w.tilt.x) * k; w.tilt.z += (w.input.z - w.tilt.z) * k;
  const ax = w.tilt.x * GACC, az = w.tilt.z * GACC;
  const c = centroid(w);
  const damp = Math.exp(-dt * DAMP * w.fric);
  // integrate blues
  for (const b of w.blue) {
    if (b.dead) continue;
    if (b.spawn > 0) b.spawn -= dt;
    b.px = b.x; b.pz = b.z;
    if (b.fall) { b.vy -= 22 * dt; b.y += b.vy * dt; b.x += b.vx * dt; b.z += b.vz * dt; if (b.y < -9) b.dead = true; continue; }
    b.vx += ax * dt; b.vz += az * dt;
    if (c) { const dx = c.x - b.x, dz = c.z - b.z, d = Math.hypot(dx, dz); if (d > 0.5) { b.vx += dx / d * COH * dt; b.vz += dz / d * COH * dt; } }
    b.vx *= damp; b.vz *= damp;
    const sp = Math.hypot(b.vx, b.vz); if (sp > VMAX) { b.vx *= VMAX / sp; b.vz *= VMAX / sp; }
    b.x += b.vx * dt; b.z += b.vz * dt;
  }
  // marching reds walk toward the crowd when it is near
  if (c) for (const s of w.squads) if (s.march && s.alive > 0) {
    let sx = 0, sz = 0, n = 0; w.red.forEach(r => { if (r.alive && r.sq === w.squads.indexOf(s)) { sx += r.x; sz += r.z; n++; } });
    if (!n) continue; sx /= n; sz /= n;
    const dx = c.x - sx, dz = c.z - sz, d = Math.hypot(dx, dz);
    if (d < 8 && d > 0.3) { const mx = dx / d * 1.1 * dt, mz = dz / d * 1.1 * dt; const si = w.squads.indexOf(s);
      for (const r of w.red) if (r.alive && r.sq === si && onGround(w, r.x + mx * 4, r.z + mz * 4, -0.2)) { r.x += mx; r.z += mz; } }
  }
  if (w.king && w.king.alive && c) { const K = w.king, dx = c.x - K.x, dz = c.z - K.z, d = Math.hypot(dx, dz); if (d < 9 && d > 1) { const nx = K.x + dx / d * 0.7 * dt, nz = K.z + dz / d * 0.7 * dt; if (onGround(w, nx, nz, -0.9)) { K.x = nx; K.z = nz; } } }

  // spatial hash of blues
  const grid = new Map(), key = (x, z) => ((Math.floor(x / CELL) + 512) << 11) | (Math.floor(z / CELL) + 1024);
  for (let i = 0; i < w.blue.length; i++) { const b = w.blue[i]; if (b.dead || b.fall) continue; const kk = key(b.x, b.z); let a = grid.get(kk); if (!a) grid.set(kk, a = []); a.push(i); }
  const near = (x, z, rad, f) => { const r = Math.ceil(rad / CELL); const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    for (let ix = cx - r; ix <= cx + r; ix++) for (let iz = cz - r; iz <= cz + r; iz++) { const a = grid.get(((ix + 512) << 11) | (iz + 1024)); if (a) for (const i of a) if (f(w.blue[i], i) === false) return; } };
  // separation
  const D = R * 2;
  for (let i = 0; i < w.blue.length; i++) { const b = w.blue[i]; if (b.dead || b.fall) continue;
    near(b.x, b.z, D, (o, j) => { if (j <= i || o.dead || o.fall) return; let dx = o.x - b.x, dz = o.z - b.z, d2 = dx * dx + dz * dz;
      if (d2 < D * D) { let d = Math.sqrt(d2); if (d < 1e-4) { dx = Math.cos(i + j); dz = Math.sin(i + j); d = 1; } else { dx /= d; dz /= d; } const p = (D - d) * 0.5; b.x -= dx * p; b.z -= dz * p; o.x += dx * p; o.z += dz * p; } }); }
  // walls
  for (const b of w.blue) { if (b.dead || b.fall) continue;
    for (const wl of w.lv.walls) { const x0 = wl[0] - R, x1 = wl[2] + R, z0 = wl[1] - R, z1 = wl[3] + R;
      if (b.x > x0 && b.x < x1 && b.z > z0 && b.z < z1) { const dl = b.x - x0, dr = x1 - b.x, du = b.z - z0, dd = z1 - b.z, m = Math.min(dl, dr, du, dd);
        if (m === dl) { b.x = x0; b.vx = Math.min(0, b.vx); } else if (m === dr) { b.x = x1; b.vx = Math.max(0, b.vx); } else if (m === du) { b.z = z0; b.vz = Math.min(0, b.vz); } else { b.z = z1; b.vz = Math.max(0, b.vz); } } } }
  // gates: each person is changed by each gate only once
  for (const g of w.gates) { if (!g.alive) continue; const bit = 1 << g.id, x0 = g.x - g.w / 2, x1 = g.x + g.w / 2;
    const n0 = w.blue.length;
    for (let i = 0; i < n0; i++) { const b = w.blue[i]; if (b.dead || b.fall || (b.mask & bit)) continue;
      if (b.x < x0 || b.x > x1) continue;
      if ((b.pz - g.z) * (b.z - g.z) > 0 || b.pz === b.z) continue;
      b.mask |= bit; g.pulse = 0.25;
      if (g.op === 'x') { for (let k2 = 1; k2 < g.v; k2++) { const nb = addBlue(w, b.x + (k2 % 2 ? 0.12 : -0.12), b.z + (b.vz < 0 ? 0.1 : -0.1) * k2, b.mask, b.vx, b.vz); if (nb) nb.spawn = 0.3; } }
      else if (g.op === '+') { for (let k2 = 0; k2 < g.v; k2++) { const p = spiral(k2 + 1, 0.3); const nb = addBlue(w, b.x + p.x, b.z + p.z, b.mask | bit, b.vx, b.vz); if (nb) nb.spawn = 0.3; } g.alive = false; ev(w, 'gatepop', g.x, g.z, { op: g.op, v: g.v }); break; }
      else if (g.op === '-') { // removes the v people nearest the gate, starting with this one
        const list = w.blue.filter(o => !o.dead && !o.fall).sort((a, c2) => Math.hypot(a.x - g.x, a.z - g.z) - Math.hypot(c2.x - g.x, c2.z - g.z));
        for (let k2 = 0; k2 < g.v && k2 < list.length; k2++) { list[k2].dead = true; ev(w, 'poof', list[k2].x, list[k2].z); w.killed++; }
        g.alive = false; ev(w, 'gatepop', g.x, g.z, { op: g.op, v: g.v }); break; }
    }
  }
  // greys join on touch
  for (const gr of w.grey) { if (!gr.alive) continue; let hit = false;
    near(gr.x, gr.z, D + w.reach + 0.05, o => { if (o.dead || o.fall) return; if (Math.hypot(o.x - gr.x, o.z - gr.z) < D + w.reach + 0.05) { hit = true; return false; } });
    if (hit) { gr.alive = false; const nb = addBlue(w, gr.x, gr.z, 0); if (nb) nb.spawn = 0.35; w.joined++; ev(w, 'join', gr.x, gr.z); } }
  // reds: one blue knocks out one red
  for (const r of w.red) { if (!r.alive) continue; let tgt = null;
    near(r.x, r.z, D + 0.04, o => { if (o.dead || o.fall) return; if (Math.hypot(o.x - r.x, o.z - r.z) < D + 0.04) { tgt = o; return false; } });
    if (tgt) { tgt.dead = true; r.alive = false; w.squads[r.sq].alive--; w.killed++; ev(w, 'clash', r.x, r.z); } }
  // big reds / king / castle: every blue that touches removes 1 from the number
  const bigHit = (B, shield) => { if (!B.alive) return;
    near(B.x, B.z, B.r + R + 0.05, o => { if (o.dead || o.fall) return; const dx = o.x - B.x, dz = o.z - B.z, d = Math.hypot(dx, dz) || 1e-3;
      if (d < B.r + R + 0.02) { if (B.hp > 0 && !shield) { o.dead = true; B.hp--; B.hit = 0.15; w.killed++; ev(w, 'clash', o.x, o.z); if (B.hp <= 0) { B.alive = false; ev(w, 'bigpop', B.x, B.z, { king: B === w.king }); return false; } }
        else { o.x = B.x + dx / d * (B.r + R + 0.02); o.z = B.z + dz / d * (B.r + R + 0.02); } } }); };
  for (const B of w.brutes) bigHit(B, false);
  if (w.king) bigHit(w.king, false);
  { const C = w.castle, shield = !!(w.king && w.king.alive);
    for (const o of w.blue) { if (o.dead || o.fall) continue; const x0 = C.x - C.hw - R, x1 = C.x + C.hw + R, z0 = C.z - C.hd - R, z1 = C.z + C.hd + R;
      if (o.x > x0 && o.x < x1 && o.z > z0 && o.z < z1) {
        if (!shield && C.hp > 0) { o.dead = true; C.hp--; C.hit = 0.15; w.killed++; ev(w, 'castlehit', o.x, o.z); if (C.hp <= 0) { w.state = 'won'; ev(w, 'win', C.x, C.z); break; } }
        else { const dl = o.x - x0, dr = x1 - o.x, du = o.z - z0, dd = z1 - o.z, m = Math.min(dl, dr, du, dd);
          if (m === dl) o.x = x0; else if (m === dr) o.x = x1; else if (m === du) o.z = z0; else { o.z = z1; o.vz = Math.max(0.6, o.vz); } if (shield) ev(w, 'shield', o.x, o.z); } } } }
  // falling off the island
  for (const b of w.blue) { if (b.dead || b.fall) continue; if (!onGround(w, b.x, b.z, w.grip)) { b.fall = true; b.vy = 0.5; w.fallen++; ev(w, 'fall', b.x, b.z); } }
  // housekeeping
  if (w.blue.length > 200 && w.blue.some(b => b.dead)) w.blue = w.blue.filter(b => !b.dead);
  const n = aliveBlue(w); if (n > w.peak) w.peak = n;
  for (const B of w.brutes) if (B.hit > 0) B.hit -= dt; if (w.king && w.king.hit > 0) w.king.hit -= dt; if (w.castle.hit > 0) w.castle.hit -= dt;
  for (const g of w.gates) if (g.pulse > 0) g.pulse -= dt;
  if (w.state === 'play' && n === 0 && !w.blue.some(b => b.fall && !b.dead)) w.state = 'lost';
  if (w.state === 'play' && w.t > 150) w.state = 'lost';
}

export function stars(w) { const s = aliveBlue(w); let k = 1; if (w.fallen <= Math.max(3, w.peak * 0.1)) k++; if (s >= w.peak * 0.25) k++; return k; }

// ---------- bot: tilts toward the designed path ----------
export function botInput(w, bs) {
  const c = centroid(w); if (!c) return { x: 0, z: 0 };
  const P = w.lv.path; if (bs.i == null) bs.i = 0;
  while (bs.i < P.length - 1) { const p = P[bs.i]; if (Math.hypot(p[0] - c.x, p[1] - c.z) < 1.2 || c.z < p[1] - 0.6) bs.i++; else break; }
  const p = P[bs.i]; let dx = p[0] - c.x, dz = p[1] - c.z; const d = Math.hypot(dx, dz) || 1;
  // ease off when moving fast toward the target (braking) — like a careful thumb
  let sp = 0, n = 0; for (const b of w.blue) if (!b.dead && !b.fall) { sp += b.vx * dx / d + b.vz * dz / d; n++; } sp /= n || 1;
  const m = sp > 3.2 ? -0.3 : Math.min(1, 0.45 + d * 0.15);
  return { x: dx / d * m, z: dz / d * m };
}

// ---------- calibration: size the king and castle from a bot run, so every level is winnable on its designed path ----------
function runBot(lv, opts) { const w = createWorld(lv, opts); const bs = {}; while (w.state === 'play' && w.t < 150) { w.input = botInput(w, bs); step(w, 1 / 60); w.fx.length = 0; } return w; }
export function calibrate(level, castleK = 0.72, kingK = 0.4, fric = 1) {
  const lv = JSON.parse(JSON.stringify(level));
  if (lv.king) { lv.king.n = 99999; const w = runBot(lv, { fric }); lv.king.n = Math.max(10, Math.round((99999 - w.king.hp) * kingK)); }
  lv.castle.n = 99999; const w2 = runBot(lv, { fric });
  return { king: lv.king ? lv.king.n : 0, castle: Math.max(10, Math.round((99999 - w2.castle.hp) * castleK)) };
}
export function applyCal(level, cal) { const lv = JSON.parse(JSON.stringify(level)); if (cal) { if (lv.king && cal.king) lv.king.n = cal.king; lv.castle.n = cal.castle; } return lv; }

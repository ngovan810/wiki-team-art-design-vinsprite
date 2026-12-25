// Keepfall core rules. Pure, deterministic. Shared by the game (preview + play) and tools/bot.mjs.
// Grid cells: 0 empty, 1 stone, 2 plank, 3 gold, 4 iron, 5 roof, 6 moss, 7 ice/sandstone(alt), 9 back panel (not solid).
// RULES (shown in game):
//  1. A block stays only while it is joined (side by side or stacked) to the ground. Cut it loose and it falls.
//  2. Every falling block that lands on an enemy = 1 hit (the block breaks).
//  3. An enemy that drops 2 or more cells = 1 hit.
export const SOLID = t => t >= 1 && t <= 8;
export const ROCKS = {
  stone:   { cells: [[0, 0]], iron: false },
  boulder: { cells: [[0, 0], [1, 0], [0, 1], [1, 1]], iron: false },
  iron:    { cells: [[-1, 0], [0, 0], [1, 0]], iron: true },
  bomb:    { cells: [[-1, -1], [0, -1], [1, -1], [-1, 0], [0, 0], [1, 0], [-1, 1], [0, 1], [1, 1]], iron: true },
};
export const KINDS = { s: { hp: 1, coins: 10 }, k: { hp: 2, coins: 20 }, a: { hp: 1, coins: 15 }, K: { hp: 4, coins: 60 } };

export function cloneState(st) {
  return { W: st.W, H: st.H, blocks: st.blocks.map(b => ({ ...b })), sol: st.sol.map(s => ({ ...s })) };
}

// Returns { state, frames, hits:{id:n}, killed:[id], fallen:Set(blockId), broken:[blockId], coins }
// frames[i] = { bp: Map blockId->[x,y] for moved blocks, sp: [[id,x,y]], ev: [...] }
export function simulate(st0, aimX, aimY, rockName) {
  const st = cloneState(st0), { W, H } = st, B = st.blocks, S = st.sol;
  const grid = new Int32Array(W * H).fill(-1);
  B.forEach((b, i) => { if (b.alive) grid[b.x + b.y * W] = i; });
  const hits = {}, killed = [], fallen = new Set(), broken = [];
  let coins = 0;
  const frames = [];
  const hitSol = (s, n, ev) => {
    if (!s.alive) return;
    s.hp -= n; hits[s.id] = (hits[s.id] || 0) + n; ev.push({ t: 'hit', id: s.id, n });
    if (s.hp <= 0) { s.alive = false; killed.push(s.id); coins += KINDS[s.kind].coins; ev.push({ t: 'die', id: s.id }); }
  };
  const solAt = (x, y) => S.find(s => s.alive && s.x === x && (s.y === y || s.y + 1 === y));
  const kill = (bi, ev, why) => {
    const b = B[bi]; b.alive = false; grid[b.x + b.y * W] = -1;
    if (b.t !== 9) { broken.push(b.id); if (b.t === 3) coins += 25; }
    ev.push({ t: why, id: b.id, x: b.x, y: b.y, bt: b.t });
  };
  // 0. the rock
  const rock = ROCKS[rockName] || ROCKS.stone;
  const ev0 = [];
  const hitOnce = new Set();
  for (const [dx, dy] of rock.cells) {
    const x = aimX + dx, y = aimY + dy;
    if (x < 0 || y < 0 || x >= W || y >= H) continue;
    const bi = grid[x + y * W];
    if (bi >= 0) {
      const t = B[bi].t;
      if (t === 4 && !rock.iron) { ev0.push({ t: 'clank', x, y }); continue; }
      kill(bi, ev0, 'smash');
    }
    const s = solAt(x, y);
    if (s && !hitOnce.has(s.id)) { hitOnce.add(s.id); hitSol(s, 1, ev0); }
  }
  frames.push({ bp: new Map(), sp: S.map(s => [s.id, s.x, s.y]), ev: ev0 });
  for (const s of S) s.drop = 0;

  // 1. gravity, one cell per step
  for (let step = 0; step < 80; step++) {
    const ev = [];
    // supported set
    const sup = new Uint8Array(B.length);
    const q = [];
    for (let x = 0; x < W; x++) { const bi = grid[x]; if (bi >= 0 && SOLID(B[bi].t)) { sup[bi] = 1; q.push(bi); } }
    while (q.length) {
      const bi = q.pop(), b = B[bi];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = b.x + dx, y = b.y + dy;
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const ni = grid[x + y * W];
        if (ni >= 0 && !sup[ni] && SOLID(B[ni].t)) { sup[ni] = 1; q.push(ni); }
      }
    }
    // components of unsupported solids
    const comp = new Int32Array(B.length).fill(-1); const comps = [];
    B.forEach((b, i) => {
      if (!b.alive || !SOLID(b.t) || sup[i] || comp[i] >= 0) return;
      const c = []; const st2 = [i]; comp[i] = comps.length;
      while (st2.length) {
        const k = st2.pop(); c.push(k); const bb = B[k];
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const x = bb.x + dx, y = bb.y + dy;
          if (x < 0 || y < 0 || x >= W || y >= H) continue;
          const ni = grid[x + y * W];
          if (ni >= 0 && comp[ni] < 0 && !sup[ni] && SOLID(B[ni].t)) { comp[ni] = comps.length; st2.push(ni); }
        }
      }
      comps.push(c);
    });
    // landing: a falling group stops when any block rests on something static (or the ground)
    const isStatic = new Uint8Array(B.length); B.forEach((b, i) => { if (b.alive && SOLID(b.t) && sup[i]) isStatic[i] = 1; });
    const landed = new Array(comps.length).fill(false);
    let changed = true;
    while (changed) {
      changed = false;
      comps.forEach((c, ci) => {
        if (landed[ci]) return;
        for (const k of c) {
          const b = B[k];
          if (b.y === 0) { landed[ci] = true; break; }
          const bi = grid[b.x + (b.y - 1) * W];
          if (bi >= 0 && SOLID(B[bi].t) && isStatic[bi]) { landed[ci] = true; break; }
        }
        if (landed[ci]) { for (const k of c) isStatic[k] = 1; changed = true; }
      });
    }
    const moving = new Uint8Array(B.length);
    comps.forEach((c, ci) => { if (!landed[ci]) for (const k of c) moving[k] = 1; });
    // enemies: standing / riding / falling
    let anyMove = false;
    for (const s of S) {
      if (!s.alive) continue;
      if (s.y === 0) { s.mode = 'stand'; continue; }
      const fi = grid[s.x + (s.y - 1) * W];
      if (fi >= 0 && SOLID(B[fi].t)) s.mode = moving[fi] ? 'ride' : 'stand';
      else s.mode = 'fall';
      if (s.mode === 'stand' && s.drop > 0) { if (s.drop >= 2) hitSol(s, 1, ev); s.drop = 0; }
      if (s.mode !== 'stand') anyMove = true;
    }
    const movers = []; B.forEach((b, i) => { if (moving[i]) movers.push(i); });
    if (!movers.length && !anyMove) { if (ev.length) frames.push({ bp: new Map(), sp: S.map(s => [s.id, s.x, s.y]), ev }); break; }
    // move blocks down 1
    movers.sort((a, b) => B[a].y - B[b].y);
    for (const i of movers) grid[B[i].x + B[i].y * W] = -1;
    for (const i of movers) {
      const b = B[i]; b.y -= 1; fallen.add(b.id);
      const oi = grid[b.x + b.y * W];
      if (oi >= 0) kill(oi, ev, 'crumble'); // a back panel in the way
      grid[b.x + b.y * W] = i;
    }
    for (const s of S) { if (s.alive && s.mode !== 'stand') { s.y -= 1; s.drop++; } }
    // falling blocks entering an enemy's cells
    const bp = new Map();
    for (const i of movers) {
      const b = B[i];
      if (!b.alive) continue;
      const s = solAt(b.x, b.y);
      if (s && !(s.mode === 'ride' && s.y === b.y + 1)) { kill(i, ev, 'crush'); hitSol(s, 1, ev); }
      else bp.set(b.id, [b.x, b.y]);
    }
    frames.push({ bp, sp: S.map(s => [s.id, s.x, s.y]), ev });
  }
  // panels left with no solid neighbour vanish
  B.forEach((b, i) => {
    if (!b.alive || b.t !== 9) return;
    let n = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = b.x + dx, y = b.y + dy;
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const ni = grid[x + y * W]; if (ni >= 0 && SOLID(B[ni].t)) n++;
    }
    if (n === 0) { b.alive = false; grid[b.x + b.y * W] = -1; }
  });
  return { state: st, frames, hits, killed, fallen, broken, coins };
}

// ---------- castles ----------
export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// rows top-first. # stone, = plank, $ gold, I iron, ^ roof, m moss, p panel, . empty; enemies s k a K stand on that cell (cell itself = panel)
function fromRows(rows) {
  const H = rows.length, W = rows[0].length, blocks = [], sol = [];
  const map = { '#': 1, '=': 2, '$': 3, 'I': 4, '^': 5, 'm': 6, 'p': 9 };
  for (let r = 0; r < H; r++) for (let x = 0; x < W; x++) {
    const ch = rows[r][x], y = H - 1 - r;
    if (map[ch]) blocks.push({ id: blocks.length, t: map[ch], x, y, alive: true });
    if ('skaK'.includes(ch)) { sol.push({ id: sol.length, kind: ch, x, y, hp: KINDS[ch].hp, maxhp: KINDS[ch].hp, alive: true }); }
  }
  return { W, H, blocks, sol };
}

export const LANDS = [
  { name: 'Green Vale', key: 'grass' },
  { name: 'Frost Peaks', key: 'snow' },
  { name: 'Sun Dunes', key: 'sand' },
];
export const PER_LAND = 8;
export const LEVELS = PER_LAND * LANDS.length;

export function castle(n, seedOverride) {
  // hand-made teaching castles
  if (n === 1) return fromRows([
    '.#####.',
    '.#####.',
    '.#####.',
    '...#...',
    '.s.#.s.',
    '#######']);
  if (n === 2) return fromRows([
    '##m#####m',
    '#########',
    '.#.....#.',
    '.#.s.k.#.',
    '#########']);
  if (n === 3) return fromRows([
    '.a.......',
    '^^^......',
    '##m######',
    '#########',
    '##ppppp##',
    '#pspppkp#',
    '#########']);
  const R = rng(seedOverride || (n * 9973 + 17));
  const lv = n;
  const F = Math.min(4, 1 + Math.floor((lv + 1) / 4) + (R() < .3 ? 1 : 0));
  const W = Math.min(13, 9 + 2 * Math.floor(R() * 3));
  const towerL = lv >= 4 && R() < .8, towerR = lv >= 6 && R() < .7;
  const th = 2 + Math.floor(R() * 2);
  const H = 1 + F * 3 + 1 + (towerL || towerR ? th + 1 : 0);
  const g = []; for (let y = 0; y < H; y++) g.push(new Array(W).fill('.'));
  const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H) g[y][x] = c; };
  for (let x = 0; x < W; x++) set(x, 0, '#');
  const rooms = [];
  for (let f = 0; f < F; f++) {
    const ry = 1 + 3 * f;
    const narrow = f > 0 && R() < .35; // upper floors can be set in (overhang)
    const x0 = narrow ? 1 : 0, x1 = narrow ? W - 2 : W - 1;
    for (let y = ry; y < ry + 2; y++) for (let x = x0; x <= x1; x++) set(x, y, 'p');
    // walls; ground floor may have doors (wall only on upper cell)
    const door = f === 0 && R() < .6;
    for (const wx of [x0, x1]) { set(wx, ry + 1, '#'); set(wx, ry, door ? 'p' : '#'); }
    // inner pillars
    const np = Math.floor(R() * (W > 9 ? 3 : 2));
    const used = new Set();
    for (let k = 0; k < np; k++) {
      const px = x0 + 2 + Math.floor(R() * (x1 - x0 - 3));
      if (used.has(px) || used.has(px - 1) || used.has(px + 1)) continue; used.add(px);
      const iron = lv >= 9 && R() < .25 + lv * .01;
      set(px, ry, iron ? 'I' : '#'); set(px, ry + 1, iron ? 'I' : '#');
    }
    // slab
    for (let x = x0; x <= x1; x++) set(x, ry + 2, (x === x0 || x === x1) ? '#' : (R() < .12 ? 'm' : '='));
    if (lv >= 5 && R() < .5) set(x0 + 1 + Math.floor(R() * (x1 - x0 - 1)), ry + 2, '$');
    if (lv >= 12 && R() < .35) { const ix = x0 + Math.floor(R() * 2) * (x1 - x0); set(ix, ry + 1, 'I'); }
    for (let x = x0 + 1; x < x1; x++) if (g[ry][x] === 'p' && g[ry + 1][x] === 'p') rooms.push([x, ry, f]);
  }
  const topY = 3 * F;
  // battlements
  for (let x = 0; x < W; x += 2) if (g[topY][x] !== '.') set(x, topY + 1, '#');
  // towers
  const archerSpots = [];
  const tower = (xa) => {
    for (let y = topY + 1; y <= topY + th; y++) { set(xa, y, '#'); set(xa + 1, y, '#'); }
    set(xa, topY + th + 1, '^'); set(xa + 1, topY + th + 1, '^');
    archerSpots.push([xa + (xa === 0 ? 0 : 1), topY + th + 2]);
  };
  if (towerL) tower(0);
  if (towerR) tower(W - 2);
  const Hn = Math.max(H, topY + (towerL || towerR ? th + 4 : 3));
  while (g.length < Hn) g.push(new Array(W).fill('.'));
  // enemies
  const nS = Math.min(rooms.length, 7, 2 + Math.floor(lv * .28) + Math.floor(R() * 2));
  const pick = []; const rr = rooms.slice();
  for (let i = 0; i < nS && rr.length; i++) { const j = Math.floor(R() * rr.length); pick.push(rr.splice(j, 1)[0]); }
  const boss = lv % 8 === 0;
  const sol = []; const blocks = [];
  const mapc = { '#': 1, '=': 2, '$': 3, 'I': 4, '^': 5, 'm': 6, 'p': 9 };
  for (let y = 0; y < g.length; y++) for (let x = 0; x < W; x++) { const c = g[y][x]; if (mapc[c]) blocks.push({ id: blocks.length, t: mapc[c], x, y, alive: true }); }
  pick.sort((a, b) => b[1] - a[1]);
  pick.forEach(([x, y], i) => {
    let kind = 's';
    if (boss && i === 0) kind = 'K'; else if (lv >= 4 && R() < Math.min(.5, .1 + lv * .02)) kind = 'k';
    const hp = kind === 'K' ? 3 + Math.floor(lv / 8) : KINDS[kind].hp;
    sol.push({ id: sol.length, kind, x, y, hp, maxhp: hp, alive: true });
  });
  if (lv >= 3) for (const [x, y] of archerSpots.slice(0, lv >= 10 ? 2 : 1)) sol.push({ id: sol.length, kind: 'a', x, y, hp: 1, maxhp: 1, alive: true });
  return { W, H: g.length, blocks, sol };
}

// Greedy bot (used offline to set each castle's rock count, and as the in-game hint)
export function bestShot(st, rocks = ['stone']) {
  let best = null;
  const alive = st.sol.filter(s => s.alive).length;
  for (const r of rocks) for (let y = 0; y < st.H; y++) for (let x = 0; x < st.W; x++) {
    const res = simulate(st, x, y, r);
    if (!res.broken.length && !Object.keys(res.hits).length) continue;
    const dmg = Object.values(res.hits).reduce((a, b) => a + b, 0);
    const score = res.killed.length * 100 + dmg * 30 + res.fallen.size * .2 - (r === 'stone' ? 0 : 40);
    if (!best || score > best.score) best = { x, y, r, score, res, kills: res.killed.length, dmg, alive };
  }
  return best;
}

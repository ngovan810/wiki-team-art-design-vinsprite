/* Wok & Roar — claymation wok-tossing battle. All characters, food, scenery and icons are rendered clay art in assets/. */
'use strict';
(() => {
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
const DW = 1080; let DH = 1920, S = 1, OX = 0, DPR = 1;
const IMG = {}, SND = {};
const ASSETS = ['bg_lantern','bg_harbor','bg_snow','bg_title','bg_meta','counter','logo',
 'chef0','chef1','chef2','chef3','chef4','chef5','nana0','nana1','nana2','nana3',
 ...['pur','gob','pink','horn','blue','boss1','boss2','boss3'].flatMap(k=>[0,1,2,3,4].map(i=>k+i)),
 ...['dumpling','chilli','noodle','shrimp','egg','mushroom','bokchoy','tofu'].flatMap(k=>[k+'_raw',k+'_ck']),
 ...['angry','burnt','coin','flame0','flame1','flame2','flame3','heart','puddle','smoke','sparks','splat','star','steam','swoosh','zzz'].map(k=>'fx_'+k),
 ...['sesame','anise','ginger','garlic','soy','scallion','sugar','pepper','wok_iron','wok_copper','wok_dragon','fan'].map(k=>'i_'+k),
 ...['st_tea','st_lantern','st_spice','st_dumpling','st_noodle','st_sweet'],
 ...['bowl','bowl_broken','card','card_gold','chilli_btn','sign','book','lantern','panel','btn_red','btn_yellow','lock','star','pause'].map(k=>'u_'+k)];
const SOUNDS = ['bowl','burp1','burp2','chomp1','chomp2','chomp3','coin','flare1','flare2','growl1','growl2','roar','sizzle1','sizzle2','splat1','splat2','toss1','toss2','toss3','music_game','music_menu'];

// ---------- persistence ----------
const SAVE_KEY = 'wokroar_v1';
const defSave = () => ({coins:0, stalls:{}, woks:{iron:1}, wok:'iron', recipes:{}, perfectBy:{}, markets:{lantern:0,harbor:0,snow:0}, tut:0, daily:{}, sound:1, style:'clay', stats:{nights:0,fed:0,bestCombo:0}});
let SV = defSave();
try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s) SV = Object.assign(defSave(), s); } catch(e) {}
const save = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(SV)); } catch(e) {} };

// ---------- data ----------
const KINDS = {
  pur:  {name:'Gobble',    hunger:3,   speed:.06,  coins:4},
  gob:  {name:'Forkling',  hunger:1.5, speed:.1,   coins:3},
  horn: {name:'Hornbelly', hunger:6,   speed:.045, coins:8},
  pink: {name:'Slurpo',    hunger:3,   speed:.065, coins:6, picky:1},
  blue: {name:'Big Blu',   hunger:9,   speed:.035, coins:12},
  boss1:{name:'The Grand Glutton', hunger:30, speed:.022, coins:90, boss:1},
  boss2:{name:'Captain Chowder',   hunger:40, speed:.024, coins:120, boss:1},
  boss3:{name:'Auntie Avalanche',  hunger:50, speed:.026, coins:160, boss:1},
};
const MARKETS = [
  {id:'lantern', name:'Lantern Lane', bg:'bg_lantern', boss:'boss1', sub:'Where it all begins',
   waves:[[['pur',4,2.8]],[['pur',3,2.4],['gob',3,2]],[['pur',3,2.2],['horn',2,4.5],['gob',3,1.6]],[['pink',2,2.6],['gob',4,1.6],['pur',3,2.2]],[['blue',1,5],['horn',2,4.5],['pink',2,2.8],['gob',3,1.5]],[['BOSS',1,0],['gob',4,5],['pur',3,6]]]},
  {id:'harbor', name:'Harbor Market', bg:'bg_harbor', boss:'boss2', sub:'Salty sea monsters',
   waves:[[['pur',3,2.6],['pink',2,3]],[['pink',3,2.2],['pur',3,2.4]],[['horn',3,3.5],['gob',5,1.4]],[['pink',4,1.8],['blue',2,5]],[['blue',3,4.5],['horn',2,4],['gob',6,1.1]],[['BOSS',1,0],['pink',5,4],['gob',5,4]]]},
  {id:'snow', name:'Snow Lantern Fest', bg:'bg_snow', boss:'boss3', sub:'Big appetites, cold nights',
   waves:[[['blue',2,4],['pur',3,2.2]],[['horn',3,3],['gob',4,1.6]],[['blue',3,3.5],['pink',3,2]],[['horn',3,3],['blue',2,4],['gob',5,1.2]],[['blue',4,3.5],['horn',3,3],['pink',3,2]],[['BOSS',1,0],['blue',3,6],['gob',6,3.5]]]},
];
const ING = {
  dumpling:{name:'Dumpling', fx:'Splash: feeds nearby monsters too'},
  chilli:  {name:'Chilli',   fx:'Fire breath: the eater burns a neighbour'},
  noodle:  {name:'Noodles',  fx:'Tie-up: stops the eater in its tracks'},
  shrimp:  {name:'Shrimp',   fx:'Bounce: hops on to a second monster'},
  egg:     {name:'Egg',      fx:'Hearty: feeds 80% more'},
  mushroom:{name:'Mushroom', fx:'Drowsy: the eater slows right down'},
  bokchoy: {name:'Bok Choy', fx:'Fresh: +4 combo heat when served'},
  tofu:    {name:'Tofu',     fx:'Wobble: knocks the eater back'},
};
const SPICES = {
  sesame:  {name:'Sesame',      d:'Wider wok: catch food 30% easier', icon:'i_sesame'},
  anise:   {name:'Star Anise',  d:'Perfect window lasts 50% longer', icon:'i_anise'},
  ginger:  {name:'Ginger',      d:'Burnt food counts as cooked, no anger', icon:'i_ginger'},
  garlic:  {name:'Garlic',      d:'Cooked and perfect food feed +0.5', icon:'i_garlic'},
  soy:     {name:'Soy Sauce',   d:'Food cooks 35% faster', icon:'i_soy'},
  scallion:{name:'Spring Onion',d:'Dropping food only halves your combo', icon:'i_scallion'},
  sugar:   {name:'Sugar',       d:'Mend one broken bowl now', icon:'i_sugar', instant:1, repeat:1},
  pepper:  {name:'Pepper',      d:'Splash, fire and bounce hit 50% harder', icon:'i_pepper'},
  fan:     {name:'Paper Fan',   d:'Nana throws faster, sometimes two at once', icon:'i_fan'},
  wokhei:  {name:'Wok Hei',     d:'Every toss adds +1 combo', icon:'u_chilli_btn', rare:1},
  dragon:  {name:'Dragon Breath',d:'A FEAST also feeds every monster 1', icon:'i_wok_dragon', rare:1},
};
const STALLS = [
  {id:'tea',     name:'Tea House',     img:'st_tea',     cost:150, d:'+1 bowl every night'},
  {id:'lantern', name:'Lantern Shop',  img:'st_lantern', cost:250, d:'Start each night already sizzling (Heat 1)'},
  {id:'spice',   name:'Spice Stall',   img:'st_spice',   cost:350, d:'Start each night with a free spice'},
  {id:'dumpling',name:'Dumpling Cart', img:'st_dumpling',cost:450, d:'Dumpling splash +50%'},
  {id:'noodle',  name:'Noodle Bar',    img:'st_noodle',  cost:600, d:'One free reroll at every pick'},
  {id:'sweet',   name:'Sweet Shop',    img:'st_sweet',   cost:800, d:'+25% coins'},
];
const PLOTS = [[711,504],[414,702],[738,936],[198,882],[297,1206],[900,1332]];
const WOKS = [
  {id:'iron',   name:'Iron Wok',   cost:0,    icon:'i_wok_iron',   d:'Trusty and black'},
  {id:'copper', name:'Copper Wok', cost:700,  icon:'i_wok_copper', d:'Food cooks 25% faster'},
  {id:'dragon', name:'Dragon Wok', cost:1600, icon:'i_wok_dragon', d:'Perfect window +40%, every serve lights a fire trail'},
];
const RECIPES = [
  {id:'b_dumpling', name:'Dumpling Barrage', d:'Serve 3+ dumplings at once'},
  {id:'b_chilli',   name:'Volcano Platter',  d:'Serve 3+ chillies at once'},
  {id:'b_noodle',   name:'Noodle Net',       d:'Serve 3+ noodles at once'},
  {id:'b_shrimp',   name:'Shrimp Pinball',   d:'Serve 3+ shrimp at once'},
  {id:'b_egg',      name:'Egg Avalanche',    d:'Serve 3+ eggs at once'},
  {id:'b_mushroom', name:'Sleepy Forest',    d:'Serve 3+ mushrooms at once'},
  {id:'b_bokchoy',  name:'Green Gale',       d:'Serve 3+ bok choy at once'},
  {id:'b_tofu',     name:'Wobble Wall',      d:'Serve 3+ tofu at once'},
  {id:'feast',      name:'Feast!',           d:'Serve 5+ items in one flick'},
  {id:'rainbow',    name:'Night Market Mix', d:'Serve 4 different foods at once'},
  {id:'perfect',    name:'Golden Plate',     d:'Serve 3+ items, all perfect'},
  {id:'banquet',    name:'Midnight Banquet', d:'Serve 8+ items in one flick'},
];

// ---------- utils ----------
const rnd = (a=1,b) => b===undefined ? Math.random()*a : a+Math.random()*(b-a);
const clamp = (v,a,b) => v<a?a:v>b?b:v;
const lerp = (a,b,t) => a+(b-a)*t;
const pick = a => a[(Math.random()*a.length)|0];
const ease = t => 1-(1-t)*(1-t);
function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const today = () => { const d=new Date(); return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate(); };

// ---------- audio ----------
let AC = null, master = null, musicGain = null, musicSrc = null, musicName = '';
const SBUF = {};
function initAudio(){
  if (AC) { if (AC.state==='suspended') AC.resume(); return; }
  try { AC = new (window.AudioContext||window.webkitAudioContext)(); } catch(e) { return; }
  master = AC.createGain(); master.gain.value = SV.sound?1:0; master.connect(AC.destination);
  musicGain = AC.createGain(); musicGain.gain.value = .32; musicGain.connect(master);
  for (const n of SOUNDS) if (SND[n]) AC.decodeAudioData(SND[n].slice(0), b=>{SBUF[n]=b; if(n===wantMusic) playMusic(n);}, ()=>{});
}
function sfx(n, rate=1, vol=1){
  if (!AC || !SBUF[n]) return;
  const s = AC.createBufferSource(); s.buffer = SBUF[n]; s.playbackRate.value = rate;
  const g = AC.createGain(); g.gain.value = vol; s.connect(g); g.connect(master); s.start();
}
let wantMusic = '';
function playMusic(n){
  wantMusic = n; if (!AC || !SBUF[n] || musicName===n) return;
  const old = musicSrc, t = AC.currentTime;
  if (old) { try { old._g.gain.setTargetAtTime(0,t,.3); old.stop(t+1.5); } catch(e){} }
  const s = AC.createBufferSource(); s.buffer = SBUF[n]; s.loop = true;
  const g = AC.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(1,t,.4); s.connect(g); g.connect(musicGain); s._g = g; s.start();
  musicSrc = s; musicName = n;
}

// ---------- loading ----------
async function load(){
  let done = 0; const total = ASSETS.length + SOUNDS.length + 1;
  const bar = document.getElementById('bootbar');
  const tick = () => { done++; bar.style.width = (done/total*100)+'%'; };
  const imgs = ASSETS.map(n => new Promise(res => { const i = new Image(); i.onload = () => { IMG[n]=i; tick(); res(); }; i.onerror = () => { tick(); res(); }; i.src = 'assets/'+n+'.webp'; }));
  const snds = SOUNDS.map(n => fetch('assets/sfx/'+n+'.mp3').then(r=>r.arrayBuffer()).then(b=>{SND[n]=b;}).catch(()=>{}).finally(tick));
  const font = (document.fonts ? document.fonts.load('40px Lilita') : Promise.resolve()).catch(()=>{}).finally(tick);
  await Promise.all([...imgs, ...snds, font]);
  Object.assign(IMG_CLAY, IMG);
  const q = new URLSearchParams(location.search).get('style');
  const want = (q && STYLES.some(s=>s.id===q)) ? q : SV.style;
  if (want && want!=='clay') await applyStyle(want);
  document.getElementById('boot').remove();
  scene = 'title'; requestAnimationFrame(frame);
}

// ---------- layout ----------
function resize(){
  DPR = Math.min(2, window.devicePixelRatio||1);
  const w = innerWidth, h = innerHeight;
  cv.width = Math.round(w*DPR); cv.height = Math.round(h*DPR);
  if (w/h > DW/1920) { S = h*DPR/1920; DH = 1920; OX = (cv.width - DW*S)/2; }
  else { S = w*DPR/DW; DH = Math.min(2400, h*DPR/S); OX = 0; }
}
addEventListener('resize', resize); resize();
// background "cover" transform for the world (bg designed at 1080x1920, anchored bottom)
const BGS = () => Math.max(1, DH/1920);
const bgX = x => 540 + (x-540)*BGS();
const bgY = y => DH - (1920-y)*BGS();
// street perspective (bg coords): z=0 far end, z=1 at the stall
const streetY = z => 830 + 560*Math.pow(z,1.3);
const streetHW = z => 95 + (streetY(z)-640)*0.5;
const mScale = z => (0.58 + 1.08*Math.pow(z,1.25))*BGS();
const mX = (u,z) => bgX(540 + u*streetHW(z));
const mY = z => bgY(streetY(z));

// chef geometry (design px). pose data: [bandanaX frac, wokX frac, wokY frac]
const CLAY_CHEF = [[.353,.769,.573],[.218,.831,.324],[.309,.842,.176],[.376,.777,.612],[.408,.761,.122],[.485,.804,.803]];
let CHEF = CLAY_CHEF;
// ---------- art styles: same game, whole cast and scenery re-made in another material ----------
const STYLES = [
  {id:'clay',    name:'Claymation',   d:'Plasticine stop-motion'},
  {id:'felt',    name:'Felted Wool',  d:'Fuzzy needle-felt'},
  {id:'paper',   name:'Paper Theatre',d:'Layered cut paper'},
  {id:'wood',    name:'Wooden Toys',  d:'Painted toy-box wood'},
  {id:'vinyl',   name:'Vinyl Toys',   d:'Collectible art toys'},
  {id:'ceramic', name:'Porcelain',    d:'Glazed china figurines'},
  {id:'mob',     name:'Mob Toy 3D',   d:'Glossy hyper-casual 3D'},
  {id:'casino',  name:'Royale Casino',d:'Gold, gems and velvet'},
  {id:'casual',  name:'Happy 3D',     d:'Chunky cheerful 3D'},
];
const IMG_CLAY = {}; const STYLE_CACHE = {}; const PREVIEW = {};
let styleBusy = null, STYLE_UI = false;   // STYLE_UI: the style ships its own UI kit (frames drawn 9-slice, buttons 3-slice)
function preview(id){ if (!PREVIEW[id]) { const i = new Image(); i.src = 'assets/s_'+id+'/preview.webp'; PREVIEW[id] = i; } return PREVIEW[id]; }
async function applyStyle(id){
  if (id==='clay') { Object.assign(IMG, IMG_CLAY); CHEF = CLAY_CHEF; STYLE_UI = false; SV.style = 'clay'; save(); return; }
  styleBusy = id;
  try {
    if (!STYLE_CACHE[id]) {
      // one pack.json per style (meta + images as data URIs): keeps the artifact under its file limit
      let meta, src = n => 'assets/s_'+id+'/'+n+'.webp';
      try { const pk = await fetch('assets/s_'+id+'/pack.json').then(r=>{ if(!r.ok) throw 0; return r.json(); }); meta = pk.meta; src = n => pk.img[n]; }
      catch(_) { meta = await fetch('assets/s_'+id+'/meta.json').then(r=>r.json()); }
      const set = {}; const names = Object.keys(meta).filter(k=>k[0]!=='_' && src(k));
      await Promise.all(names.map(n => new Promise(res => { const i = new Image(); i.onload = () => { set[n]=i; res(); }; i.onerror = res; i.src = src(n); })));
      STYLE_CACHE[id] = {set, chef: meta._chef, ui: !!meta._ui};
    }
    Object.assign(IMG, IMG_CLAY, STYLE_CACHE[id].set); CHEF = STYLE_CACHE[id].chef || CLAY_CHEF; STYLE_UI = STYLE_CACHE[id].ui;
    SV.style = id; save();
  } catch(e) { console.warn('style load failed', e); }
  styleBusy = null;
}
const WOK_MIN = 560, WOK_MAX = 870, CK = 1.9;
const feetY = () => DH - 54;
const wokY = () => feetY() - 500*CK*(1-CHEF[0][2]);
const counterTop = () => DH - 368;

// ---------- drawing helpers ----------
const NINE = {u_card:1, u_card_gold:1, u_panel:1};
// text on cards/panels: dark ink, light ink on the dark velvet frames of Royale Casino
function INK(k){ const dark = SV.style==='casino' && STYLE_UI; return dark ? ['#fbe7c0','#f2c66d','#ffd36b'][k||0] : ['#5a3018','#9a5a32','#8a5a00'][k||0]; }
function nine(im, x, y, w, h){
  const iw = im.width, ih = im.height, c = Math.floor(Math.min(iw, ih)*.3), d = Math.min(c, w*.45, h*.45);
  const sx = [0, c, iw-c, iw], dx = [x, x+d, x+w-d, x+w], sy = [0, c, ih-c, ih], dy = [y, y+d, y+h-d, y+h];
  for (let i=0;i<3;i++) for (let j=0;j<3;j++) ctx.drawImage(im, sx[i], sy[j], sx[i+1]-sx[i], sy[j+1]-sy[j], dx[i], dy[j], dx[i+1]-dx[i]+(i<2?1:0), dy[j+1]-dy[j]+(j<2?1:0));
}
function img(n, x, y, w, h, o){
  const im = IMG[n]; if (!im) return;
  o = o || {};
  if (STYLE_UI && NINE[n] && w != null && h != null) {
    const ax = o.ax==null?.5:o.ax, ay = o.ay==null?.5:o.ay;
    ctx.save(); ctx.translate(x, y); if (o.rot) ctx.rotate(o.rot); if (o.a != null) ctx.globalAlpha *= o.a;
    nine(im, -w*ax, -h*ay, w, h); ctx.restore(); return;
  }
  if (w == null) w = im.width*(o.s||1);
  if (h == null) h = im.height*(o.s||1)*(w/(im.width*(o.s||1)));
  const ax = o.ax==null?.5:o.ax, ay = o.ay==null?.5:o.ay;
  ctx.save(); ctx.translate(x, y);
  if (o.rot) ctx.rotate(o.rot);
  if (o.a != null) ctx.globalAlpha *= o.a;
  const sx = (o.flip?-1:1)*(o.sx||1), sy = o.sy||1;
  if (sx!==1||sy!==1) ctx.scale(sx, sy);
  ctx.drawImage(im, -w*ax, -h*ay, w, h);
  ctx.restore();
}
// long pill from a round button image: left cap, stretched centre strip, right cap (no distortion)
function pill3(n, x, y, w, h){
  const im = IMG[n]; if (!im) return;
  const iw = im.width, ih = im.height, cap = Math.floor(Math.min(iw/2 - 2, ih*.5)), dw = h*cap/ih, mid = Math.max(0, w - 2*dw);
  ctx.drawImage(im, 0, 0, cap, ih, x - w/2, y - h/2, dw, h);
  ctx.drawImage(im, cap, 0, iw - 2*cap, ih, x - w/2 + dw - 1, y - h/2, mid + 2, h);
  ctx.drawImage(im, iw - cap, 0, cap, ih, x + w/2 - dw, y - h/2, dw, h);
}
const sz = (n, s=1) => IMG[n] ? [IMG[n].width*s, IMG[n].height*s] : [0,0];
function clayText(str, x, y, size, o){
  o = o || {};
  ctx.save(); ctx.font = size+'px Lilita, system-ui, sans-serif'; ctx.textAlign = o.align||'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.miterLimit = 2;
  if (o.rot) { ctx.translate(x,y); ctx.rotate(o.rot); x=0; y=0; }
  if (o.sc) { ctx.translate(x,y); ctx.scale(o.sc,o.sc); x=0; y=0; }
  if (o.a!=null) ctx.globalAlpha *= o.a;
  const flat = o.flat;
  if (!flat) {
    ctx.fillStyle = 'rgba(30,12,4,.45)'; ctx.fillText(str, x+size*.04, y+size*.1);
    ctx.lineWidth = size*.3; ctx.strokeStyle = o.dark||'#4a2615'; ctx.strokeText(str, x, y+size*.05);
    ctx.lineWidth = size*.17; ctx.strokeStyle = o.stroke||'#e2552b'; ctx.strokeText(str, x, y);
  }
  const g = ctx.createLinearGradient(0, y-size*.5, 0, y+size*.5);
  const f = o.fill||'#fff3d6'; g.addColorStop(0, f); g.addColorStop(1, o.fill2||'#f2cf94');
  ctx.fillStyle = flat ? (o.fill||'#4a2615') : g; ctx.fillText(str, x, y);
  ctx.restore();
}
function wrap(str, maxW, size){
  ctx.font = size+'px Lilita, system-ui, sans-serif';
  const words = str.split(' '), lines = []; let cur = '';
  for (const w of words) { const t = cur?cur+' '+w:w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur); return lines;
}
function vignette(){
  const g = ctx.createRadialGradient(540, DH*.55, DH*.25, 540, DH*.55, DH*.8);
  g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(1,'rgba(8,4,20,.55)');
  ctx.fillStyle = g; ctx.fillRect(-OX/S, 0, DW+2*OX/S, DH);
}
function drawBg(n, dim){
  const s = BGS(), w = 1080*s, h = 1920*s;
  img(n, 540, DH - h/2, w, h);
  if (dim) { ctx.fillStyle = 'rgba(10,6,24,'+dim+')'; ctx.fillRect(-OX/S,0,DW+2*OX/S,DH); }
}

// ---------- UI buttons (immediate mode) ----------
let buttons = [];
function button(id, x, y, w, h, fn){ buttons.push({id,x,y,w,h,fn}); }
function hitButton(px, py){ for (let i=buttons.length-1;i>=0;i--){ const b=buttons[i]; if (px>=b.x-b.w/2&&px<=b.x+b.w/2&&py>=b.y-b.h/2&&py<=b.y+b.h/2) return b; } return null; }
function bigButton(id, label, x, y, w, fn, yellow, disabled){
  const pressed = press && press.id===id;
  const n = yellow?'u_btn_yellow':'u_btn_red', [iw,ih] = sz(n);
  const h = w*0.42;
  ctx.save(); ctx.translate(x,y); if (pressed) ctx.scale(.94,.94); if (disabled) ctx.globalAlpha=.5;
  // clay pill made of the round button stretched
  if (STYLE_UI) pill3(n, 0, 0, w, h*1.25); else img(n, 0, 0, w, h*1.25, {});
  clayText(label, 0, -h*.02, h*.42, {fill:'#fff6e4', fill2:'#ffe1b0', stroke: yellow?'#c9761a':'#a3271a'});
  ctx.restore();
  if (!disabled) button(id, x, y, w, h*1.2, fn);
}
function iconButton(id, icon, x, y, s, fn, label){
  const pressed = press && press.id===id;
  ctx.save(); ctx.translate(x,y); if (pressed) ctx.scale(.9,.9);
  img(icon, 0, 0, null, null, {s});
  if (label) clayText(label, 0, sz(icon,s)[1]*.55+18, 30);
  ctx.restore();
  const [w,h] = sz(icon,s); button(id, x, y, Math.max(w,110), Math.max(h,110), fn);
}
function panel(x, y, w, h){ img('u_panel', x, y, w, h); }

// ---------- game state ----------
let scene = 'load', T = 0, last = 0, press = null;
let run = null, overlay = null, shake = 0, shakeMag = 0, hitstop = 0, zoomPunch = 0;
let particles = [], texts = [], coinsFly = [], toasts = [];
let chef = {x:640, tx:640, vx:0, pose:0, poseT:0, squash:0};
let nana = {pose:0, t:0};
let stepClock = 0, stepSeed = 0; // stop-motion stepping at 12 fps
let hud = {coins:0};

function newRun(mi, tier, daily){
  const m = MARKETS[mi];
  const rng = daily ? mulberry(daily.seed) : Math.random;
  const r = {mi, m, tier, daily: daily||null, rng, wave:0, bowls:3 + (SV.stalls.tea?1:0), maxBowls:3+(SV.stalls.tea?1:0),
    combo:0, bestCombo:0, heat:0, items:[], mons:[], spawns:[], waveT:0, waveState:'fight', clearT:0,
    pantry:{dumpling:3, chilli:1}, spices:{}, coins:0, fed:0, nanaT:1.2, served:0, feasts:0, perfects:0, newRecipes:[], t:0,
    tut: SV.tut ? 99 : 0, tutMoved:0, tutCatch:0, tutToss:0, over:false, rerolls:0, bossRoarT:6};
  if (daily) { r.pantry = daily.pantry; for (const s of daily.spices) r.spices[s]=1; }
  if (SV.stalls.lantern) r.combo = 6;
  if (SV.stalls.spice) { const k = pick(Object.keys(SPICES).filter(k=>!SPICES[k].rare&&!SPICES[k].instant)); r.spices[k]=1; r.freeSpice=k; }
  run = r; particles=[]; texts=[]; coinsFly=[]; toasts=[];
  chef.x = chef.tx = 640; updateHeat();
  startWave(0);
  for (let i=0;i<3;i++) r.items.push({type: i<2?'dumpling':Object.keys(r.pantry)[1]||'dumpling', c:.1, st:'wok', x:640, y:wokY(), vx:0, vy:0, rot:0, vr:0, slot:Math.random(), age:0, cookFx:0});
  scene = 'play'; overlay = null; playMusic('music_game');
  if (r.freeSpice) say('Spice Stall gift: '+SPICES[r.freeSpice].name+'!', 540, DH*.36, 44, 2.2);
}
function startWave(i){
  const r = run; r.wave = i; r.waveState = 'fight'; r.waveT = 0; r.spawns = [];
  const W = r.m.waves[i]; const hm = 1 + .18*(r.tier-1), sm = 1 + .05*(r.tier-1);
  let off = (i===0 && r.tut<3) ? 9999 : 1.5;
  W.forEach((g,gi) => {
    const [k,c0,iv0] = g; const isB = k==='BOSS';
    const count = isB ? c0 : Math.round(c0*(k==="gob"?1.5:2)), iv = isB ? iv0 : iv0/(k==="gob"?1.45:1.9);
    for (let n=0;n<count;n++) r.spawns.push({t: off + gi*1.1 + n*iv*(1/(1+.06*(r.tier-1))), k: isB?r.m.boss:k, hm: isB?hm:hm*.5, sm, q:Math.random()});
  });
  r.spawns.sort((a,b)=>a.t-b.t);
  if (i===5) { say('BOSS NIGHT!', 540, DH*.33, 90, 2.4); setTimeout(()=>sfx('roar',1,.9),400); }
  else if (i>0) say('WAVE '+(i+1), 540, DH*.33, 90, 1.6);
}
function spawnMon(s){
  const K = KINDS[s.k]; const r = run;
  const boss = !!K.boss;
  const m = {k:s.k, K, boss, u: boss?0:rnd(-.7,.7), z:0, hunger:0, max: Math.round(K.hunger*s.hm*2)/2, speed: K.speed*s.sm*rnd(.92,1.08),
    state:'walk', st:0, anim:rnd(1), tie:0, slow:0, burn:0, angry:0, pending:0, fade:1, hitT:0, id:Math.random()};
  if (boss) { m.max = Math.round(K.hunger*s.hm); say(K.name.toUpperCase()+'!', 540, DH*.4, 70, 2.2); sfx('roar',1,1); shakeIt(14,.5); }
  r.mons.push(m);
}

// ---------- items / cooking ----------
const thresholds = () => { const r = run; const a = (r.spices.anise?.18:0) + (SV.wok==='dragon'?.14:0); return {ck:.4, pf:.8, burn:1.25+a}; };
function cookState(it){ const t = thresholds(); return it.c < t.ck ? 'raw' : it.c < t.pf ? 'ck' : it.c < t.burn ? 'pf' : 'burnt'; }
const cookMul = () => (1 + .22*run.heat) * (run.spices.soy?1.35:1) * (SV.wok==='copper'?1.25:1);
function catchHalf(){ return 135 * (run.spices.sesame?1.3:1); }
function nanaThrow(){
  const r = run; const keys = Object.keys(r.pantry); let tot = 0; for (const k of keys) tot += r.pantry[k];
  let x = Math.random()*tot, type = keys[0]; for (const k of keys) { x -= r.pantry[k]; if (x<=0) { type=k; break; } }
  const spread = r.wave===0 ? 70 : 110 + r.wave*25;
  const tx = clamp(chef.x + rnd(-spread, spread), WOK_MIN-30, WOK_MAX+30);
  const sx = NANA_X()+70, sy = NANA_Y()-170, ty = wokY() - 10, dur = rnd(.9,1.1);
  // ballistic: choose vy so it peaks above
  const g = 2600; const vx = (tx-sx)/dur; const vy = (ty - sy - .5*g*dur*dur)/dur;
  r.items.push({type, c:0, st:'air', x:sx, y:sy, vx, vy, rot:rnd(6), vr:rnd(-6,6), from:'nana', age:0, cookFx:0});
  nana.pose = 1; nana.t = .35; sfx('toss3', 1.3, .35);
}
function inWok(){ return run.items.filter(i=>i.st==='wok'); }
function toss(){
  if (scene!=='play' || overlay || run.over) return;
  const r = run, ws = inWok();
  chef.pose = 1; chef.poseT = .2; chef.squash = .12;
  sfx(pick(['toss1','toss2']), rnd(.95,1.08), .7);
  const heatFlare = r.heat>0 || ws.length>0;
  if (heatFlare) { flameBurst = .32 + .06*r.heat; fireFountain(r.heat, ws.length); sfx(pick(['flare1','flare2']), rnd(.9,1.1), .35+.1*r.heat); }
  ws.forEach((it,i) => {
    it.st = 'air'; it.from = 'toss'; it.y -= 10;
    it.vy = -rnd(1420, 1600) - r.heat*70; it.vx = rnd(-70,70) + chef.vx*.25; it.vr = rnd(-9,9);
    it.c += .24*cookMul(); it.tossT = 0;
    puff('fx_steam', it.x, it.y, .3);
  });
  if (r.spices.wokhei && ws.length) addCombo(1);
  if (r.tut===2) { r.tutToss++; if (r.tutToss>=2) tutNext(); }
}
let flameBurst = 0;
function serve(){
  if (scene!=='play' || overlay || run.over) return;
  const r = run;
  // items in wok + items tossed in the last 0.35s
  const list = r.items.filter(i => i.st==='wok' || (i.st==='air' && i.from==='toss' && i.tossT!=null && i.tossT<.35 && i.vy<0));
  const targets = r.mons.filter(m => (m.state==='walk'||m.state==='chomp'||m.state==='angry') && m.z>.02);
  chef.pose = 2; chef.poseT = .32; chef.squash = .18;
  if (!list.length) { sfx('toss1',.8,.5); return; }
  if (!targets.length) { toss(); say('No customers yet!', 540, DH*.55, 40, 1); return; }
  sfx('flare2', .85, .6); sfx('toss2', .8, .8); flameBurst = .5; shakeIt(6,.15);
  const aimU = (chef.x - 715)/155;
  // per-serve combos
  const counts = {}; let allPerfect = true;
  for (const it of list) { counts[it.type]=(counts[it.type]||0)+1; if (cookState(it)!=='pf') allPerfect=false; }
  const sets = Object.keys(counts).filter(k=>counts[k]>=3);
  const n = list.length, distinct = Object.keys(counts).length;
  const feast = n>=5;
  list.forEach((it, idx) => {
    const st = cookState(it);
    let feed = feedOf(it, st) * (sets.includes(it.type)?1.5:1);
    // choose target: column + proximity, avoid overfeeding
    let best=null, bs=1e9;
    for (const m of targets) {
      const left = m.max - m.hunger - m.pending;
      const sc = Math.abs(m.u - aimU)*1.0 + (1-m.z)*.9 + (left<=0?3:0) + (m.boss?-.2:0);
      if (sc<bs) { bs=sc; best=m; }
    }
    best.pending += feed;
    const sx = it.x, sy = it.y;
    it.st = 'serve'; it.target = best; it.t = 0; it.dur = .42 + idx*.05 + (1-best.z)*.18; it.sx = sx; it.sy = sy; it.feed = feed; it.cs = st;
    it.delay = idx*.045;
  });
  r.served += n;
  if (SV.wok==='dragon') addParticle({img:'fx_swoosh', x:chef.x, y:wokY()-60, vx:0, vy:-900, s:.9, life:.6, rot:-Math.PI/2, fade:1});
  // recipes + callouts
  const names = {dumpling:'DUMPLING BARRAGE!', chilli:'VOLCANO PLATTER!', noodle:'NOODLE NET!', shrimp:'SHRIMP PINBALL!', egg:'EGG AVALANCHE!', mushroom:'SLEEPY FOREST!', bokchoy:'GREEN GALE!', tofu:'WOBBLE WALL!'};
  let callY = DH*.47;
  for (const k of sets) { say(names[k], 540, callY, 62, 1.4, '#ffd25e'); callY -= 70; unlock('b_'+k); }
  if (n>=8) unlock('banquet');
  if (feast) {
    r.feasts++; unlock('feast'); say('FEAST!', 540, callY-20, 120, 1.5, '#ffdf6b');
    hitstop = .14; zoomPunch = 1; shakeIt(16,.35);
    if (r.spices.dragon) for (const m of targets) setTimeout(()=>feedMon(m, 1, 'ck', 'chilli', true), 500);
  }
  if (distinct>=4) unlock('rainbow');
  if (allPerfect && n>=3) unlock('perfect');
  if (r.tut===3) tutNext();
}
function feedOf(it, st){
  const r = run;
  let f = st==='raw'?.6 : st==='ck'?1.2 : st==='pf'?2.5 : (r.spices.ginger?1.2:0);
  if ((st==='ck'||st==='pf') && r.spices.garlic) f += .5;
  if (it.type==='egg' && st!=='raw' && st!=='burnt') f *= 1.8;
  return f * (1 + .12*r.heat);
}
function addCombo(n){
  const r = run; r.combo += n; r.bestCombo = Math.max(r.bestCombo, r.combo); updateHeat();
}
const HEAT_AT = [0,6,15,30,50];
function updateHeat(){
  const r = run; let h = 0; for (let i=0;i<HEAT_AT.length;i++) if (r.combo>=HEAT_AT[i]) h=i;
  if (h>r.heat && r.t>0) { say(['','HOT!','WOK HEI!','INFERNO!','DRAGON FIRE!'][h], 540, DH*.58, 70, 1.2, '#ffb02e'); sfx('flare1', .8+h*.1, .7); flameBurst = .6; }
  r.heat = h;
}
function dropItem(it){
  const r = run; it.st = 'gone';
  const y = Math.min(it.y, counterTop()+30);
  addParticle({img:'fx_puddle', x:it.x, y:counterTop()+40, s:.35, life:1.4, fade:1, rot:rnd(-.3,.3), ground:1});
  addParticle({img:'fx_splat', x:it.x, y, s:.4, life:.35, fade:1, grow:.6});
  sfx(pick(['splat1','splat2']), rnd(.9,1.1), .8);
  if (r.combo>0) say(r.spices.scallion?'combo halved':'combo lost', it.x, y-90, 38, 1, '#bfe6ff');
  r.combo = r.spices.scallion ? Math.floor(r.combo/2) : 0; updateHeat();
  nana.pose = 3; nana.t = .8; shakeIt(4,.12);
}

// ---------- monsters ----------
function feedMon(m, amt, st, type, silent){
  const r = run; if (m.state==='sleep'||m.state==='gone'||m.state==='eat') return false;
  const pep = r.spices.pepper?1.5:1;
  if (st==='burnt' && !r.spices.ginger || (m.K.picky && st==='raw')) {
    m.angry = 2.6; m.state='angry'; m.st=0; m.hunger = Math.max(0, m.hunger - .5);
    if (!silent) { sfx(pick(['growl1','growl2']), rnd(.95,1.1), .8); say(m.K.picky&&st==='raw'?'Yuck, raw!':'Burnt!', mx(m), my(m)-mh(m)*1.1, 40, 1, '#ff8a7a'); }
    puff('fx_angry', mx(m), my(m)-mh(m)*1.05, .5*mScale(m.z)/.6);
    return false;
  }
  m.hunger += amt; m.hitT = .18;
  if (!silent) { m.state = 'chomp'; m.st = 0; sfx(pick(['chomp1','chomp2','chomp3']), rnd(.9,1.15)*(m.boss?.75:1), .8); }
  const x = mx(m), y = my(m)-mh(m)*.55;
  addParticle({img:'fx_splat', x, y, s:.45*mScale(m.z)/.6, life:.28, fade:1, grow:.8, rot:rnd(6)});
  if (st==='pf') { addParticle({img:'fx_star', x, y, s:.5, life:.4, fade:1, grow:1.2}); r.perfects++; SV.perfectBy[m.k]=(SV.perfectBy[m.k]||0)+1; }
  if (!silent) texts.push({s:'+'+(Math.round(amt*10)/10), x:x+rnd(-20,20), y:y-40, t:0, life:.8, size:42, col: st==='pf'?'#ffd25e':'#fff3d6'});
  // ingredient powers (cooked or perfect only)
  if (!silent && (st==='ck'||st==='pf')) {
    const p = st==='pf'?1.5:1;
    if (type==='dumpling') { const rad = .32*(SV.stalls.dumpling?1.5:1)*p; for (const o of r.mons) if (o!==m && Math.abs(o.z-m.z)<rad*.6 && Math.abs(o.u-m.u)<rad*2) feedMon(o, amt*.5*pep, 'ck', null, true); addParticle({img:'fx_splat', x, y, s:.9*p, life:.35, fade:1, grow:1}); }
    if (type==='chilli') { const o = nearest(m); m.burn = 1.6*p; if (o) { addParticle({img:'fx_swoosh', x, y, tx:mx(o), ty:my(o)-mh(o)*.5, s:.55, life:.35, fly:1, fade:0}); setTimeout(()=>feedMon(o, 1*pep*p, 'ck', null, true), 300); } }
    if (type==='noodle') m.tie = 1.8*p;
    if (type==='shrimp') { const o = nearest(m); if (o) setTimeout(()=>{ if (o.state!=='sleep'){ feedMon(o, amt*.7*pep, st, null, true); addParticle({img:'shrimp_ck', x:mx(o), y:my(o)-mh(o)*.5, s:.5, life:.3, fade:1}); } }, 220); }
    if (type==='mushroom') m.slow = 4*p;
    if (type==='bokchoy') addCombo(4);
    if (type==='tofu') m.z = Math.max(0, m.z - .1*p);
  }
  if (m.hunger >= m.max) fullMon(m);
  return true;
}
function nearest(m){ let b=null, bd=1e9; for (const o of run.mons) { if (o===m||o.state==='sleep'||o.state==='gone'||o.state==='eat') continue; const d=Math.abs(o.z-m.z)*2+Math.abs(o.u-m.u); if (d<bd){bd=d;b=o;} } return bd<1.6?b:null; }
function fullMon(m){
  const r = run; m.state = 'sleep'; m.st = 0; r.fed++; SV.stats.fed++;
  sfx(pick(['burp1','burp2']), (m.boss?.7:1)*rnd(.95,1.1), .9);
  const regs = Object.keys(SV.perfectBy).filter(k=>SV.perfectBy[k]>=20).length;
  const coinMul = (1+.25*(r.tier-1)) * (SV.stalls.sweet?1.25:1) * (1+.05*regs);
  const c = Math.max(1, Math.round(m.K.coins*coinMul*(m.boss?1:.7)));
  r.coins += c;
  const x = mx(m), y = my(m) - mh(m)*.5;
  const nc = Math.min(8, 2 + (c/4|0));
  for (let i=0;i<nc;i++) coinsFly.push({x, y, vx:rnd(-300,300), vy:rnd(-700,-400), t:-i*.04, v: i===nc-1 ? c-(nc-1)*Math.floor(c/nc) : Math.floor(c/nc)});
  if (m.boss) { hitstop = .25; shakeIt(20,.6); say('BOSS FED!', 540, DH*.4, 110, 2, '#ffd25e'); zoomPunch = 1; }
  nana.pose = 2; nana.t = .6;
}
const mx = m => mX(m.u, m.z), my = m => mY(m.z);
const mh = m => 306*mScale(m.z)*(m.boss?1.55:1);

// ---------- particles & text ----------
function addParticle(p){ p.t=0; p.vx=p.vx||0; p.vy=p.vy||0; p.rot=p.rot||0; particles.push(p); }
function fireFountain(heat, n){
  const wy = wokY() - 30, cnt = 2 + heat*2 + Math.min(4, n);
  for (let i=0;i<cnt;i++) addParticle({img: pick(heat>=2?['fx_flame1','fx_flame2','fx_flame3']:['fx_flame0','fx_flame1']), x: chef.x + rnd(-150,150), y: wy + rnd(-10,20),
    vx: rnd(-140,140), vy: -rnd(380, 560) - heat*60, s: rnd(.38,.55) + heat*.09, life: rnd(.22,.32) + heat*.03, fade:1, grow:-.4, rot: rnd(-.35,.35)});
  if (heat>=3) { zoomPunch = Math.max(zoomPunch, .5); shakeIt(4+heat, .12); }
  if (heat>=1) addParticle({img:'fx_sparks', x: chef.x, y: wy-120, vx:0, vy:-200, s:.55+.12*heat, life:.35, fade:1, grow:.8, rot:rnd(6)});
}
function puff(n, x, y, s){ addParticle({img:n, x:x+rnd(-8,8), y, vx:rnd(-30,30), vy:-rnd(80,140), s:s*rnd(.8,1.1), life:.7, fade:1, grow:.5, rot:rnd(-.3,.3)}); }
function say(s, x, y, size, life, col){ for (let k=0;k<6;k++){ if (texts.some(t=>t.big && t.t<t.life*.8 && Math.abs(t.y-y)<(t.size+size)*.5)) y -= size*1.05; else break; } texts.push({s, x, y, t:0, life:life||1.2, size, col:col||'#fff3d6', big:1}); }
function shakeIt(m, t){ shakeMag = Math.max(shakeMag, m); shake = Math.max(shake, t); }
function unlock(id){
  if (SV.recipes[id]) { SV.recipes[id]++; return; }
  SV.recipes[id] = 1; run.newRecipes.push(id); run.coins += 25;
  const R = RECIPES.find(r=>r.id===id);
  toasts.push({s:R.name, t:-.5*toasts.length});
}
function tutNext(){ run.tut++; if (run.tut===3) { run.spawns.forEach(s=>s.t = run.waveT + 1 + (s.t-9999)); } if (run.tut>=4) { SV.tut = 1; save(); } }

// ---------- update ----------
function update(dt){
  T += dt; stepClock += dt; if (stepClock > 1/12) { stepClock = 0; stepSeed = (stepSeed+1)%997; }
  if (shake>0) { shake -= dt; if (shake<=0) shakeMag = 0; }
  zoomPunch = Math.max(0, zoomPunch - dt*3);
  for (const p of particles) { p.t += dt; if (p.fly) { const k = clamp(p.t/p.life,0,1); p.x = lerp(p.x, p.tx, k*.4); p.y = lerp(p.y, p.ty, k*.4); } else { p.x += p.vx*dt; p.y += p.vy*dt; if (p.g) p.vy += p.g*dt; } }
  particles = particles.filter(p => p.t < p.life);
  for (const t of texts) { t.t += dt; t.y -= (t.big?18:70)*dt; }
  if (toasts.length) { const q = toasts[0]; q.t += dt; if (q.t>0 && !q.snd) { q.snd = 1; sfx('coin',1.3,.6); } if (q.t > 2.2) toasts.shift(); }
  texts = texts.filter(t => t.t < t.life);
  if (scene==='play' && !overlay) updatePlay(dt);
  // coins fly to HUD
  for (const c of coinsFly) {
    c.t += dt; if (c.t<0) continue;
    if (c.t < .35) { c.x += c.vx*dt; c.y += c.vy*dt; c.vy += 1800*dt; }
    else { const k = Math.min(1, (c.t-.35)*3.2); c.x = lerp(c.x, 980, k); c.y = lerp(c.y, 70, k); if (k>=1 && !c.done) { c.done = 1; hud.coins += c.v; sfx('coin', rnd(1,1.3), .35); } }
  }
  coinsFly = coinsFly.filter(c => !c.done);
}
function updatePlay(rdt){
  const r = run;
  if (hitstop > 0) { hitstop -= rdt; rdt *= .06; }
  const dt = rdt; r.t += dt;
  // chef movement
  if (keys.left) chef.tx -= 1500*dt; if (keys.right) chef.tx += 1500*dt;
  chef.tx = clamp(chef.tx, WOK_MIN, WOK_MAX);
  const nx = lerp(chef.x, chef.tx, 1 - Math.pow(.0005, dt));
  chef.vx = (nx - chef.x)/Math.max(dt,1e-4); if (r.tut===0) { r.tutMoved += Math.abs(nx-chef.x); if (r.tutMoved>350) tutNext(); }
  chef.x = nx;
  if (chef.poseT > 0) { chef.poseT -= dt; if (chef.poseT<=0) chef.pose = 0; }
  chef.squash = Math.max(0, chef.squash - dt*1.2);
  flameBurst = Math.max(0, flameBurst - dt);
  if (nana.t>0) { nana.t -= dt; if (nana.t<=0) nana.pose = 0; }
  // spawns
  r.waveT += dt;
  while (r.spawns.length && r.spawns[0].t <= r.waveT) spawnMon(r.spawns.shift());
  // nana supply
  const live = r.items.filter(i=>i.st==='wok'||i.st==='air').length;
  const cap = 7;
  r.nanaT -= dt;
  if (r.nanaT <= 0 && !r.over) {
    if (live < cap && (r.waveState==='fight')) {
      nanaThrow();
      if (r.spices.fan && Math.random()<.35) setTimeout(()=>{ if(run===r && !overlay) nanaThrow(); }, 180);
    }
    const base = r.tut<2 ? 1.3 : 1.0 - Math.min(.3, r.wave*.05);
    r.nanaT = base * (r.spices.fan?.75:1) * rnd(.85,1.15);
  }
  // items
  const wy = wokY(), ch = catchHalf();
  const wokItems = inWok();
  for (const it of r.items) {
    it.age += dt;
    if (it.st==='air') {
      if (it.tossT!=null) it.tossT += dt;
      it.vy += 2600*dt; it.x += it.vx*dt; it.y += it.vy*dt; it.rot += it.vr*dt;
      if (it.from==='toss' && it.age%0.1 < dt && cookState(it)==='pf') addParticle({img:'fx_flame0', x:it.x+rnd(-10,10), y:it.y+20, vy:60, s:.22, life:.3, fade:1, rot:rnd(-.3,.3)});
      if (it.x < 40) { it.x = 40; it.vx = Math.abs(it.vx)*.5; } if (it.x > DW-40) { it.x = DW-40; it.vx = -Math.abs(it.vx)*.5; }
      if (it.vy > 0 && it.y >= wy-22 && it.y <= wy+40 && Math.abs(it.x - chef.x) < ch) {
        // caught!
        it.st = 'wok'; it.vx = it.vy = 0; it.slot = Math.random(); it.landT = .18; it.vr = 0;
        addCombo(1); chef.squash = Math.max(chef.squash, .08);
        const rate = Math.min(1.7, .9 + r.combo*.012);
        sfx(pick(['sizzle1','sizzle2']), rate, .35);
        puff('fx_steam', it.x, wy-30, .25);
        if (r.combo>1) { r.comboPop = .25; }
        if (r.tut===1) { r.tutCatch++; if (r.tutCatch>=2) tutNext(); }
      } else if (it.y > wy+70) dropItem(it);
    } else if (it.st==='wok') {
      it.c += .15*cookMul()*dt;
      it.landT = Math.max(0, (it.landT||0) - dt);
      const prev = it.state; it.state = cookState(it);
      if (prev && prev!==it.state) {
        if (it.state==='pf') { addParticle({img:'fx_star', x:it.x, y:it.y-20, s:.35, life:.4, fade:1, grow:1}); sfx('coin', 1.6, .25); }
        if (it.state==='burnt') { puff('fx_smoke', it.x, it.y-30, .35); }
      }
      it.cookFx -= dt; if (it.cookFx<=0) { it.cookFx = rnd(.35,.7); if (it.state==='burnt') puff('fx_smoke', it.x, it.y-20, .22); else puff('fx_steam', it.x, it.y-20, .16); }
    } else if (it.st==='serve') {
      if (it.delay>0) { it.delay -= dt; it.x = chef.x; continue; }
      it.t += dt; const k = clamp(it.t/it.dur, 0, 1);
      const m = it.target; const tx = mx(m), ty = my(m) - mh(m)*.6;
      it.x = lerp(it.sx, tx, k); it.y = lerp(it.sy, ty, k) - Math.sin(k*Math.PI)*260; it.rot += 14*dt;
      it.scale = lerp(1, Math.max(.35, mScale(m.z)*1.1), k);
      if (Math.random()<.5) addParticle({img: it.cs==='pf'?'fx_sparks':'fx_steam', x:it.x, y:it.y, s:.18, life:.3, fade:1, rot:rnd(6)});
      if (k>=1) {
        it.st = 'gone'; m.pending = Math.max(0, m.pending - it.feed);
        if (m.state==='sleep'||m.state==='gone') { // retarget fizzles into a puddle
          addParticle({img:'fx_splat', x:it.x, y:it.y, s:.4, life:.3, fade:1});
        } else feedMon(m, it.feed, it.cs, it.type);
        if (m.state==='sleep' && m.boss) {}
        hitstop = Math.max(hitstop, it.cs==='pf'?.06:.035);
      }
    }
  }
  // arrange wok items in a pile
  const wi = inWok(); wi.sort((a,b)=>a.slot-b.slot);
  wi.forEach((it,i) => { const row = i<4?0:1, col = row?i-4:i, cols = row? Math.max(1,wi.length-4):Math.min(4,wi.length);
    const tx = chef.x + (col-(cols-1)/2)*80, ty = wy - 40 - row*60 - (it.landT>0?it.landT*60:0);
    it.x = lerp(it.x, tx, .5); it.y = lerp(it.y, ty, .5); });
  r.items = r.items.filter(i => i.st!=='gone');
  // monsters
  const rush = r.bossRoar>0; if (rush) r.bossRoar -= dt;
  for (const m of r.mons) {
    m.st += dt; m.anim += dt; m.hitT = Math.max(0, m.hitT-dt);
    if (m.state==='walk'||m.state==='angry'||m.state==='chomp') {
      if (m.burn>0) { m.burn -= dt; if (Math.random()<dt*8) puff('fx_flame0', mx(m)+rnd(-20,20), my(m)-mh(m)*.7, .22*mScale(m.z)/.6); m.hunger += .55*dt*(r.spices.pepper?1.5:1); if (m.hunger>=m.max) { fullMon(m); continue; } }
      if (m.state==='chomp' && m.st>.32) { m.state = m.angry>0?'angry':'walk'; m.st=0; }
      if (m.angry>0) { m.angry -= dt; if (m.angry<=0 && m.state==='angry') m.state='walk'; }
      let sp = m.speed * (m.angry>0?1.7:1) * (m.slow>0?.4:1) * (rush&&!m.boss?1.5:1);
      if (m.tie>0) { m.tie -= dt; sp = 0; }
      if (m.slow>0) m.slow -= dt;
      if (m.state==='chomp') sp *= .3;
      if (r.over) sp = 0;
      m.z += sp*dt;
      if (m.boss) { r.bossRoarT -= dt; if (r.bossRoarT<=0) { r.bossRoarT = 8; r.bossRoar = 3; m.state='angry'; m.angry = 1.2; m.st = 0; sfx('roar',1.1,.8); shakeIt(10,.4); say('ROAR! Everyone hurries!', 540, DH*.5, 44, 1.6, '#ff9c7a'); } }
      if (m.z >= 1) { m.z = 1; m.state = 'eat'; m.st = 0; stallHit(m); }
    } else if (m.state==='eat') { if (m.st>.9) { m.state='sleep'; m.st=0; m.ate=1; } }
    else if (m.state==='sleep') { if (Math.random()<dt*1.2) addParticle({img:'fx_zzz', x:mx(m)+20, y:my(m)-mh(m)*.6, vx:rnd(10,30), vy:-60, s:.25*mScale(m.z)/.6+.1, life:1.2, fade:1}); if (!m.ate) { const side = m.su || (m.su = m.u>=0?1:-1); m.u = lerp(m.u, side*(.92+.06*((m.id*7)%1)), 1-Math.pow(.2,dt)); }
      const many = r.mons.filter(o=>o.state==='sleep'&&!o.ate).length > 9;
      if ((m.ate && m.st>2.2) || r.waveState==='clear' && r.clearT>.9 || (many && m.st>4)) { m.fade -= dt*1.5; if (m.fade<=0) m.state='gone'; } }
  }
  // keep monsters from overlapping
  const act = r.mons.filter(m=>m.state!=='gone'&&m.state!=='sleep');
  for (let i=0;i<act.length;i++) for (let j=i+1;j<act.length;j++) { const a=act[i], b=act[j];
    if (Math.abs(a.z-b.z)<.09 && Math.abs(a.u-b.u)<.38) { const push = (.38-Math.abs(a.u-b.u))*dt*2; if (a.boss) b.u += (b.u>=a.u?1:-1)*push*2; else if (b.boss) a.u += (a.u>=b.u?1:-1)*push*2; else { const s = a.u<b.u?-1:1; a.u += s*push; b.u -= s*push; } a.u=clamp(a.u,-.85,.85); b.u=clamp(b.u,-.85,.85); } }
  r.mons = r.mons.filter(m=>m.state!=='gone');
  // wave flow
  const alive = r.mons.some(m=>m.state!=='sleep');
  if (r.waveState==='fight' && !r.spawns.length && !alive && !r.over) { r.waveState = 'clear'; r.clearT = 0; if (r.wave<5) { say('WAVE CLEAR!', 540, DH*.38, 96, 1.6, '#ffe07a'); nana.pose=2; nana.t=1; } }
  if (r.waveState==='clear') {
    r.clearT += dt;
    if (r.clearT > 1.6) {
      if (r.wave >= 5) endNight(true);
      else openDraft();
    }
  }
}
function stallHit(m){
  const r = run; if (r.over) return; r.bowls--; sfx('bowl',1,.9); sfx(pick(['chomp1','chomp2']), .8, .9); shakeIt(14,.35);
  chef.pose = 5; chef.poseT = .7; nana.pose = 3; nana.t = 1;
  say(m.boss?'THE BOSS ATE YOUR STALL!':'A bowl got eaten!', 540, DH*.55, 50, 1.3, '#ff8a7a');
  m.pending = 0;
  if (m.boss) r.bowls = 0;
  if (r.bowls <= 0 && !r.over) { r.over = true; hitstop = .3; setTimeout(()=>endNight(false), 1300); }
}

// ---------- draft ----------
function openDraft(){
  const r = run; const opts = [];
  const pool = [];
  for (const k of Object.keys(ING)) pool.push({kind:'ing', k, w: r.pantry[k]? 1 : 2.2});
  for (const k of Object.keys(SPICES)) { const s = SPICES[k]; if (r.spices[k] && !s.repeat) continue; if (k==='sugar' && r.bowls>=r.maxBowls) continue; pool.push({kind:'sp', k, w: s.rare? .45 : 1}); }
  while (opts.length<3 && pool.length) { let tot=0; pool.forEach(p=>tot+=p.w); let x = (r.rng||Math.random)()*tot; let i=0; for (;i<pool.length;i++){ x-=pool[i].w; if (x<=0) break; } i=Math.min(i,pool.length-1); opts.push(pool.splice(i,1)[0]); }
  overlay = {type:'draft', opts, t:0, rerolls: SV.stalls.noodle?1:0};
  // clear food still flying, keep wok
  r.items = r.items.filter(i=>i.st==='wok').slice(0,4);
}
function takeCard(o){
  const r = run;
  if (o.kind==='ing') { r.pantry[o.k] = (r.pantry[o.k]||0) + (r.pantry[o.k]?1:2); }
  else { const s = SPICES[o.k]; if (o.k==='sugar') r.bowls = Math.min(r.maxBowls, r.bowls+1); else r.spices[o.k] = 1; }
  sfx('coin', 1.1, .6); overlay = null; startWave(r.wave+1);
}

// ---------- end ----------
function endNight(win){
  const r = run; if (scene!=='play') return;
  let bonus = 0;
  if (win) { bonus = Math.round((60 + 30*r.tier) * (1+.25*r.mi)); const key = r.m.id; if (!r.daily && SV.markets[key] < r.tier) SV.markets[key] = r.tier; }
  const total = r.coins + bonus;
  SV.coins += total; SV.stats.nights++; SV.stats.bestCombo = Math.max(SV.stats.bestCombo, r.bestCombo);
  let dailyMsg = '';
  if (r.daily) { const d = SV.daily; if (d.date!==today()) { d.date = today(); d.best = 0; d.claimed = 0; } if (total > (d.best||0)) d.best = total; if (win && !d.claimed) { d.claimed = 1; SV.coins += 150; dailyMsg = 'Daily Menu reward +150'; } }
  save();
  overlay = {type:'result', win, total, bonus, t:0, stars: win ? (r.bowls>=r.maxBowls?3:r.bowls>=2?2:1) : 0, dailyMsg};
  sfx(win?'burp1':'bowl', win?1.2:.8, .8);
}

// ---------- input ----------
const keys = {};
let gesture = null;
function toDesign(e){ const r = cv.getBoundingClientRect(); return [((e.clientX-r.left)*DPR - OX)/S, ((e.clientY-r.top)*DPR)/S]; }
cv.addEventListener('pointerdown', e => {
  initAudio(); e.preventDefault();
  const [x,y] = toDesign(e);
  const b = hitButton(x,y);
  if (b) { press = {id:b.id, b}; return; }
  if (scene==='title' && !overlay) { goMeta(); return; }
  if (scene==='play' && !overlay) gesture = {x0:x, y0:y, lx:x, t0:performance.now(), moved:0, served:false, id:e.pointerId};
});
cv.addEventListener('pointermove', e => {
  if (!gesture || e.pointerId!==gesture.id) return;
  const [x,y] = toDesign(e); const g = gesture;
  const dx = x - g.lx; g.lx = x; g.moved += Math.abs(dx); chef.tx += dx*1.35;
  const up = g.y0 - y, dt = performance.now()-g.t0;
  if (!g.served && up > 75 && dt < 380 && up > Math.abs(x-g.x0)*1.1) { g.served = true; serve(); }
  if (up > 0) g.moved += 0;
});
const endPointer = e => {
  const [x,y] = toDesign(e);
  if (press) { const b = hitButton(x,y); if (b && b.id===press.id) { sfx('toss3', 1.4, .4); b.fn(); } press = null; return; }
  if (!gesture || e.pointerId!==gesture.id) return;
  const g = gesture, dt = performance.now()-g.t0; gesture = null;
  if (!g.served && g.moved < 34 && Math.abs(y-g.y0) < 60 && dt < 450) toss();
};
cv.addEventListener('pointerup', endPointer);
cv.addEventListener('pointercancel', () => { gesture = null; press = null; });
addEventListener('keydown', e => {
  initAudio();
  if (e.key==='ArrowLeft'||e.key==='a') keys.left = 1;
  if (e.key==='ArrowRight'||e.key==='d') keys.right = 1;
  if (e.key===' ' && !e.repeat) { e.preventDefault(); if (scene==='title') goMeta(); else toss(); }
  if ((e.key==='ArrowUp'||e.key==='w') && !e.repeat) serve();
  if (e.key==='Escape' && scene==='play' && !overlay) overlay = {type:'pause'};
});
addEventListener('keyup', e => { if (e.key==='ArrowLeft'||e.key==='a') keys.left = 0; if (e.key==='ArrowRight'||e.key==='d') keys.right = 0; });
document.addEventListener('visibilitychange', () => { if (document.hidden && scene==='play' && !overlay) overlay = {type:'pause'}; });

// ---------- scenes ----------
function goMeta(){ scene = 'meta'; overlay = null; run = null; hud.coins = SV.coins; playMusic('music_menu'); if (!SV.tut) newRun(0,1); }
function frame(now){
  const rdt = Math.min(.05, (now - last)/1000 || .016); last = now;
  update(rdt);
  buttons = [];
  ctx.setTransform(1,0,0,1,0,0); ctx.fillStyle = '#120f1f'; ctx.fillRect(0,0,cv.width,cv.height);
  ctx.setTransform(S,0,0,S,OX,0);
  if (scene==='title') drawTitle();
  else if (scene==='meta') drawMeta();
  else if (scene==='play') drawPlay();
  if (OX>0) { ctx.setTransform(1,0,0,1,0,0); ctx.fillStyle='rgba(10,6,20,.7)'; ctx.fillRect(0,0,OX,cv.height); ctx.fillRect(cv.width-OX,0,OX,cv.height); }
  requestAnimationFrame(frame);
}
const jit = (seed, a) => { const v = Math.sin(seed*12.9898 + stepSeed*78.233)*43758.5453; return (v - Math.floor(v) - .5)*2*a; };

function drawTitle(){
  drawBg(SV.style && SV.style!=='clay' && IMG_CLAY.bg_lantern!==IMG.bg_lantern ? 'bg_lantern' : 'bg_title');
  vignette();
  const bob = Math.sin(T*2)*8;
  img('logo', 540, 300 + bob + jit(1,1.5), 880, null, {rot: jit(2,.008)});
  const g = ctx.createLinearGradient(0, DH-520, 0, DH); g.addColorStop(0,'rgba(12,6,24,0)'); g.addColorStop(1,'rgba(12,6,24,.85)'); ctx.fillStyle = g; ctx.fillRect(-OX/S, DH-520, DW+2*OX/S, 520);
  const a = .7 + .3*Math.sin(T*4);
  clayText('TAP TO COOK', 540, DH - 250, 96, {a, sc: 1 + .03*Math.sin(T*4)});
  clayText('Toss · Cook · Feed the hungry monsters', 540, DH - 150, 38, {fill:'#ffe9c4'});
  hud.coins = SV.coins;
  if (!overlay) { const st = STYLES.find(x=>x.id===(SV.style||'clay')); bigButton('tstyle', 'ART: '+st.name.toUpperCase(), 540, DH - 560, 620, () => { overlay = {type:'styles'}; }, true); }
  if (overlay) drawOverlay();
}

// ----- play scene -----
function drawPlay(){
  const r = run;
  ctx.save();
  if (shakeMag>0) ctx.translate(rnd(-shakeMag,shakeMag), rnd(-shakeMag,shakeMag));
  if (zoomPunch>0) { const z = 1 + .035*zoomPunch; ctx.translate(540, DH*.6); ctx.scale(z,z); ctx.translate(-540, -DH*.6); }
  drawBg(r.m.bg);
  // ground decals
  for (const p of particles) if (p.ground) drawParticle(p);
  // monsters far to near
  drawQueue();
  const ms = r.mons.slice().sort((a,b)=>a.z-b.z);
  for (const m of ms) drawMon(m);
  // serve projectiles going away (drawn above monsters)
  for (const it of r.items) if (it.st==='serve') drawItem(it, it.scale||1);
  // stall: nana, flame, chef, counter
  drawNana();
  { const gl = ctx.createRadialGradient(chef.x, wokY()-40, 20, chef.x, wokY()-40, 520 + r.heat*40);
    const al = .16 + .05*r.heat + flameBurst*.25;
    gl.addColorStop(0, 'rgba(255,150,60,'+al+')'); gl.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = gl; ctx.fillRect(chef.x-600, wokY()-640, 1200, 1100); ctx.restore(); }
  drawFlame();
  drawChef();
  drawRimFlames();
  img('counter', 540, DH, 1404, STYLE_UI ? null : 368, {ay:1});
  // serve button on the counter
  const sb = {x:828, y:DH-100, w:440, h:150};
  const pressed = press && press.id==='serve', k = pressed ? .94 : 1;
  ctx.save(); ctx.translate(sb.x, sb.y); ctx.scale(k, k);
  ctx.save(); ctx.shadowColor = 'rgba(40,10,0,.5)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 8; pill3('u_btn_red', 0, 0, sb.w, sb.h); ctx.restore();
  img('u_chilli_btn', -sb.w/2 + 78, -6, 104, null, {rot:-.2});
  clayText('SERVE', 40, 4, 62, {fill:'#fff6e4', fill2:'#ffe1b0', stroke:'#a3271a'});
  ctx.restore();
  button('serve', sb.x, sb.y, sb.w + 30, sb.h + 40, serve);
  // items in wok / air
  for (const it of r.items) if (it.st==='wok' || it.st==='air') drawItem(it, 1);
  for (const p of particles) if (!p.ground) drawParticle(p);
  ctx.restore();
  vignette();
  // combo text near wok
  if (r.combo >= 2) {
    r.comboPop = Math.max(0, (r.comboPop||0) - 1/60);
    const word = ['SIZZLE','SIZZLE!','WOK HEI!','INFERNO!','DRAGON FIRE!'][r.heat];
    const sc = 1 + (r.comboPop||0)*1.2, cy = Math.max(300, DH*.2);
    if (r.heat>=1) img('fx_sparks', 540, cy+40, 400 + 40*r.heat + (r.comboPop||0)*500, null, {a:.35 + (r.comboPop||0)*1.6, rot:Math.sin(T)*.05});
    clayText('x'+r.combo, 540, cy, 120 + r.heat*8, {sc, rot:-.06});
    clayText(word, 540, cy+105, 84 + r.heat*4, {sc:1+(r.comboPop||0)*.5, rot:-.06});
  }
  for (const t of texts) {
    const k = t.t/t.life, pop = t.t<.12 ? .6 + t.t/.12*.6 : t.t<.22 ? 1.2 - (t.t-.12)/.1*.2 : 1;
    clayText(t.s, t.x, t.y, t.size, {a: k>.75 ? (1-k)/.25 : 1, sc:pop, fill:t.col});
  }
  drawHUD();
  drawToast();
  drawTut();
  if (overlay) drawOverlay();
}
function drawParticle(p){
  const k = p.t/p.life; const s = (p.s||1)*(1 + (p.grow||0)*k);
  img(p.img, p.x, p.y, null, null, {s, rot:p.rot, a: p.fade ? (1-k) : 1});
}
function drawQueue(){
  const r = run; if (r.waveState!=='fight') return;
  const q = r.spawns.filter(s=>s.t - r.waveT < 7).slice(0, 7);
  for (let i=q.length-1;i>=0;i--) { const s = q[i];
    const K = KINDS[s.k]; const pose = Math.floor((T+s.q)*3)%2, key = s.k + pose, im = IMG[key]; if (!im) continue;
    const a = clamp((7 - (s.t - r.waveT))/1.5, 0, 1) * .92;
    const y = bgY(770 - i*7), sc = (.36 - i*.012)*BGS()*(K.boss?1.5:1)*.85;
    const u = (s.q*2-1)*.9, x = bgX(540 + u*(110 + i*-4));
    const w = im.width*sc, h = im.height*sc, bob = -Math.abs(Math.sin((T+s.q)*6))*5;
    img(key, x + jit(s.q*50,1.5), y + bob, w, h, {ax:.5, ay:1, a, rot: jit(s.q*9,.03)});
  }
}
function drawMon(m){
  const z = m.z, sc = mScale(z)*(m.boss?1.55:1)*.85;
  // stop-motion: position snapped to 12fps steps via jitter seed
  let pose = 0;
  if (m.state==='walk') pose = (Math.floor(m.anim*4) % 2);
  else if (m.state==='chomp'||m.state==='eat') pose = 2;
  else if (m.state==='angry') pose = 3;
  else if (m.state==='sleep') pose = 4;
  if (m.tie>0 && m.state==='walk') pose = 0;
  const key = m.k + pose; const im = IMG[key]; if (!im) return;
  const x = mx(m) + jit(m.id*100, 2), y = my(m);
  const bob = m.state==='walk' ? -Math.abs(Math.sin(m.anim*Math.PI*4))*10*sc : 0;
  const hs = m.hitT>0 ? 1 + m.hitT*1.2 : 1;
  const w = im.width*sc, h = im.height*sc;
  // shadow
  ctx.save(); ctx.globalAlpha = .35*m.fade; ctx.fillStyle = '#100816'; ctx.beginPath(); ctx.ellipse(x, y, w*.36, w*.09, 0, 0, Math.PI*2); ctx.fill(); ctx.restore();
  img(key, x, y + bob, w, h, {ax:.5, ay:1, a:m.fade, rot: jit(m.id*50,.025), sx: hs, sy: 2-hs});
  // noodle tie
  if (m.tie>0) img('noodle_ck', x, y - h*.35, w*.7, null, {a:.95, rot:jit(m.id,.05)});
  if (m.slow>0 && m.state!=='sleep') img('fx_zzz', x + w*.35, y - h*.9, w*.3, null, {a:.8});
  if (m.angry>0 && m.state!=='sleep') img('fx_angry', x + w*.32, y - h*.95, w*.32, null, {a:.9, rot:jit(m.id*3,.1)});
  // hunger bar
  if (m.state!=='sleep' && m.state!=='gone' && (m.hunger>0 || m.pending>0 || m.z>.3 || m.boss)) {
    const bw = Math.max(70, 150*sc*(m.boss?.9:1)), bh = Math.max(12, 20*sc), bx = x - bw/2, by = y - h - bh - 10*sc;
    ctx.save();
    ctx.fillStyle = '#3b1f12'; roundRect(bx-4, by-4, bw+8, bh+8, (bh+8)/2); ctx.fill();
    ctx.fillStyle = '#f6e2bd'; roundRect(bx, by, bw, bh, bh/2); ctx.fill();
    const f = clamp(m.hunger/m.max,0,1), pf = clamp((m.hunger+m.pending)/m.max,0,1);
    if (pf>f) { ctx.fillStyle = 'rgba(255,190,90,.55)'; roundRect(bx, by, bw*pf, bh, bh/2); ctx.fill(); }
    if (f>0) { const g = ctx.createLinearGradient(0,by,0,by+bh); g.addColorStop(0,'#ffcf5a'); g.addColorStop(1,'#e2552b'); ctx.fillStyle = g; roundRect(bx, by, Math.max(bh, bw*f), bh, bh/2); ctx.fill(); }
    ctx.restore();
    if (m.boss) clayText(m.K.name, x, by - 34, 34);
  }
}
function roundRect(x,y,w,h,r){ ctx.beginPath(); ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r); ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath(); }
const NANA_X = () => 112, NANA_Y = () => bgY(1395);
function drawNana(){
  const n = 'nana'+nana.pose;
  ctx.save(); ctx.globalAlpha=.35; ctx.fillStyle='#100816'; ctx.beginPath(); ctx.ellipse(NANA_X(), NANA_Y()-6, 105, 22, 0, 0, 7); ctx.fill(); ctx.restore();
  img(n, NANA_X() + jit(7,1.5), NANA_Y(), null, null, {s:.9*BGS(), ax:.5, ay:1, rot:jit(8,.012)});
}
function drawFlame(){
  const r = run; const h = r.heat + (flameBurst>0?1.5:0);
  const fi = h>=4 ? 'fx_flame3' : h>=2.5 ? 'fx_flame2' : h>=1 ? 'fx_flame1' : 'fx_flame0';
  const scl = (0.8 + Math.min(5,h)*.16) * (1 + flameBurst*.6);
  const by = counterTop() + 112;
  img(fi, chef.x + jit(3,3), by, null, null, {s: scl, ax:.5, ay:1, sx: 1 + jit(4,.06), rot: jit(5,.05)});
  if (h>=2) img('fx_flame1', chef.x - 60 + jit(9,3), by, null, null, {s: scl*.55, ax:.5, ay:1, rot:-.25+jit(6,.05)});
  if (h>=2) img('fx_flame1', chef.x + 60 + jit(10,3), by, null, null, {s: scl*.55, ax:.5, ay:1, rot:.25+jit(11,.05), flip:1});
}
function drawRimFlames(){
  const r = run, h = r.heat + flameBurst*3; if (h < .6) return;
  const wy = wokY() + 10, k = Math.min(1, h/4);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const fr = ['fx_flame1','fx_flame2','fx_flame3'];
  for (let i=0;i<3;i++) {
    const side = i-1, f = fr[(stepSeed+i)%3];
    img(f, chef.x + side*150 + jit(30+i,6), wy + Math.abs(side)*-6, null, null, {s:(.42 + .5*k)*(side?0.85:1.15)*(1+flameBurst*.8), ax:.5, ay:1, rot: side*.35 + jit(40+i,.08), a:.55+.35*k});
  }
  ctx.restore();
}
function drawChef(){
  const p = chef.pose, d = CHEF[p], im = IMG['chef'+p]; if (!im) return;
  const W0 = IMG.chef0.width;
  const bodyX = chef.x - (CHEF[0][1]-CHEF[0][0])*W0*CK;
  const left = bodyX - d[0]*im.width*CK;
  const sq = chef.squash;
  ctx.save(); ctx.translate(left + im.width*CK/2 + jit(20,1.2), feetY()); ctx.scale(CK,CK);
  ctx.scale(1 + sq*.35, 1 - sq*.35); ctx.rotate(jit(21,.01) + clamp(chef.vx/9000,-.06,.06));
  ctx.drawImage(im, -im.width/2, -im.height, im.width, im.height);
  ctx.restore();
}
function drawItem(it, scale){
  const st = it.st==='serve' ? it.cs : cookState(it);
  const n = st==='burnt' ? 'fx_burnt' : it.type + (st==='raw'?'_raw':'_ck');
  const base = (st==='burnt' ? 92 : 108) * (it.st==='wok'||it.st==='air' ? 1.5 : 1);
  const im = IMG[n]; if (!im) return;
  const s = base*scale/Math.max(im.width, im.height);
  const land = it.landT>0 ? it.landT/.18 : 0;
  if (st==='pf') {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    img('fx_star', it.x, it.y, 95*scale, null, {rot: T*3, a:.55 + .25*Math.sin(T*10)});
    ctx.restore();
  }
  img(n, it.x, it.y, im.width*s, im.height*s, {rot: it.st==='wok' ? jit(it.slot*99,.15) : it.rot, sx: 1+land*.35, sy: 1-land*.3});
}
function drawHUD(){
  const r = run;
  const bs = r.maxBowls>4 ? 54 : 62;
  for (let i=0;i<r.maxBowls;i++) img(i<r.bowls?'u_bowl':'u_bowl_broken', 44 + i*bs, 64, i<r.bowls?bs:bs*1.15, null);
  img('u_sign', 540, -20, 420, null, {ax:.5, ay:0});
  clayText((r.daily?'DAILY · ':'')+r.m.name.toUpperCase()+(r.tier>1?' ★'+r.tier:''), 540, 112, 30, {flat:1, fill:'#ffe7c2'});
  clayText('WAVE '+(r.wave+1)+' / 6', 540, 158, 50, {flat:1, fill:'#fff6e6'});
  img('fx_coin', 915, 70, 64, null);
  clayText(String(SV.coins + r.coins - (r.coins - hudRunCoins())), 990, 72, 50, {align:'left'});
  iconButton('pause', 'u_pause', 1010, 170, .48, ()=>{ overlay = {type:'pause'}; });
  // heat chillies
  for (let i=0;i<4;i++) img('u_chilli_btn', 40 + i*46, 138, 44, null, {a: i<r.heat?1:.28, rot:-.3});
  // spices row: each icon fitted in a 50px box, wraps under the heat row
  let sx = 38, sy = 205; for (const k of Object.keys(r.spices)) { const im = IMG[SPICES[k].icon]; if (im) { const f = 50/Math.max(im.width, im.height); img(SPICES[k].icon, sx, sy, im.width*f, im.height*f); } sx += 56; if (sx > 300) { sx = 38; sy += 58; } }
}
function drawToast(){
  const q = toasts[0]; if (!q || q.t<0) return;
  const k = q.t<.25 ? ease(q.t/.25) : q.t>1.9 ? 1-(q.t-1.9)/.3 : 1;
  const y = 330 + (1-k)*-120;
  ctx.save(); ctx.globalAlpha = clamp(k,0,1);
  img('u_panel', 540, y, 780, 150);
  img('u_book', 240, y, 96, null, {rot:-.1});
  clayText('NEW RECIPE!', 580, y-28, 34, {fill:'#ffe08a', fill2:'#ffb347'});
  clayText(q.s+'  +25', 580, y+22, 44, {});
  ctx.restore();
}
function hudRunCoins(){ let flying = 0; for (const c of coinsFly) flying += c.v; return run.coins - flying; }
function drawTut(){
  const r = run; if (r.tut>=4 || overlay) return;
  const msgs = ['Drag left and right to move the wok', 'Catch the food Nana throws!', 'TAP to toss: the flame cooks it', 'Golden glow = PERFECT. Swipe UP to serve!'];
  const y = DH*.43;
  img('u_panel', 540, y, 900, 210, {a:.92});
  wrap(msgs[r.tut], 760, 50).forEach((l,i,a) => clayText(l, 540, y + (i-(a.length-1)/2)*58, 50, {}));
  if (r.tut===0) { const k = Math.sin(T*3); clayText('◀   ▶', 540 + k*40, y+150, 60, {}); }
  if (r.tut===3) clayText('▲', 540, y + 140 - (T*120%60), 70, {});
}

// ----- overlays -----
function drawOverlay(){
  buttons = [];
  const o = overlay; o.t = (o.t||0) + 1/60;
  ctx.fillStyle = 'rgba(12,6,24,.62)'; ctx.fillRect(-OX/S,0,DW+2*OX/S,DH);
  if (o.type==='draft') drawDraft(o);
  else if (o.type==='result') drawResult(o);
  else if (o.type==='pause') drawPause(o);
  else if (o.type==='market') drawMarketSelect(o);
  else if (o.type==='recipes') drawRecipes(o);
  else if (o.type==='woks') drawWoks(o);
  else if (o.type==='stall') drawStallInfo(o);
  else if (o.type==='daily') drawDaily(o);
  else if (o.type==='styles') drawStyles(o);
}
function drawDraft(o){
  const r = run;
  clayText('PICK ONE', 540, DH*.2, 96, {});
  clayText('Wave '+(r.wave+1)+' cleared!  Bowls '+r.bowls+'/'+r.maxBowls, 540, DH*.2+90, 40, {fill:'#ffe9c4'});
  const y = DH*.48;
  o.opts.forEach((op, i) => {
    const x = 190 + i*350, k = clamp(o.t*4 - i*.3, 0, 1), yy = y + (1-ease(k))*300;
    const rare = op.kind==='sp' && SPICES[op.k].rare;
    const pressed = press && press.id==='card'+i;
    ctx.save(); ctx.translate(x, yy); ctx.rotate((i-1)*.04); if (pressed) ctx.scale(.95,.95); ctx.globalAlpha = k;
    img(rare?'u_card_gold':'u_card', 0, 0, 320, 430);
    const icon = op.kind==='ing' ? op.k+'_ck' : SPICES[op.k].icon;
    img(icon, 0, -95, null, 150, {rot: Math.sin(T*2+i)*.06});
    const title = op.kind==='ing' ? (r.pantry[op.k]?'More '+ING[op.k].name:'+ '+ING[op.k].name) : SPICES[op.k].name;
    clayText(title, 0, 20, 40, {});
    const desc = op.kind==='ing' ? ING[op.k].fx : SPICES[op.k].d;
    wrap(desc, 250, 30).forEach((l,j) => clayText(l, 0, 78 + j*36, 30, {flat:1, fill:INK()}));
    clayText(op.kind==='ing'?'INGREDIENT':rare?'RARE SPICE':'SPICE', 0, 182, 24, {flat:1, fill: rare?INK(2):INK(1)});
    ctx.restore();
    button('card'+i, x, yy, 300, 420, () => takeCard(op));
  });
  if (o.rerolls>0) bigButton('reroll', 'REROLL', 540, DH*.78, 330, () => { const n = o.rerolls-1; openDraft(); overlay.rerolls = n; }, true);
  // pantry preview
  let px = 540 - Object.keys(r.pantry).length*40;
  clayText('Nana\'s crate:', 540, DH*.86, 32, {fill:'#ffe9c4'});
  for (const k of Object.keys(r.pantry)) { img(k+'_raw', px+40, DH*.86+60, 62, null); clayText('x'+r.pantry[k], px+70, DH*.86+86, 26); px += 80; }
}
function drawResult(o){
  const r = run, win = o.win;
  const y0 = DH*.22;
  clayText(win?'NIGHT SURVIVED!':'STALL OVERRUN!', 540, y0, win?88:84, {fill: win?'#fff3d6':'#ffd0c4'});
  for (let i=0;i<3;i++) img('u_star', 380+i*140, y0+130, 120, null, {a: i<o.stars?1:.22, rot:(i-1)*.15, s:1});
  img('u_panel', 540, DH*.5, 900, 520);
  const lines = [['Monsters fed', r.fed], ['Best combo', 'x'+r.bestCombo], ['Feasts', r.feasts], ['Perfect hits', r.perfects], ['Coins earned', r.coins + (o.bonus?' + '+o.bonus+' bonus':'')]];
  lines.forEach((l,i) => { clayText(l[0], 170, DH*.5-190+i*76, 40, {align:'left'}); clayText(String(l[1]), 910, DH*.5-190+i*76, 40, {align:'right', fill:'#ffe08a'}); });
  if (r.newRecipes.length) clayText('New recipes: '+r.newRecipes.map(id=>RECIPES.find(x=>x.id===id).name).join(', '), 540, DH*.69, 30, {fill:'#ffe9a8'});
  if (o.dailyMsg) clayText(o.dailyMsg, 540, DH*.72, 34, {fill:'#ffe08a'});
  bigButton('again', win && r.tier<5 && !r.daily ? 'NEXT ★'+(r.tier+1) : 'AGAIN', 540, DH*.8, 420, () => { const nt = win && r.tier<5 && !r.daily ? r.tier+1 : r.tier; if (r.daily) startDaily(); else newRun(r.mi, nt); });
  bigButton('market', 'NIGHT MARKET', 540, DH*.9, 420, () => goMeta(), true);
}
function drawPause(){
  clayText('PAUSED', 540, DH*.3, 110, {});
  bigButton('resume', 'RESUME', 540, DH*.47, 420, () => { overlay = null; });
  bigButton('sound', SV.sound?'SOUND: ON':'SOUND: OFF', 540, DH*.58, 420, () => { SV.sound = SV.sound?0:1; if (master) master.gain.value = SV.sound; save(); }, true);
  bigButton('pstyle', 'ART STYLE', 540, DH*.80, 420, () => { overlay = {type:'styles', back:'pause'}; }, true);
  bigButton('quit', 'LEAVE NIGHT', 540, DH*.69, 420, () => { if (run) { SV.coins += run.coins; save(); } goMeta(); }, true);
  clayText('Coins you earned are kept', 540, DH*.745, 28, {fill:'#ffe9c4'});
}

// ----- meta: the night market -----
function drawMeta(){
  drawBg('bg_meta');
  // stalls on plots
  STALLS.forEach((st, i) => {
    const [px,py] = PLOTS[i]; const x = bgX(px), y = bgY(py);
    const built = SV.stalls[st.id];
    if (built) { img(st.img, x + jit(i+30,1), y + 40, 270, null, {ax:.5, ay:.8}); }
    else {
      const aff = SV.coins >= st.cost;
      img('u_lock', x, y-10, 70, null, {a:.9});
      clayText(st.cost+'', x, y+52, 38, {fill: aff?'#ffe08a':'#f0d9b8'});
      if (aff) clayText('BUILD!', x, y-75 + Math.sin(T*4)*6, 34, {fill:'#bfffb0'});
    }
    button('plot'+i, x, y, 230, 200, () => { overlay = {type:'stall', i}; });
  });
  // regulars sleeping around home
  const regs = Object.keys(SV.perfectBy).filter(k=>SV.perfectBy[k]>=20 && KINDS[k] && !KINDS[k].boss);
  regs.forEach((k,i) => { const x = bgX(330 + i*120), y = bgY(1500); img(k+'4', x, y, null, null, {s:.32, ax:.5, ay:1}); if (Math.floor(T*1.5+i)%3===0) img('fx_zzz', x+30, y-90-(T*40%30), 50, null, {a:.8}); });
  vignette();
  // top bar
  img('u_sign', 540, 0, 560, null, {ax:.5, ay:0});
  clayText('NIGHT MARKET', 540, 200, 52, {flat:1, fill:'#fff1d6'});
  img('fx_coin', 800, 370, 74, null);
  clayText(String(hud.coins), 852, 372, 60, {align:'left'});
  hud.coins = SV.coins;
  const built = STALLS.filter(s=>SV.stalls[s.id]).length;
  clayText('Stalls '+built+'/6', 90, 372, 40, {align:'left', fill:'#ffe9c4'});
  // bottom buttons
  bigButton('play', 'COOK!', 540, DH-260, 460, () => { overlay = {type:'market', sel: Math.max(0, MARKETS.findIndex((m,i)=>marketOpen(i) && (i===2 || !marketOpen(i+1)))), tier: 1}; overlay.tier = Math.min(5, (SV.markets[MARKETS[overlay.sel].id]||0)+1); });
  iconButton('recipes', 'u_book', 180, DH-110, .62, () => { overlay = {type:'recipes'}; }, 'Recipes');
  iconButton('woks', 'i_wok_iron', 420, DH-110, .62, () => { overlay = {type:'woks'}; }, 'Woks');
  iconButton('daily', 'u_lantern', 660, DH-110, .62, () => { overlay = {type:'daily'}; }, 'Daily');
  iconButton('style', 'u_star', 900, DH-110, .55, () => { overlay = {type:'styles'}; }, 'Art style');
  if (overlay) drawOverlay();
  // flying text
  for (const t of texts) clayText(t.s, t.x, t.y, t.size, {a: 1-t.t/t.life, fill:t.col});
}
function marketOpen(i){ return i===0 || (SV.markets[MARKETS[i-1].id]||0) >= 1; }
function drawMarketSelect(o){
  clayText('WHERE TONIGHT?', 540, DH*.12, 80, {});
  MARKETS.forEach((m,i) => {
    const y = DH*.27 + i*300, open = marketOpen(i), sel = o.sel===i;
    ctx.save(); roundRect(110, y-120, 860, 250, 40); ctx.clip();
    img(m.bg, 540, y+120, 860, null, {a: open?1:.35});
    ctx.restore();
    ctx.save(); ctx.lineWidth = sel?14:6; ctx.strokeStyle = sel?'#ffcf5a':'#4a2615'; roundRect(110, y-120, 860, 250, 40); ctx.stroke(); ctx.restore();
    img(m.boss+'0', 880, y+120, null, null, {s:.42, ax:.5, ay:1, a: open?1:.4});
    clayText(m.name, 150, y-55, 54, {align:'left'});
    clayText(open ? m.sub : 'Clear '+MARKETS[i-1].name+' to unlock', 150, y+5, 32, {align:'left', fill:'#ffe9c4'});
    const best = SV.markets[m.id]||0;
    if (open) for (let s=0;s<5;s++) img('u_star', 175+s*62, y+75, 54, null, {a: s<best?1:.25});
    if (!open) img('u_lock', 540, y, 90, null);
    if (open) button('mk'+i, 540, y, 860, 250, () => { o.sel = i; o.tier = Math.min(5, (SV.markets[m.id]||0)+1); });
  });
  const m = MARKETS[o.sel], maxT = Math.min(5, (SV.markets[m.id]||0)+1);
  const ty = DH*.27 + 3*300 - 40;
  clayText('Heat level', 540, ty, 44, {});
  for (let t=1;t<=5;t++) { const x = 540 + (t-3)*130, on = t<=o.tier, ok = t<=maxT;
    img('u_chilli_btn', x, ty+90, 110, null, {a: ok ? (on?1:.4) : .15, rot:-.3});
    if (ok) button('t'+t, x, ty+90, 120, 120, () => { o.tier = t; }); }
  clayText('Monsters ×'+(1+.18*(o.tier-1)).toFixed(2)+' hungry · Coins ×'+(1+.25*(o.tier-1)).toFixed(2), 540, ty+175, 30, {fill:'#ffe9c4'});
  bigButton('go', 'COOK!', 540, DH-170, 440, () => newRun(o.sel, o.tier));
  iconButton('back', 'u_pause', 120, DH-170, .5, () => { overlay = null; });
}
function drawRecipes(){
  clayText('RECIPE BOOK', 540, DH*.1, 84, {});
  const got = RECIPES.filter(r=>SV.recipes[r.id]).length;
  clayText(got+' / '+RECIPES.length+' discovered', 540, DH*.1+80, 36, {fill:'#ffe9c4'});
  RECIPES.forEach((r,i) => {
    const col = i%2, row = i>>1, x = 290 + col*500, y = DH*.25 + row*215;
    const has = SV.recipes[r.id];
    img('u_card', x, y, 470, 195, {a: has?1:.55});
    const ic = r.id.startsWith('b_') ? r.id.slice(2)+'_ck' : r.id==='feast'?'fx_flame3':r.id==='rainbow'?'u_lantern':r.id==='perfect'?'u_star':'u_bowl';
    img(ic, x-160, y, 100, null, {a: has?1:.25});
    clayText(has?r.name:'???', x+40, y-38, 36, {flat:1, fill: has?'#5a3018':'#8a6a50'});
    wrap(r.d, 300, 26).forEach((l,j)=>clayText(l, x+40, y+8+j*30, 26, {flat:1, fill:'#7a4a2a'}));
    if (has) clayText('×'+has, x+180, y+62, 28, {flat:1, fill:'#b06a20'});
  });
  bigButton('rclose', 'BACK', 540, DH-120, 380, () => { overlay = null; }, true);
}
function drawStyles(o){
  clayText('ART STYLE', 540, DH*.075, 84, {});
  clayText('Same game, a whole new world', 540, DH*.075+72, 34, {fill:'#ffe9c4'});
  const cw = 316, ch = 520, top = DH*.075 + 140;
  const gap = Math.min(560, (DH - top - 260)/3);
  STYLES.forEach((st, i) => {
    const col = i%3, row = Math.floor(i/3), x = 190 + col*350, y = top + gap*.5 + row*gap;
    const sel = (SV.style||'clay')===st.id, busy = styleBusy===st.id;
    const sc = Math.min(1, (gap-30)/ch), w = cw*sc, h = (ch-110)*sc;
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = sel ? '#ffcf5a' : '#3a1f14'; roundRect(-w/2-10, -h/2-10, w+20, h+84*sc, 26); ctx.fill();
    const pv = preview(st.id);
    ctx.save(); roundRect(-w/2, -h/2, w, h, 18); ctx.clip();
    if (pv.complete && pv.naturalWidth) { const s2 = Math.max(w/pv.naturalWidth, h/pv.naturalHeight); ctx.drawImage(pv, -pv.naturalWidth*s2/2, -pv.naturalHeight*s2/2 + 0, pv.naturalWidth*s2, pv.naturalHeight*s2); }
    else { ctx.fillStyle = '#2a1a30'; ctx.fillRect(-w/2,-h/2,w,h); }
    ctx.restore();
    clayText(st.name, 0, h/2 + 34*sc, 34*Math.max(.8,sc), {flat:1, fill: sel?'#5a3018':'#ffe9c4'});
    if (busy) clayText('LOADING…', 0, 0, 40, {});
    else if (sel) clayText('✓', w/2 - 30, -h/2 + 34, 56, {fill:'#bfffb0'});
    ctx.restore();
    button('sty'+i, x, y, w+20, h+84*sc, () => { if (!styleBusy) applyStyle(st.id); });
  });
  bigButton('sclose', 'DONE', 540, DH-120, 380, () => { overlay = o.back ? {type:o.back} : null; }, true);
}
function drawWoks(){
  clayText('WOKS', 540, DH*.12, 96, {});
  WOKS.forEach((w,i) => {
    const y = DH*.3 + i*330, own = SV.woks[w.id], eq = SV.wok===w.id;
    img('u_card', 540, y, 880, 290, {});
    img(w.icon, 230, y, 220, null, {rot: Math.sin(T*2+i)*.05});
    clayText(w.name, 380, y-70, 50, {align:'left', flat:1, fill:INK()});
    wrap(w.d, 460, 30).forEach((l,j)=>clayText(l, 380, y-15+j*36, 30, {align:'left', flat:1, fill:'#7a4a2a'}));
    if (eq) clayText('EQUIPPED', 770, y+90, 36, {flat:1, fill:'#3d8a2a'});
    else if (own) bigButton('weq'+i, 'USE', 790, y+85, 220, () => { SV.wok = w.id; save(); }, true);
    else bigButton('wbuy'+i, w.cost+' ◉', 790, y+85, 260, () => { if (SV.coins>=w.cost) { SV.coins -= w.cost; SV.woks[w.id]=1; SV.wok=w.id; save(); sfx('coin',1,.8); } }, false, SV.coins<w.cost);
  });
  bigButton('wclose', 'BACK', 540, DH-120, 380, () => { overlay = null; }, true);
}
function drawStallInfo(o){
  const st = STALLS[o.i], built = SV.stalls[st.id];
  img('u_card', 540, DH*.5, 840, 1100);
  img(st.img, 540, DH*.38, 520, null);
  clayText(st.name, 540, DH*.53, 64, {flat:1, fill:INK()});
  wrap(st.d, 680, 40).forEach((l,j)=>clayText(l, 540, DH*.59+j*48, 40, {flat:1, fill:'#7a4a2a'}));
  if (built) clayText('OPEN FOR BUSINESS', 540, DH*.68, 42, {flat:1, fill:'#3d8a2a'});
  else bigButton('build', 'BUILD  '+st.cost+' ◉', 540, DH*.69, 460, () => { if (SV.coins>=st.cost) { SV.coins -= st.cost; SV.stalls[st.id]=1; save(); sfx('burp1',1.3,.7); say(st.name+' opened!', 540, DH*.3, 60, 1.8, '#ffe08a'); overlay=null; } }, false, SV.coins<st.cost);
  bigButton('sclose', 'BACK', 540, DH*.82, 360, () => { overlay = null; }, true);
}
function dailyDef(){
  const d = today(); let h = 0; for (const c of d) h = (h*31 + c.charCodeAt(0))|0;
  const rng = mulberry(h); const ings = Object.keys(ING).sort(()=>rng()-.5).slice(0,3);
  const sp = Object.keys(SPICES).filter(k=>!SPICES[k].rare&&!SPICES[k].instant).sort(()=>rng()-.5).slice(0,2);
  const pantry = {}; ings.forEach((k,i)=>pantry[k] = 3-i);
  return {seed:h, mi: Math.abs(h)%3, tier:2, pantry, spices:sp};
}
function startDaily(){ const d = dailyDef(); newRun(d.mi, d.tier, d); }
function drawDaily(){
  const d = dailyDef(), m = MARKETS[d.mi];
  clayText('DAILY MENU', 540, DH*.12, 90, {});
  clayText(today(), 540, DH*.12+80, 34, {fill:'#ffe9c4'});
  img('u_card', 540, DH*.48, 880, 1060);
  clayText(m.name+' · Heat 2', 540, DH*.3, 48, {flat:1, fill:INK()});
  clayText('Tonight\'s ingredients', 540, DH*.36, 34, {flat:1, fill:'#7a4a2a'});
  Object.keys(d.pantry).forEach((k,i)=> img(k+'_raw', 380+i*160, DH*.42, 110, null));
  clayText('House spices', 540, DH*.49, 34, {flat:1, fill:'#7a4a2a'});
  d.spices.forEach((k,i)=>{ img(SPICES[k].icon, 420+i*240, DH*.555, 110, null); clayText(SPICES[k].name, 420+i*240, DH*.61, 28, {flat:1, fill:INK()}); });
  const dd = SV.daily.date===today() ? SV.daily : {};
  clayText('Today\'s best: '+(dd.best||0)+' coins', 540, DH*.67, 34, {flat:1, fill:INK()});
  clayText(dd.claimed ? 'Reward claimed, play for a high score' : 'Survive it once for +150 coins', 540, DH*.71, 30, {flat:1, fill:'#b06a20'});
  bigButton('dgo', 'COOK!', 540, DH*.82, 420, startDaily);
  bigButton('dclose', 'BACK', 540, DH*.91, 360, () => { overlay = null; }, true);
}

// ---------- test hooks ----------
window.__wr = { get run(){return run;}, get scene(){return scene;}, set scene(v){scene=v;}, SV, newRun, toss, serve, goMeta, startDaily,
  setChef(x){chef.tx=chef.x=x;}, step(n,dt=1/60){ for(let i=0;i<n;i++) update(dt); }, get overlay(){return overlay;}, set overlay(v){overlay=v;}, takeCard, openDraft, endNight, KINDS, spawnMon };
load();
})();

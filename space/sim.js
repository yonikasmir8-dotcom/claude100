// The world simulation. No DOM: the browser, the server and test.js all run this same file.
// A world is plain JSON. tick() advances it and cmd() is the only way a player changes it.
if (typeof module !== 'undefined') Object.assign(globalThis, require('./war.js'));

const PEACE = 0, WAR = 1, PACT = 2, ALLY = 3, WILD = -1, NATIVE = -2, MAXLVL = 3, STEP = .25;
const rnd = n => Math.floor(Math.random() * n), pick = a => a[rnd(a.length)], sum = a => a.reduce((x, y) => x + y, 0);
const shuffle = a => { for (let i = a.length; i > 1;) { const j = rnd(i--); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const OUTS = Array.from({ length: 12 }, (_, a) => 1.36 ** a), OUT = age => OUTS[age] ?? 1.36 ** age, COST = age => 1.6 ** age;
const mod = (c, k) => c.m[k] || 0, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const force = (...u) => UNITS.map((_, k) => u[k] || 0); // unit counts: three line kinds, then support companies
const DELEGATE = ['state', 'spies', 'war'];

// ---- Hex sphere: 10f²+2 tiles, the dual of a subdivided icosahedron ----
const spheres = {};
function sphere(f) {
  if (spheres[f]) return spheres[f];
  const p = (1 + 5 ** .5) / 2, V = [[-1, p, 0], [1, p, 0], [-1, -p, 0], [1, -p, 0], [0, -1, p], [0, 1, p], [0, -1, -p], [0, 1, -p], [p, 0, -1], [p, 0, 1], [-p, 0, -1], [-p, 0, 1]];
  const F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const norm = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, at = new Map(), pts = [], faces = [];
  const point = v => { const n = norm(v), k = n.map(x => Math.round(x * 1e4)).join(); if (!at.has(k)) { at.set(k, pts.length); pts.push(n); } return at.get(k); };
  for (const [a, b, c] of F) {
    const g = (i, j) => point(V[a].map((x, d) => (x * (f - i - j) + V[b][d] * i + V[c][d] * j) / f));
    for (let i = 0; i < f; i++) for (let j = 0; j < f - i; j++) { faces.push([g(i, j), g(i + 1, j), g(i, j + 1)]); if (i + j < f - 1) faces.push([g(i + 1, j), g(i + 1, j + 1), g(i, j + 1)]); }
  }
  const mid = faces.map(t => norm([0, 1, 2].map(d => t.reduce((s, i) => s + pts[i][d], 0)))), nb = [], corners = [];
  pts.forEach((c, i) => {
    // Walk around the tile face by face, so corners and neighbours share one order: corner k and k+1 border neighbour k.
    const mine = faces.map((t, k) => k).filter(k => faces[k].includes(i)), ring = [mine[0]], nbs = [];
    let next = faces[mine[0]][(faces[mine[0]].indexOf(i) + 2) % 3];
    while (nbs.length < mine.length) {
      nbs.push(next);
      const f2 = mine.find(k => k !== ring[ring.length - 1] && faces[k].includes(next));
      ring.push(f2); next = faces[f2].find(x => x !== i && x !== next);
    }
    nb.push(nbs); corners.push(ring.slice(0, -1).map(k => mid[k]));
  });
  return spheres[f] = { pts, nb, corners };
}

// ---- How hard it is. n and t are shown to the player and must stay true. ----
// eco: income of the computer's peoples. hand: how many things they can start at once. wit: how often they do the clever thing. bold: appetite for war.
// calm: seconds before the first war, times the square root of the pace. gang: how readily they turn on whoever leads. rough: strength of raiders, free peoples and the great crises.
const DIFFS = [
  { n: 'Easy', t: 'The other peoples earn 30% less, plan badly and rarely start wars. Raiders are weak.', eco: .7, hand: 1, wit: .1, bold: .6, calm: 1200, gang: 0, rough: .6 },
  { n: 'Normal', t: 'Everyone has the same income and the same rules. They build well, look for weak neighbours, and may act together against the leader.', eco: 1, hand: 2, wit: .45, bold: 1, calm: 480, gang: .35, rough: 1 },
  { n: 'Hard', t: 'Same income, better rulers. They answer the armies you field, strike when you are busy, bring their allies, and unite against the leader. Raiders, free peoples and the great crises are a quarter stronger.', eco: 1, hand: 4, wit: .85, bold: 1.15, calm: 300, gang: .7, rough: 1.25 },
  { n: 'Brutal', t: 'The best rulers, and they earn 15% more than you do. Wars start early, leagues form fast, and raiders and crises are half again as strong.', eco: 1.15, hand: 6, wit: 1, bold: 1.3, calm: 210, gang: 1, rough: 1.5 },
  { n: 'Nightmare', t: 'The best rulers, 35% more income, war from the first villages on, raiders and crises nearly twice as strong, and everyone hates a winner. Not meant to be fair.', eco: 1.35, hand: 8, wit: 1, bold: 1.5, calm: 120, gang: 1.4, rough: 1.9 },
];
const level = d => d === .7 ? 0 : d === 1.35 ? 2 : Number.isInteger(d) && DIFFS[d] ? d : 1; // worlds from before kept a number to multiply by
// ---- World creation ----
// Smooth random field over the sphere: a handful of waves in random directions.
function field(freq, n = 9) { const w = Array.from({ length: n }, () => { const v = [Math.random() - .5, Math.random() - .5, Math.random() - .5], l = Math.hypot(...v), f = freq * (.5 + Math.random() * 1.3); return [...v.map(x => x / l * f), Math.random() * 6.28]; }); return p => { let s = 0; for (const [x, y, z, a] of w) s += Math.sin(p[0] * x + p[1] * y + p[2] * z + a); return s / Math.sqrt(n); }; }
const polar = (lat, lon) => { const a = lat * Math.PI / 180, o = lon * Math.PI / 180; return [Math.cos(a) * Math.cos(o), Math.sin(a), Math.cos(a) * Math.sin(o)]; };
// The seven continents of a familiar planet, as [latitude, longitude, radius]. Every home world nudges, turns and frays them.
const EARTH = [[[50, -105, 24], [38, -92, 16], [65, -130, 12], [20, -100, 9], [73, -42, 11]], [[-8, -60, 17], [-30, -66, 12], [-48, -71, 6]], [[15, 5, 17], [5, 25, 16], [-18, 25, 14], [-19, 47, 4]], [[50, 15, 12], [62, 25, 11], [42, -4, 5], [54, -3, 4]], [[60, 70, 18], [62, 105, 20], [40, 85, 20], [35, 105, 17], [22, 78, 12], [25, 48, 9], [62, 150, 14], [15, 102, 8], [37, 139, 4]], [[-25, 134, 15], [-2, 112, 8], [-5, 140, 6], [-42, 173, 4]], [[-88, 0, 18]]];
const SEA = [.63, .04, .42, .16, .8, .4, 0];
function makePlanet(W, b, f, home) {
  const S = sphere(f), n = S.pts.length, fray = field(5.5), wet = field(3), fold = field(4), mix = field(4), says = k => W && W.om ? omen(W, k) : 1, extra = k => W && W.om ? sum(W.om.map(o => OMENS[o][k] || 0)) : 0;
  const mirror = Math.random() < .25 ? -1 : 1, one = extra('pangaea') ? .5 : 1, blobs = [];
  if (home) for (const c of EARTH) { const a = (Math.random() - .5) * 16, o = (Math.random() - .5) * 26, k = .88 + Math.random() * .26; for (const [y, x, q] of c) blobs.push([polar(clamp(y + a, -90, 90), (x + o) * mirror * one), q * k * Math.PI / 180]); }
  else for (let i = 0; i < 4 + rnd(5); i++) { const y = Math.random() * 1.7 - .85, o = Math.random() * 360; blobs.push([polar(Math.asin(y) * 57.3, o), .35 + Math.random() * .5]); }
  const rough = extra('isles') ? .62 : .33, high = S.pts.map(p => Math.max(...blobs.map(([c, q]) => 1 - Math.acos(clamp(dot3(p, c), -1, 1)) / q)) + fray(p) * rough), level = [...high].sort((x, y) => x - y)[Math.floor(n * clamp(SEA[b] + extra('ocean'), 0, .9))] ?? -99;
  const w = BIOMES[b].w.slice(1), total = sum(w), rank = S.pts.map((p, i) => [mix(p), i]).sort((x, y) => x[0] - y[0]), band = []; rank.forEach(([, i], k) => { let q = k / n * total, x = 0; while (x < 6 && (q -= w[x]) > 0) x++; band[i] = x + 1; });
  const t = S.pts.map((p, i) => {
    if (high[i] < level) return 0; const y = Math.abs(p[1]), m = wet(p);
    if (Math.abs(fold(p)) < .13 * says('peaks') && b !== 4) return 2;
    if (![0, 4, 5].includes(b)) return band[i];
    if (y > .94) return 7; if (y > .8) return m > -.2 ? 6 : 7; if (y > .27 && y < .56 && m < .05) return 3; if (y < .27) return m > -.35 ? 6 : 1; return m > .55 ? 6 : 1;
  });
  const tiles = t.map(x => { if (x && Math.random() < .025 * says('ruins')) x = 5; else if (x && Math.random() < .025 * says('crystal')) x = 4; const q = { t: x, k: pick([2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12]), o: WILD, g: 0, l: 0, b: null, j: null }; if (Math.random() < .022 * says('ley')) q.ly = 1; return q; });
  return tiles;
}
// Landmasses of at least a few territories, largest first.
function regions(s) { const S = sphere(s.f), seen = new Set(), out = []; s.tiles.forEach((t, i) => { if (!t.t || seen.has(i)) return; const q = [i]; seen.add(i); for (const u of q) for (const v of S.nb[u]) if (s.tiles[v].t && !seen.has(v)) { seen.add(v); q.push(v); } if (q.length > 7) out.push(q); }); return out.sort((a, b) => b.length - a.length); }
// Small peoples, beasts and names. Runs once, when a world is first seen.
function settleWorld(W, p, safe) {
  const s = W.sys[p], S = sphere(s.f), n = s.tiles.length, free = i => s.tiles[i].t && s.tiles[i].o === WILD && !safe.has(i), land = s.tiles.map((_, i) => i).filter(free), strong = () => s.home ? 5 + rnd(9) : 60 + rnd(160);
  const count = s.home ? Math.round(land.length / 26 * omen(W, 'minors')) : Math.random() < .55 ? 1 + rnd(Math.ceil(land.length / 40)) : 0;
  for (let k = 0; k < count && land.length; k++) {
    const at = pick(land); if (!free(at)) continue; const x = W.mn.length, own = [at], size = 1 + rnd(s.home ? 7 : 5); for (const u of own) { if (own.length >= size) break; for (const v of S.nb[u]) if (own.length < size && free(v) && !own.includes(v)) own.push(v); }
    for (const i of own) Object.assign(s.tiles[i], { o: NATIVE, l: 1, g: strong(), mi: x }); W.mn.push({ n: `${pick(MINOR.a)} ${pick(MINOR.b)}${Math.random() < .6 ? ' ' + pick(MINOR.g) : ''}`, p, at, f: rnd(FAME.length), sz: own.length, by: {} });
  }
  for (let k = 0; k < Math.round(n / 260 * omen(W, 'lairs')) + (s.home ? 0 : Math.random() < .3 ? 1 : 0) && land.length; k++) { const i = pick(land); if (free(i)) Object.assign(s.tiles[i], { o: NATIVE, l: 1, g: strong() * 4, lr: rnd(LAIRS.length) }); }
  s.reg = regions(s).slice(0, 8).map(q => ({ n: pick(LANDS[0]) + pick(LANDS[1]), at: q[0] === undefined ? 0 : q.map(i => [q.reduce((a, j) => a + dot3(S.pts[i], S.pts[j]), 0), i]).sort((a, b) => b[0] - a[0])[0][1], sz: q.length }));
}
// Worlds are made when somebody first arrives, so a thousand stars cost nothing until they matter.
function discover(W, p) { const s = W.sys[p]; if (s.tiles.length) return; s.tiles = makePlanet(W, s.b, s.f, false); settleWorld(W, p, new Set()); }
function galaxy(n) {
  const pts = [];
  for (let tries = 0; pts.length < n && tries < 40000 + n * 60; tries++) {
    const r = 14 + 86 * Math.sqrt(Math.random()), arm = rnd(4) * Math.PI / 2, a = arm + r * .028 + (Math.random() - .5) * 1.25, x = r * Math.cos(a), y = r * Math.sin(a);
    if (pts.every(q => Math.hypot(q[0] - x, q[1] - y) > 125 / Math.sqrt(n) * (tries < 20000 ? 1 : tries < 40000 ? .75 : .5))) pts.push([x, y]);
  }
  // Gabriel graph: always connected, and its lanes never cross.
  const links = pts.map(() => []);
  const close = pts.map((p, i) => pts.map((q, j) => [Math.hypot(p[0] - q[0], p[1] - q[1]), j]).sort((a, b) => a[0] - b[0]).slice(1, 25).map(x => x[1]));
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
    if (pts.length > 200 && !close[i].includes(j) && !close[j].includes(i)) continue;
    const mx = (pts[i][0] + pts[j][0]) / 2, my = (pts[i][1] + pts[j][1]) / 2, r = Math.hypot(pts[i][0] - mx, pts[i][1] - my);
    if (pts.every((q, k) => k === i || k === j || Math.hypot(q[0] - mx, q[1] - my) >= r)) { links[i].push(j); links[j].push(i); }
  }
  return { pts, links };
}
// seats: human players as {n: name, f: faction}. Every other civilisation is an AI.
const NATIONS = 16, SHARED = 8; // peoples in a world, and how many of them share the first planet
function newWorld({ seats = [{ n: 'You', f: 0 }], diff = 1, size = 400, pace = 3 } = {}) {
  const used = seats.map(s => s.f), rest = shuffle(FACTIONS.map((_, i) => i).filter(i => !used.includes(i))), fs = [...used, ...rest].slice(0, NATIONS);
  const { pts, links } = galaxy(size), N = pts.length, names = new Set();
  while (names.size < N) names.add(pick(SYLL[0]) + pick(SYLL[1]) + (names.size > 300 ? ' ' + pick(['Minor', 'Prime', 'Reach', 'Deep', 'Gate', 'II', 'IV', 'IX']) : ''));
  // The first half share one homeworld; the rest each wake alone, far away.
  const homes = [pts.map((p, i) => [Math.abs(Math.hypot(...p) - 62), i]).sort((a, b) => a[0] - b[0])[0][1]];
  while (homes.length < 1 + NATIONS - SHARED) homes.push(pts.map((p, i) => [Math.min(...homes.map(h => Math.hypot(p[0] - pts[h][0], p[1] - pts[h][1]))), i]).sort((a, b) => b[0] - a[0])[0][1]);
  const sys = [...names].map((n, i) => {
    const h = homes.indexOf(i), b = h === 0 ? 0 : h > 0 ? pick([0, 4, 5]) : rnd(7), f = h === 0 ? 13 : h > 0 ? 6 : pick([2, 3, 3, 4, 5]);
    return { n, x: +pts[i][0].toFixed(1), y: +pts[i][1].toFixed(1), h: +((Math.random() - .5) * 8).toFixed(1), links: links[i], b, f, star: rnd(5), o: WILD, an: h < 0 && Math.random() < .5, tiles: [], ...(h >= 0 && { home: 1 }) };
  });
  const W = { v: 3, t: 0, n: 0, id: 1, diff: level(diff), pace, over: null, sys, armies: [], fleets: [], civs: [], st: [], op: [], truce: [], laws: [], vote: null, voteAt: 0, won: {}, dice: null, strikes: [], fx: [], score: [], conf: [], hist: [], tale: [], mn: [], mile: [], grave: [], art: artSet(), cris: null, om: shuffle(OMENS.map((_, i) => i)).slice(0, 2), gods: shuffle(GODS.map((_, i) => i)).slice(0, 8) };
  homes.forEach((p, h) => { sys[p].tiles = makePlanet(W, sys[p].b, sys[p].f, h === 0); });
  // Players wear the colour they picked their people in; the others share out what is left.
  const hue = []; fs.forEach((f, i) => { const c = FACTIONS[f].c || COLOURS[f % COLOURS.length]; if (seats[i] && !hue.includes(c)) hue[i] = c; }); { const left = COLOURS.filter(c => !hue.includes(c)); for (let i = 0; i < fs.length; i++) hue[i] ??= left.shift(); }
  fs.forEach((f, i) => {
    const F = FACTIONS[f], seat = seats[i], N_ = NATURE[f];
    W.civs.push({
      i, f, c: hue[i], n: F.n, who: seat ? seat.n : null, ai: !seat, home: homes[i < SHARED ? 0 : i - SHARED + 1], cap: 0, age: 0, dead: false, pop: 8, r: { fo: 40, ma: 30, cr: 20, en: 0, ex: 0, inf: 10, ae: 10 }, m: {}, rate: {}, s: null,
      tech: [], pr: {}, res: null, autoR: false, foc: [], fo: null, fp: 0, q: [], wo: null, won: [], ev: null, evd: [], evAt: 90 + rnd(60), tmp: [], msg: [], offers: [], gov: [], goal: 0, conq: 0, seen: [], nk: 0, think: i / NATIONS * 2,
      gv: 0, sb: 60, ws: 50, ww: 0, mp: 4, pol: POLICIES.map((_, k) => k === 2 || k === OCCUPIED ? 1 : 0), min: [null, null, null], lab: [2, 2, 2, 2, 2], doc: null, dl: 0, ax: 0, cm: [], tp: [{ n: 'Warband', u: force(2) }, { n: 'Riders', u: force(1, 1) }], sh: SHIPS.slice(0, 6).map(() => [0, 0, 0]),
      plan: {}, net: {}, ag: {}, cd: {}, cb: {}, lord: null, base: 1, lost: 0, stall: 0, cell: [], del: { state: false, spies: false, war: false }, log: [],
      // What it becomes: deck of discoveries, gains per path, shut paths, focus branches, scales, faith, tales.
      deck: [], cnt: PATHS.map(() => 0), gain: {}, main: -1, shut: [], pk: [], cx: [], br: [], bar: [], bp: null, or: null, oo: shuffle([...ORIGINS.keys()]).slice(0, 3), rel: [], leg: [], et: [...N_.eth], fav: W.gods.map(() => 0), pat: null, crd: [], xr: null, xrAt: 60 + rnd(30), qs: [], qd: [], qAt: 45 + rnd(30), end: [], casts: 0, ex: {},
    });
    deal(W, W.civs[i], 0);
  }); W.civs.forEach(c => crownFace(W, c)); W.civs.forEach(c => commander(W, c)); enlistWorld(W);
  const grid = v => W.civs.map(() => W.civs.map(() => v)); W.st = grid(PEACE); W.op = grid(0); W.truce = grid(0); W.score = grid(0);
  // Capitals sit far apart on good, temperate land, with fields, hills and woods beside them.
  const good = {}; for (const p of homes) { const s = sys[p], S = sphere(s.f), l = regions(s), big = l.filter(q => q.length >= Math.min(24, l[0].length)).flat(); good[p] = big.filter(i => Math.abs(S.pts[i][1]) < .8 && S.nb[i].filter(j => s.tiles[j].t).length >= 4); if (good[p].length < 8) good[p] = big; if (!good[p].length) good[p] = [...s.tiles.keys()].filter(i => Math.abs(S.pts[i][1]) < .7); /* nothing but islets */ }
  for (const c of W.civs) {
    const s = sys[c.home], S = sphere(s.f), taken = W.civs.filter(d => d.i < c.i && d.home === c.home).map(d => d.cap);
    c.cap = taken.length ? good[c.home].map(i => [Math.min(...taken.map(t => Math.hypot(...S.pts[i].map((x, k) => x - S.pts[t][k])))), i]).sort((a, b) => b[0] - a[0])[0][1] : pick(good[c.home]);
    S.nb[c.cap].forEach((j, k) => { const t = s.tiles[j]; if (k < 4) t.t = [1, 2, 6, 1][k]; });
    Object.assign(s.tiles[c.cap], { t: 1, o: c.i, l: 1, g: 8, k: 8 }); c.cu = c.i; c.seen = [c.home, ...s.links];
    W.armies.push({ id: W.id++, o: c.i, p: c.home, at: c.cap, path: [], g: 0, u: force(2), or: 1, su: 1, xp: 0 });
  }
  for (const a of W.armies) enlist(W.civs[a.o], a, 'Warband');
  for (const p of homes) settleWorld(W, p, new Set(W.civs.filter(c => c.home === p).flatMap(c => around(sys[p].f, c.cap, 2))));
  sys.forEach((s, i) => { if (!homes.includes(i) && Math.random() < .35) { const far = 1 - Math.min(1, Math.hypot(s.x, s.y) / 100); W.fleets.push({ id: W.id++, o: WILD, at: i, path: [], g: 0, s: [3 + rnd(4), 1 + rnd(3), rnd(1 + far * 4), 0, far > .7 ? 1 : 0, 0], c: force() }); } });
  W.civs.forEach(c => recalc(W, c)); census(W); W.civs.forEach(c => opening(W, c));
  return W;
}

// Why a player should care, in the first ten seconds: where they are, who else is, and what is coming.
function opening(W, c) {
  if (!c.who) return; const s = W.sys[c.home], P = sphere(s.f).pts, at = P[c.cap], d = W.civs.filter(d => d !== c && d.home === c.home).sort((a, b) => dot3(P[b.cap], at) - dot3(P[a.cap], at))[0], east = d && Math.sin(Math.atan2(P[d.cap][2], P[d.cap][0]) - Math.atan2(at[2], at[0])) < 0; // seen from outside, north up
  c.nx = ['well', 35]; c.qAt = 150; c.xrAt = Math.max(c.xrAt, 210); mile(W, c, 'start', `Eight families stop walking on ${GROUND[s.tiles[c.cap].t]} ${s.n}, and call it ${FACTIONS[c.f].cap}.${d ? ` Smoke in the ${east ? 'east' : 'west'} says ${d.n} got here first.`.replace('says The ', 'says the ') : ' Nobody has ever answered your fires.'} The old ones say raiders follow smoke, and that your children will meet them.`, { t: .25, p: c.home, i: c.cap });
}
// ---- Derived numbers ----
// What the first colony was allowed to be, for each world beyond the home world, four at most. Chosen in the tale 'charter'.
const CHARTERS = [{ n: 'Crown colonies', fx: { ma: .06, en: .05, stab: -1.5 } }, { n: 'Free colonies', fx: { grow: .05, inf: .06, stab: 1 } }, { n: 'Company colonies', fx: { cr: .07, fac: .03, stab: -.5 } }];
function recalc(W, c) { const m = {}; modifiers(W, c, (fx, n = 1) => { for (const k in fx) m[k] = (m[k] || 0) + fx[k] * n; }); c.m = m; }
// Everything that changes a people's numbers, each with the name a player would know it by. put(fx, times, name, group)
function modifiers(W, c, put) {
  put(FACTIONS[c.f].fx, 1, FACTIONS[c.f].n); character(W, c, put);
  for (const t of c.tech) put(TECH[t].fx, 1, TECH[t].n, 'Discoveries');
  for (const f of c.foc) put(FOCUS[f].fx, 1, FOCUS[f].n, 'Focuses');
  for (const w of c.won) put(WONDERS[w].fx, 1, WONDERS[w].n, 'Wonders');
  for (const l of W.laws) put(LAWS[l.i].fx, 1, LAWS[l.i].n, 'World laws');
  for (const t of c.tmp) put(t.fx, 1, t.n || 'Passing effects', 'Passing effects');
  const G = GOVTS[c.gv]; put(G.fx, 1, G.n); put({ stab: G.stab, ws: G.ws }, 1, G.n);
  if (c.ch?.charter) put(CHARTERS[c.ch.charter[0]].fx, Math.min(4, Math.max(0, (c.s?.worlds || 1) - 1)), CHARTERS[c.ch.charter[0]].n);
  c.pol.forEach((x, i) => put(POLICIES[i].o[x][1], 1, POLICIES[i].o[x][0], 'Policies')); for (const x of c.min) if (x !== null) put(MINISTERS[x].fx, 1, MINISTERS[x].n, 'Council');
  if (c.doc !== null) DOCTRINE[c.doc].l.slice(0, c.dl).forEach(d => put(d[1], 1, d[0], 'Doctrine'));
  for (const x of W.tr || []) { const T = TREATY[x.k]; if (T.fx && (x.a === c.i || x.b === c.i)) put(T.fx, 1, T.n, 'Treaties'); if (T.fx2 && x.b === c.i) put(T.fx2, 1, T.n, 'Treaties'); }
  c.lab.forEach((n, i) => LABOUR[i].slice(1).forEach(k => put({ [k]: (n - 2) * .15 }, 1, 'Labour')));
}
// What each modifier adds to one number, gathered under names. Long lists are folded into their group.
function parts(W, c, key) {
  const m = new Map(), g = {}, add = (n, v) => m.set(n, (m.get(n) || 0) + v); modifiers(W, c, (fx, n = 1, name = 'Other', group) => { if (fx && fx[key]) (g[group || name] ||= []).push([name, fx[key] * n]); });
  for (const k in g) if (g[k].length < 4) g[k].forEach(x => add(...x)); else add(k, sum(g[k].map(x => x[1])));
  return [...m].filter(x => Math.abs(x[1]) > 1e-9);
}
// Where a number at the top of the screen comes from, as [name, amount]. The amounts add up to:
//   fo ma cr en ex inf sci ae: c.rate[key], a second. sb ws: what stability and war support are drifting towards.
//   pop: c.s.cap, how many people there is room for. mp: limit(c), the most people under arms. army: c.s.army, units in the field.
function breakdown(W, c, key) {
  const out = [], q = c.s, add = (n, v) => { if (Math.abs(v) > 1e-9) { const x = out.find(x => x[0] === n); x ? x[1] += v : out.push([n, v]); } }; let goal;
  if (key === 'sb' || key === 'ws') { for (const [n, v] of (key === 'sb' ? mood : spirit)(W, c)) if (n === 'Government and council') parts(W, c, key === 'sb' ? 'stab' : 'ws').forEach(x => add(...x)); else add(n, v); goal = clamp(sum(out.map(x => x[1])), 0, 100); if (sum(out.map(x => x[1])) !== goal) add('Cannot go further', goal - sum(out.map(x => x[1]))); return out; }
  if (key === 'pop') { add('First settlement', 8); add('Land and its development', q.lv * 3.5); add(AGES[c.age].n, (8 + q.lv * 3.5) * c.age * .1); goal = q.cap; }
  else if (key === 'mp') { const b = 4 + Math.sqrt(c.pop) * 1.7 + (q.b.barracks + q.b.clinic + q.b.crypt) * 1.5; add('Core guard', 4); add('Population', Math.sqrt(c.pop) * 1.7); add('Barracks and the like', (q.b.barracks + q.b.clinic + q.b.crypt) * 1.5); parts(W, c, 'mp').forEach(([n, v]) => add(n, b * v)); goal = limit(c); add('Rounding', goal - sum(out.map(x => x[1]))); return out; }
  else if (key === 'army') { for (const a of W.armies) if (a.o === c.i) a.u.forEach((n, k) => add(unitName(c, k), n)); goal = q.army; }
  else {
    if (!Object.hasOwn(c.rate, key)) return out; goal = c.rate[key];
    const A = OUT(c.age), units = q.army + q.fleet / 12, own = [...(q.at || W.sys.map((s, p) => [p, s.tiles.flatMap((t, i) => t.o === c.i ? [i] : [])]))].flatMap(([p, l]) => l.map(i => [W.sys[p], i])), land = {};
    const put = (n, v) => { land[n] = (land[n] || 0) + v; };
    for (const [s, i] of own) { const t = s.tiles[i], all = tileYield(c, t, NEAR[t.b] ? nearby(s, i) : 0)[key] || 0, bare = t.b ? tileYield(c, { ...t, b: null })[key] || 0 : all; put(TERR[t.t].n, bare); if (t.b) put(shopName(t.b, t, c.age), all - bare); }
    const y = sum(Object.values(land)), gate = (key === 'en' && c.age < 5) || (key === 'ex' && c.age < 7 && !perk(c, 'prism')) ? 0 : 1, k = key === 'ae' ? (y > 0 ? y ** .6 * .5 / y : 0) : 1;
    for (const n in land) add(n, land[n] * k * gate); const free = { ma: .25 * A, en: .1 * A, ex: .03 * A, inf: .12, sci: .05, ae: .05 }[key]; if (free) add('Common work', free * gate); if (key === 'cr' || key === 'sci') add('People', c.pop * (key === 'cr' ? .011 : .008) * A);
    const base = sum(out.map(x => x[1])), mods = parts(W, c, key), up = Math.max(.2, 1 + sum(mods.map(x => x[1]))); mods.forEach(([n, v]) => add(n, base * v)); if (1 + sum(mods.map(x => x[1])) < .2) add('Never below a fifth', base * (.2 - 1 - sum(mods.map(x => x[1]))));
    let now = base * up; const by = (n, f) => { add(n, now * (f - 1)); now *= f; }; by('Stability', .8 + c.sb * .004); if (key !== 'ae') by('Difficulty', boost(W, c)); if (WIDE.includes(key)) by('Running a wide realm', 1 - girth(c)); if (key === 'fo') { by('Cold skies', 1 - W.wint); add('Eaten by the people', -c.pop * .017 * A); if (!perk(c, 'nofood')) add('Eaten by armies and crews', -units * .02 * A); }
    upkeep(c, key).forEach(x => add(...x));
  }
  const off = goal - sum(out.map(x => x[1])); if (Math.abs(off) > Math.max(1e-6, Math.abs(goal) * .001)) add('Since the last count', off); return out; // things built or lost in the last second
}
// Income the difficulty gives or takes from the other peoples.
const boost = (W, c) => c.ai ? DIFFS[W.diff].eco : 1;
// What soldiers, crews and freshly taken land cost to keep, a second. The first few guards live off the village.
const towns = c => (sum(Object.values(c.s.b)) + c.s.lv - c.s.tiles) * OUT(c.age); // buildings, and every step a place has grown
const upkeep = (c, key) => key === 'cr' ? [['Upkeep of towns', -towns(c) * .07], ['Pay for armies', -Math.max(0, c.s.army - 4) * .05 * OUT(c.age)], ['Pay for crews', -c.s.fleet / 12 * .05 * OUT(c.age)]] : key === 'ma' ? [['Upkeep of towns', -towns(c) * .018], ['Arms and repairs', -Math.max(0, c.s.army - 4) * .02 * OUT(c.age)], ['Hulls and repairs', -c.s.fleet / 12 * .02 * OUT(c.age)]] : [];
// The wider a realm for its age, the more of its yield goes into roads, clerks and garrisons: a sixth at a comfortable size, never more than 60%.
const girth = c => Math.min(.6, .17 * (c.s.tiles / (14 + c.age * 13)) ** 1.25), RUN = ['fo', 'ma', 'cr', 'en', 'ex'], WIDE = [...RUN, 'inf', 'sci'];
// Peoples pay more for the same wall when there are more hands between the order and the mason.
const bulk = c => 1 + ((c.s ? c.s.tiles : 1) / 25) ** .7;
const hostile = (W, a, b) => a !== b && (a < 0 || b < 0 || W.st[a][b] === WAR);
const HOLD = { 2: 1.4, 5: 1.15, 6: 1.2, 3: .95 }; // how well the ground itself defends
const seat = (W, t) => { const c = W.civs[t.o]; return W.sys[c.home].tiles[c.cap] === t; };
const garrison = (W, t) => t.o < 0 ? t.g : (2 + t.l * 3 + (t.b === 'fort' ? 16 : 0) + (seat(W, t) ? 14 : 0)) * OUT(W.civs[t.o].age) * (1 + mod(W.civs[t.o], 'gdef')) * (HOLD[t.t] || 1) * (t.cut ? .4 : 1);
// What people call a territory: a capital by its name, a free people's land by theirs, the rest after the nearest region.
const GROUND = ['the sea off', 'the plains of', 'the heights of', 'the sands of', 'the crystal fields of', 'the ruins of', 'the woods of', 'the wastes of'];
function placeName(W, p, i) {
  const s = W.sys[p], t = s && s.tiles[i]; if (!t) return s ? s.n : 'nowhere'; const c = W.civs.find(c => c.home === p && c.cap === i); if (c) return FACTIONS[c.f].cap; if (t.mi !== undefined && W.mn[t.mi]) return `the land of ${W.mn[t.mi].n}`;
  const P = sphere(s.f).pts, r = (s.reg || []).filter(r => r.at !== undefined).map(r => [dot3(P[r.at], P[i]), r.n]).sort((a, b) => b[0] - a[0])[0]; return `${GROUND[t.t]} ${r ? r[1] : s.n}`;
}
const unitValue = u => sum(u.map((n, k) => n * UNITS[k].v));
const armyPower = (W, a) => unitValue(a.u) * OUT(W.civs[a.o].age);
const fleetValue = s => sum(s.map((n, k) => n * SHIPS[k].v));
const line = u => u[0] + u[1] + u[2] + u[8] + u[9] + u[10] + u[11], backing = (a, k) => clamp(a.u[k] * 5 / Math.max(1, line(a.u))); // 0..1: how well a support company covers its army
const width = c => 14 + c.age * 3; // more units than this only half fit into one fight
const leader = (c, k, id) => c.cm.find(m => m.at && m.at[0] === k && m.at[1] === id), trait = (m, k) => m ? sum(m.tr.map(x => TRAITS[x][1][k] || 0)) + (['gdmg', 'dmg', 'gdef', 'hp'].includes(k) ? m.lv * .03 : 0) : 0;
const skies = (W, p, a, b) => { const A = (W.civs[a].s.air[p] || 0) * OUT(W.civs[a].age) * (1 + mod(W.civs[a], 'air')), B = b < 0 ? 0 : (W.civs[b].s.air[p] || 0) * OUT(W.civs[b].age) * (1 + mod(W.civs[b], 'air')); return A + B ? (A - B) / (A + B) : 0; };
// Everything that makes the same soldiers fight better or worse, as [label, multiplier].
function factors(W, a, foe, t) {
  const c = W.civs[a.o], m = leader(c, 'p', a.p), P = c.plan[a.p], home = t.o === a.o, n = line(a.u), w = width(c);
  const ground = t.t === 2 ? trait(m, 'hill') : t.t === 6 ? trait(m, 'wood') : t.t === 3 || t.t === 7 ? trait(m, 'dust') : 0, over = skies(W, a.p, a.o, foe), bridged = Math.max(backing(a, BRIDGES), champ(a, 'sea')), rough = (t.t === 2 || t.t === 6) && n ? 1 - (geared(c, a.u, 'rough') > 1.5 ? 0 : .3 * (1 - bridged)) * a.u[1] / n + .3 * a.u[8] / n : 1, sky = t.e === 'storm' ? perk(c, 'stormborn') ? 1.35 : .9 : t.e === 'frost' && !perk(c, 'frostborn') ? .9 : t.e === 'rain' ? .95 : 1;
  return [
    ['Attack bonuses', 1 + mod(c, 'gdmg') + trait(m, 'gdmg') + zeal(W, a, m) + .15 * backing(a, 5) + champ(a, 'give') + honour(a, 'give') + .06 * hates(m, foe)], ['Equipment', geared(c, a.u, 'give')], ['Tactics', a.ta === undefined ? 1 : a.ck > 0 ? Math.min(1, TACTICS[a.ta].give) * .8 : TACTICS[a.ta].give * (a.ck < 0 ? 1.15 : 1)], ['Flanks', a.sd > 1 ? 1 + .12 * Math.min(3, a.sd - 1) : 1], ['Organisation', .35 + .65 * a.or], ['Supply', .5 + .5 * a.su], ['Experience', 1 + .3 * a.xp], ['War support', .85 + c.ws * .003],
    ['Plan', 1 + (a.pl && P ? P.pr : 0)], ['Skies', 1 + .25 * (over < 0 ? over * (1 - Math.min(1, 3 * a.u[11] / Math.max(1, n))) : over)], ['Ground', (1 + ground) * rough * (home ? HOLD[t.t] || 1 : 1)], ['Crowding', n > w ? (w + (n - w) * .4) / n : 1], ['Landing', a.sea ? perk(c, 'tidal') ? 1 : Math.min(1.2, .6 * (1 + trait(m, 'sea')) + .4 * bridged) : 1], ['Weather', sky], ['World roots', t.t === 6 && perk(c, 'roots') ? 1.3 : 1],
  ];
}
const strength = (W, a, foe = -1, t = W.sys[a.p].tiles[a.at]) => factors(W, a, foe, t).reduce((x, f) => x * f[1], armyPower(W, a));
// How much of the harm aimed at an army reaches it.
function harm(W, a, t) { const c = W.civs[a.o], home = t.o === a.o || (t.o >= 0 && W.st[a.o][t.o] >= PACT); return (a.ta === undefined ? 1 : a.ck > 0 ? Math.max(1, TACTICS[a.ta].take) : TACTICS[a.ta].take) * geared(c, a.u, 'take') * (1 - Math.min(.6, champ(a, 'take') + honour(a, 'take'))) * (home ? (1 - .3 * (a.en || 0)) * (1 - .25 * a.u[9] / Math.max(1, line(a.u))) : 1); }
// Ship modules: the product of one number over a class's three slots.
const fit = (c, k, key) => c.sh[k] ? c.sh[k].reduce((x, m, s) => x * (MODULES[s][m][key] || 1), 1) : 1;
const fleetPower = (W, f) => { if (f.o < 0) return fleetValue(f.s); const c = W.civs[f.o], m = leader(c, 'f', f.id); return sum(f.s.map((n, k) => n * SHIPS[k].v * Math.sqrt(fit(c, k, 'dmg') * fit(c, k, 'hp') * fit(c, k, 'range') * fit(c, k, 'speed') ** .5))) * fleetTech(W, f.o) * (1 + trait(m, 'gdmg')); };
const limit = c => Math.floor((4 + Math.sqrt(c.pop) * 1.7 + (c.s ? (c.s.b.barracks + c.s.b.clinic + c.s.b.crypt) * 1.5 : 0)) * (1 + mod(c, 'mp')));
const fleetTech = (W, o) => o < 0 ? 1 : 1.2 ** Math.max(0, W.civs[o].age - 7);
// Counted once a second and world: most of the galaxy asks this all the time.
const guns = new WeakMap(), batteries = (W, p) => { const now = W.n >> 2; let g = guns.get(W); if (!g || g.now !== now) guns.set(W, g = { now, at: new Map() }); if (!g.at.has(p)) g.at.set(p, countGuns(W, p)); return g.at.get(p); };
const countGuns = (W, p) => { const l = {}; if (W.sys[p].o < 0) return l; for (const t of W.sys[p].tiles) if (t.b === 'battery' && !t.j && t.o >= 0) l[t.o] = (l[t.o] || 0) + 1; return l; };
const cargoCap = (W, f) => sum(f.s.map((n, k) => Math.ceil(n) * SHIPS[k].cap * (f.o < 0 ? 1 : fit(W.civs[f.o], k, 'cap'))));
const builders = c => 2 + Math.floor(c.age / 2) + mod(c, 'build') + Math.floor((c.s ? c.s.tiles : 1) / 25);
const met = (W, a, b) => a !== b && !W.civs[a].dead && !W.civs[b].dead && (W.civs[a].home === W.civs[b].home || (W.civs[a].age >= 8 && W.civs[b].age >= 8));
const scale = (c, k) => Object.fromEntries(Object.entries(c).map(([r, n]) => [r, Math.max(1, Math.round(n * k))]));
const has = (c, cost) => Object.entries(cost).every(([k, n]) => c.r[k] >= n);
const pay = (c, cost) => { if (!has(c, cost)) return false; for (const k in cost) c.r[k] -= cost[k]; return true; };
const give = (c, g, k = 1) => { for (const r in g) c.r[r] = Math.max(0, c.r[r] + g[r] * (r === 'inf' || r === 'ae' ? Math.min(1, k) : k)); }; // influence never inflates
const unitCost = (c, u) => { const o = {}; u.forEach((n, k) => { if (n) { const g = UNITS[k].line ? c.gr[UNITS[k].g].reduce((x, m, s) => x * (GEAR[s].o[m].cost || 1), 1) : 1; for (const r in UNITS[k].c) o[r] = (o[r] || 0) + UNITS[k].c[r] * n * g; } }); return scale(o, COST(c.age) * 2.2); };
const unitTime = u => sum(u.map((n, k) => n * UNITS[k].s)) * .7;
const shipCost = (c, k) => scale(SHIPS[k].c, COST(c.age) / 2.2 * fit(c, k, 'cost'));
const ip = (c, n) => Math.round(n * (1 + c.age * .3) * (1 + (c.s ? c.s.tiles : 1) / 50)); // acts of state cost more in larger times and larger realms
const slots = c => Math.min(12, 3 + c.age); // line units one division may hold
const buildCost = (c, b) => scale(BUILD[b].c, COST(c.age) * bulk(c) * Math.max(.4, 1 + mod(c, 'cost')));
const upCost = (c, t) => scale({ fo: 25 * t.l, ma: 22 * t.l, cr: 12 * t.l }, COST(c.age) * bulk(c) * Math.max(.4, 1 + mod(c, 'cost')));
const claimCost = (c, t, colony) => scale(colony ? { fo: 50, ma: 50, cr: 40 } : { fo: 10 + c.s.tiles, cr: 3 + .7 * c.s.tiles }, COST(c.age) * .8 * (1 + (c.s.tiles / (14 + c.age * 13)) ** 2) * (t.t ? 1 : 1.4) * (1 + (c.ox || 0) * .03) * Math.max(.3, 1 + mod(c, 'claim')));
const ageCost = c => scale({ cr: 45 + c.age * 9, fo: 40 }, COST(c.age));
const store = c => Math.round((160 + c.s.tiles * 3 + c.s.b.market * 15 + c.s.b.granary * 40) * COST(c.age)); // more than this spoils
const wonderCost = k => scale({ ma: 34, cr: 26, ...(WONDERS[k].age >= 6 && { en: 16 }), ...(WONDERS[k].age >= 8 && { ex: 6 }) }, COST(WONDERS[k].age) * (WONDERS[k].win ? 9 : WONDERS[k].gate ? 3 : 1));
const rateOf = c => 2 + (mod(c, 'trade') ? 0 : 1); // resources given per one received
const techDone = (c, age) => c.tech.filter(t => TECH[t].age === age).length;
const canAge = c => c.age < 10 && techDone(c, c.age) >= 4 && (!WONDERS[c.age].gate || c.won.includes(c.age));
function kardashev(c) {
  const lo = AGES[c.age].k, hi = c.age < 10 ? AGES[c.age + 1].k : 3, w = WONDERS[c.age], st = c.won.includes(c.age) ? 1 : c.wo && c.wo.k === c.age ? c.wo.st / w.st : 0;
  const d = Math.min(1, techDone(c, c.age) / 5); return lo + (hi - lo) * (w.gate || w.win ? .5 * d + .5 * st : d * .98);
}
const shopName = (b, t, age) => b === 'work' ? TERR[t.t].w : BUILD[b].n[era(age)];

// One pass over every territory: who holds what, and what each civilisation earns a second.
const lively = new WeakMap(), stir = (W, p) => lively.get(W)?.add(p);
function census(W) {
  for (const c of W.civs) c.s = { tiles: 0, lv: 0, l2: 0, l3: 0, work: 0, b: Object.fromEntries(Object.keys(BUILD).map(b => [b, 0])), air: {}, rs: 0, ley: 0, forest: 0, el: {}, worlds: 0, jobs: 0, army: 0, power: 0, fleet: 0, y: { fo: 0, ma: 0, cr: 0, en: 0, ex: 0, sci: 0, inf: 0, ae: 0 } };
  for (const c of W.civs) Object.defineProperty(c.s, 'at', { value: new Map(), enumerable: false }); // world -> own territories; rebuilt every second, never saved or sent
  // Worlds where nobody lives, builds or fights are only looked over now and then.
  let live = lively.get(W); if (!live || Math.abs(W.n - live.full) >= 32) { lively.set(W, live = new Set(W.sys.keys())); live.full = W.n; } for (const a of W.armies) live.add(a.p);
  for (const p of [...live].sort((a, b) => a - b)) {
    const s = W.sys[p], n = {}; if (!s.tiles.length) { live.delete(p); continue; } let work = !!s.home;
    for (let i = 0; i < s.tiles.length; i++) {
      const t = s.tiles[i];
      if (t.j && t.j.o >= 0) { W.civs[t.j.o].s.jobs++; work = true; }
      if (t.o < 0) continue;
      const c = W.civs[t.o], q = c.s, l = q.at.get(p); l ? l.push(i) : q.at.set(p, [i]); n[t.o] = (n[t.o] || 0) + 1;
      q.tiles++; q.lv += t.l; if (t.l >= 2) q.l2++; if (t.l >= 3) q.l3++;
      if (t.b === 'work') q.work++; else if (t.b) q.b[t.b]++; if (t.ly) q.ley++; if (t.t === 6) q.forest++; if (t.e) q.el[t.e] = (q.el[t.e] || 0) + 1; if (t.b === 'air' || t.b === 'aerie') q.air[p] = (q.air[p] || 0) + 1; if (t.rs) q.rs += t.rs;
      const y = tileYield(c, t, NEAR[t.b] ? nearby(s, i) : 0); for (const k in y) q.y[k] += y[k];
    }
    let top = WILD; for (const o in n) if (top === WILD || n[o] > n[top]) top = +o; s.o = top; if (top === WILD && !work && !W.armies.some(a => a.p === p)) live.delete(p);
    for (const o in n) W.civs[o].s.worlds++;
  }
  for (const a of W.armies) { const q = W.civs[a.o].s; q.army += sum(a.u); q.power += armyPower(W, a); }
  for (const f of W.fleets) if (f.o >= 0) W.civs[f.o].s.fleet += fleetValue(f.s);
  for (const c of W.civs) {
    const y = c.s.y, up = k => Math.max(.2, 1 + mod(c, k)) * (.8 + c.sb * .004), ai = boost(W, c), run = ai * (1 - girth(c)), A = OUT(c.age), units = c.s.army + c.s.fleet / 12; c.s.power = c.s.power || 0;
    c.s.cap = (8 + c.s.lv * 3.5) * (1 + c.age * .1);
    c.rate = {
      fo: y.fo * up('fo') * run * (1 - W.wint) - c.pop * .017 * A - (perk(c, 'nofood') ? 0 : units * .02 * A), ma: (y.ma + .25 * A) * up('ma') * run + upkeep(c, 'ma').reduce((x, u) => x + u[1], 0), cr: (y.cr + c.pop * .011 * A) * up('cr') * run + upkeep(c, 'cr').reduce((x, u) => x + u[1], 0),
      en: c.age < 5 ? 0 : (y.en + .1 * A) * up('en') * run, ex: c.age < 7 && !perk(c, 'prism') ? 0 : (y.ex + .03 * A) * up('ex') * run, inf: (y.inf + .12) * up('inf') * run, sci: (y.sci + c.pop * .008 * A + .05) * up('sci') * run, ae: (y.ae ** .6 * .5 + .05) * up('ae'),
    };
    c.k = +kardashev(c).toFixed(3);
  }
}
// Neighbouring ground a building likes, counted.
const nearby = (s, i) => { const like = NEAR[s.tiles[i].b]; let n = 0; for (const j of sphere(s.f).nb[i]) if (like.includes(s.tiles[j].t) || s.tiles[j].ly) n++; return n; };
function tileYield(c, t, by = 0) {
  const y = {}, A = OUT(c.age), k = .1 * (.5 + t.l * .5) * (t.b === 'work' ? 2 : 1) * A, add = (r, v) => y[r] = (y[r] || 0) + v;
  for (const r in TERR[t.t].y) {
    const v = TERR[t.t].y[r];
    // Oil and crystals mean little before their age: they trade as curios.
    if ((r === 'en' && c.age < 5) || (r === 'ex' && c.age < 7 && !perk(c, 'prism'))) add('ma', v * k * .5); else add(r, r === 'inf' ? v * .08 * t.l : v * k);
  }
  add('cr', .05 * t.l * A);
  if (t.ly) add('ae', .05); if (t.t === 4) add('ae', .012);
  const like = 1 + by * .15; if (t.b === 'market') add('cr', .45 * A * like * (t.ly && perk(c, 'leymarket') ? 3 : 1)); if (t.b === 'school') add('sci', .32 * A * like); if (t.b === 'temple') { add('inf', .1 * like); add('ae', .015); } if (t.b === 'shop') add('ma', .06 * by * A);
  const B = BUILD[t.b]; if (B && B.y) for (const q in B.y) add(q, B.y[q] * like * (q === 'inf' || q === 'ae' ? 1 : A) * (t.b === 'tower' && t.ly ? 2 : 1));
  if (t.e) { const k = t.e === 'frost' && perk(c, 'frostborn') ? 1 : t.e === 'shade' && perk(c, 'undertow') ? 2 : (t.e === 'rain' || t.e === 'storm') && perk(c, 'rainmaker') ? 1.5 : ELEM[t.e].y; for (const q in y) y[q] *= k; }
  if (t.ra) for (const q in y) y[q] *= .25;
  if (t.rs) for (const q in y) y[q] *= 1 - t.rs * (1 - OCCUPY[c.pol[OCCUPIED]].y);
  return y;
}
function msg(W, c, x, k = 'info', at) { if (c && c.who) { c.msg.push({ id: W.id++, x, k, ...at }); if (c.msg.length > 14) c.msg.shift(); } }
const tell = (W, x, k, at) => { W.tale.push([Math.round(W.t), x]); if (W.tale.length > 160) W.tale.shift(); W.civs.forEach(c => msg(W, c, x, k, at)); };
const boom = (W, k, d) => { W.fx.push({ id: W.id++, k, t: W.t, ...d }); };

// ---- Territory ----
function flip(W, p, i, o, force, quiet) {
  const s = W.sys[p], t = s.tiles[i], old = t.o, c = W.civs[o]; stir(W, p);
  if (force && !quiet) deed(W, c, 'conquer'); else if (!force && !quiet) deed(W, c, 'claim', .5);
  if (t.lr !== undefined) { delete t.lr; relic(W, c); give(c, { cr: 60 }, COST(c.age)); }
  if (t.mi !== undefined) { const m = W.mn[t.mi]; delete t.mi; if (!m.gone && --m.sz <= 0) m.gone = 1; }
  if (force) { t.l = Math.max(1, t.l - 1); if ((t.b === 'yard' || t.b === 'silo' || t.b === 'battery') && Math.random() < .5) t.b = null; if (!quiet) c.conq++; c.ox = Math.min(60, (c.ox || 0) + (old === NATIVE ? .4 : 1)); } else t.l = 1;
  delete t.g0; Object.assign(t, { o, j: null, cp: 0, cut: 0 });
  if (t.cu === undefined || t.cu < 0) t.cu = o; t.rs = t.cu === o ? 0 : old === NATIVE ? .2 : .9;
  t.g = garrison(W, t) * .4;
  if (old === NATIVE && !quiet) { give(c, { fo: 15, cr: 12, inf: 4 }, COST(c.age)); msg(W, c, 'The tribe of this land joins you.', 'good', { p, i }); }
  boom(W, 'flip', { p, i, o }); if (force && !quiet) mile(W, c, 'ground', `${placeName(W, p, i)} is yours`, { p, i }); if (p !== c.home && !(old >= 0)) { mile(W, c, 'colony', `The first colony, on ${s.n}`, { p, i }); if (!c.ch?.charter) c.nx = ['charter', W.t + 4]; }
  if (old < 0) return;
  const d = W.civs[old]; W.op[old][o] -= 6; W.score[o][old] += 3 + t.l; if (d.home === p && d.cap === i) { W.score[o][old] += 30; d.lost = 1; remind(W, d, 'sacked', o, FACTIONS[d.f].cap); { const m = leader(c, 'p', p); if (m) chron(W, m, 'take', { p, i, f: old, x: FACTIONS[d.f].cap }); } mile(W, c, 'capital', `${FACTIONS[d.f].cap} has fallen to you`, { p, i }); if (d.rel.length) { const x = pick(d.rel); d.rel = d.rel.filter(r => r !== x); recalc(W, d); relic(W, c, x); } }
  // The first loss is news at once; the rest of a rout comes as one line every twenty seconds, from life().
  if (!quiet) { const T = d.tk; if (T && T.o === o && W.t - T.t < 20) { T.n++; T.p = p; T.i = i; } else { d.tk = { o, t: W.t, n: 0, p, i }; msg(W, d, `${c.n} has taken ${placeName(W, p, i)}.`, 'bad', { p, i }); } }
  if (d.home === p && d.cap === i) {
    let best = null; W.sys.forEach((q, a) => q.tiles.forEach((u, b) => { if (u.o === old && (!best || u.l > best[2])) best = [a, b, u.l]; }));
    if (best) { [d.home, d.cap] = best; msg(W, d, `Your capital has fallen. The government flees to ${W.sys[d.home].n}.`, 'bad', { p: d.home, i: d.cap }); tell(W, `${c.n} has taken the capital of ${d.n}.`, 'info', { p, i }); }
    else fall(W, d, o);
  }
}
// Larger times move larger borders: taking one place brings the open country around it.
function spill(W, p, i, o, force) {
  const s = W.sys[p], S = sphere(s.f), c = W.civs[o]; let n = s.f < 5 ? 0 : Math.floor(c.age * (force === null ? .7 : .4));
  for (const j of shuffle([...S.nb[i]])) { const t = s.tiles[j]; if (n <= 0) break; if (force === null ? t.o === WILD && t.t && !t.j : t.o === force && t.l === 1 && t.b !== 'fort' && !t.j && !W.armies.some(a => a.p === p && a.at === j && a.o === force) && !(force >= 0 && W.civs[force].home === p && W.civs[force].cap === j)) { flip(W, p, j, o, force !== null, true); n--; } }
}
function fall(W, d, by) {
  const old = d.i; d.dead = true; d.q = []; d.wo = null; d.lord = null; d.plan = {}; W.armies = W.armies.filter(a => a.o !== old); W.fleets.forEach(f => { if (f.o === old) { f.o = WILD; f.path = []; f.c = force(); } });
  for (const c of W.civs) if (c.lord === old) free(W, c); W.conf = W.conf.filter(f => f.d !== old && f.w !== old);
  W.sys.forEach(q => q.tiles.forEach(u => { if (u.j && u.j.o === old) u.j = null; }));
  tell(W, `${d.n} is no more. Its last city fell to ${W.civs[by].n}.`, 'info'); census(W); crown(W);
}
// One people rules when every other is gone or kneels.
function crown(W) { const l = W.civs.filter(c => !c.dead && c.lord === null); if (l.length === 1 && !W.over) W.over = { c: l[0].i, k: 'conquest' }; }
const besieged = (W, p, i, o) => W.armies.some(a => a.p === p && a.at === i && hostile(W, a.o, o));
const orbitClear = (W, p, o) => W.fleets.some(f => f.o === o && f.at === p && !f.g) && !W.fleets.some(f => f.at === p && !f.g && hostile(W, f.o, o)) && !Object.keys(batteries(W, p)).some(e => hostile(W, +e, o));
// A conquered people is not gone while its land remembers it (t.cu): where the conqueror loses his grip, it stands up again.
function returns(W) {
  for (const d of W.civs) {
    if (!d.dead || d.who || Math.random() > .12) continue; const at = new Map(); for (const p of lively.get(W)) W.sys[p].tiles.forEach((t, i) => { if (t.cu === d.i && t.o >= 0 && t.o !== d.i && t.rs > 0) { const k = t.o + '.' + p; at.has(k) ? at.get(k).push(i) : at.set(k, [i]); } });
    for (const [k, l] of at) { const [o, p] = k.split('.').map(Number), c = W.civs[o], s = W.sys[p], land = l.filter(i => !(c.home === p && c.cap === i) && !W.armies.some(a => a.p === p && a.at === i)); if (land.length < 5 || c.sb > 42) continue;
      Object.assign(d, { dead: false, lord: null, home: p, cap: land.sort((a, b) => s.tiles[b].l - s.tiles[a].l)[0], age: Math.max(d.age, c.age - 1), pop: land.length * 4, q: [], wo: null, plan: {}, offers: [], sb: 60, ws: 80, ww: 0, mp: 6, ox: 0, base: land.length, lost: 0, fell: 0, ai: true }); for (const i of land) Object.assign(s.tiles[i], { o: d.i, j: null, rs: 0, cp: 0, g: 12 * OUT(d.age) });
      for (let a = 0; a <= d.age; a++) if (!d.deck[a]) deal(W, d, a); crownFace(W, d); d.cm = []; census(W); recalc(W, d); commander(W, d); for (let n = 0; n < 2; n++) muster(W, d, [3 + d.age, 1, 1]); setWar(W, d.i, o); W.truce[d.i].fill(0); d.seen = [...new Set([p, ...d.seen])];
      tell(W, `${d.n} has raised its old flag on ${s.n}. ${land.length} territories of ${c.n} answer to it.`, 'info', { p, i: d.cap }); msg(W, c, 'A people you conquered has risen. They remembered longer than you did.', 'bad', { p, i: d.cap }); break; }
  }
}
// Why a territory cannot be claimed, or null when it can. colony: reached from orbit rather than by land.
function claimable(W, c, p, i) {
  const s = W.sys[p], t = s.tiles[i];
  if (t.o !== WILD || t.j) return { no: 'taken' };
  if (!t.t && c.age < 2 && !perk(c, 'skiff')) return { no: 'Needs the Iron Age' };
  if (sphere(s.f).nb[i].some(j => s.tiles[j].o === c.i)) return { colony: false };
  return orbitClear(W, p, c.i) ? { colony: true } : { no: 'Too far from your land' };
}

// ---- Movement ----
function landPath(W, a, to) {
  const s = W.sys[a.p], S = sphere(s.f), c = W.civs[a.o], cost = new Map([[a.at, 0]]), from = new Map(), open = [a.at];
  while (open.length) {
    let bi = 0; for (let k = 1; k < open.length; k++) if (cost.get(open[k]) < cost.get(open[bi])) bi = k;
    const u = open.splice(bi, 1)[0]; if (u === to) break;
    for (const v of S.nb[u]) {
      const t = s.tiles[v];
      if ((!t.t && c.age < 2 && t.e !== 'frost' && !perk(c, 'skiff')) || (t.o >= 0 && t.o !== a.o && !mayPass(W, a.o, t.o))) continue;
      const n = cost.get(u) + 1 + (t.t === 2 ? .5 : 0) + (t.o !== WILD && hostile(W, t.o, a.o) && v !== to ? 5 : 0);
      if (n < (cost.get(v) ?? 1e9)) { if (!cost.has(v)) open.push(v); cost.set(v, n); from.set(v, u); }
    }
  }
  if (!from.has(to)) return null;
  const path = []; for (let u = to; u !== a.at; u = from.get(u)) path.unshift(u);
  return path;
}
function lanePath(W, a, b) {
  const from = new Map([[a, a]]), q = [a];
  for (const u of q) { if (u === b) break; for (const v of W.sys[u].links) if (!from.has(v)) { from.set(v, u); q.push(v); } }
  if (!from.has(b)) return null;
  const path = []; for (let u = b; u !== a; u = from.get(u)) path.unshift(u);
  return path;
}
const laneTime = (W, a, b) => 3 + Math.hypot(W.sys[a].x - W.sys[b].x, W.sys[a].y - W.sys[b].y) * .45;

// ---- War ----
// How much better one mix of kinds fares against another, from the kinds each beats.
function edge(a, b, list) {
  const A = sum(a.map((n, k) => n * list[k].v)) || 1, B = sum(b.map((n, k) => n * list[k].v)) || 1;
  return 1 + sum(a.map((n, k) => list[k].beats < 0 ? 0 : .8 * n * list[k].v / A * (b[list[k].beats] || 0) * list[list[k].beats].v / B));
}
const hurt = (u, value, dmg) => { const k = Math.max(0, 1 - dmg / Math.max(.01, value)); for (let i = 0; i < u.length; i++) u[i] = u[i] * k < .08 ? 0 : u[i] * k; };
const HOLDFOR = 4; // seconds an army must stand on taken ground before it changes hands
function landWar(W, dt) {
  const at = new Map();
  for (const a of W.armies) { a.f = 0; const k = a.p * 4096 + a.at; at.has(k) ? at.get(k).push(a) : at.set(k, [a]); }
  for (const [key, list] of at) {
    const p = Math.floor(key / 4096), i = key % 4096, t = W.sys[p].tiles[i], foes = list.map(a => list.filter(b => hostile(W, a.o, b.o))), holds = t.o !== WILD ? list.filter(a => hostile(W, a.o, t.o)) : [];
    if (!holds.length && !foes.some(f => f.length)) continue;
    const nb = sphere(W.sys[p].f).nb[i], busy = list.map((a, x) => foes[x].length || holds.includes(a));
    list.forEach((a, x) => { if (!busy[x]) return; a.f = 1; a.up = !foes[x].length || a.or > Math.max(...foes[x].map(b => b.or)) + .1 ? 1 : 0; a.sd = foes[x].some(b => champ(b, 'eyes') > .5) ? 1 : new Set(list.filter(b => !hostile(W, a.o, b.o)).map(b => b.fr ?? b.at)).size; tactics(W, a, foes[x], t, dt); });
    list.forEach((a, x) => { if (busy[x]) a.ck = outwit(a, foes[x]); });
    const power = list.map((a, x) => strength(W, a, foes[x][0] ? foes[x][0].o : t.o, t)), dmg = list.map(() => 0);
    // Four to one is no battle: it is over quickly, costs the stronger little, and needs nobody's orders (a.ez: 1 when it is won, -1 when it is lost).
    const side = list.map((a, x) => busy[x] ? sum(list.map((b, y) => busy[y] && !hostile(W, a.o, b.o) ? power[y] : 0)) + (t.o !== WILD && !hostile(W, a.o, t.o) ? t.g : 0) : 0), odds = list.map((a, x) => busy[x] ? side[x] / Math.max(.01, Math.max(0, ...foes[x].map(b => side[list.indexOf(b)])) || (holds.includes(a) ? t.g : 0)) : 1);
    list.forEach((a, x) => { if (busy[x]) a.ez = odds[x] > 4 ? 1 : odds[x] < .25 ? -1 : 0; });
    // Guns at rest next door join in.
    for (const j of nb) for (const b of at.get(p * 4096 + j) || []) if (b.u[2] && !b.path.length && !b.f) { const x = list.findIndex((a, x) => a.o === b.o && busy[x]); if (x >= 0) power[x] += strength(W, b, -1, t) * .3 * share(b.u, 2); }
    list.forEach((a, x) => {
      if (!foes[x].length) return;
      const tot = sum(foes[x].map(b => armyPower(W, b)));
      for (const b of foes[x]) { const c = W.civs[b.o]; dmg[list.indexOf(b)] += power[x] * .05 * dt * edge(a.u, b.u, UNITS) * armyPower(W, b) / tot / (b.o === t.o ? 1.25 * (1 + mod(c, 'gdef') + trait(leader(c, 'p', p), 'gdef')) : 1); }
    });
    const guard = list.some(a => !hostile(W, a.o, t.o) && holds.some(h => hostile(W, a.o, h.o)));
    for (const a of holds) {
      const x = list.indexOf(a), c = W.civs[a.o];
      if (t.g > 0) dmg[x] += t.g * .05 * dt / holds.length;
      if (guard) continue;
      if (t.g > 0) t.g -= power[x] * (a.ez > 0 ? 2 : 1) * .055 * dt * (orbitClear(W, p, a.o) ? 1.35 : 1) * (TACTICS[a.ta].wall || 1) * geared(c, a.u, 'wall') * (1 + mod(c, 'siege') + trait(leader(c, 'p', p), 'siege') + .6 * backing(a, 3) + champ(a, 'wall') + honour(a, 'wall') + (line(a.u) ? .4 * a.u[2] / line(a.u) : 0));
      else if (!foes[x].length && (t.cp = (t.cp || 0) + dt) > HOLDFOR) { const was = t.o; won(W, a, [], t); flip(W, p, i, a.o, true); if (was >= 0) c.bad += .12; if (was >= 0 && !W.civs[was].dead) spill(W, p, i, a.o, was); break; }
    }
    if (t.g < 0) t.g = 0;
    list.forEach((a, x) => {
      const c = W.civs[a.o], mass = armyPower(W, a), T = TACTICS[a.ta]; if (T && T.flee && W.t - a.tb > 7 && !a.ret && a.or > .06) a.or = .05; if (!dmg[x]) return;
      // Broken armies fall back; those with nowhere to go fight on and pay double.
      dmg[x] *= harm(W, a, t) * (a.ez > 0 ? .5 : a.ez < 0 ? 2.5 : 1); a.by = foes[x][0] ? foes[x][0].o : t.o; a.en = Math.max(0, (a.en || 0) - dt * .01);
      const loss = dmg[x] / Math.max(.01, mass); a.or = Math.max(0, a.or - loss * 2.1 * (T?.org ?? 1) * (1 - Math.min(.7, champ(a, 'org') + honour(a, 'org'))) * (1 + Math.max(0, ...foes[x].map(b => champ(b, 'sap')))) / geared(c, a.u, 'org') / (1 + mod(c, 'org') + trait(leader(c, 'p', p), 'org'))); a.xp = Math.min(1, a.xp + loss * .12 * (1 + mod(c, 'xp'))); c.ax += loss * 1.5 * (1 + mod(c, 'xp'));
      if (a.or < .06 && !a.ag && champ(a, 'again') > .5) { a.or = .7; a.ag = 1; }
      const way = a.or < .06 && !a.ret ? nb.find(j => { const u = W.sys[p].tiles[j]; return (u.o === a.o || (u.o >= 0 && W.st[a.o][u.o] >= PACT)) && !W.armies.some(b => b.p === p && b.at === j && hostile(W, b.o, a.o)); }) : undefined;
      if (way !== undefined) { a.path = [way]; a.g = 0; a.ret = 1; if (a.sea) a.sea = 0; msg(W, c, `${a.n || 'An army'} falls back on ${W.sys[p].n}.`, 'bad', { p, i: way }); for (const b of foes[x]) won(W, b, [a], t); if (a.by >= 0 && !T?.flee) clash(W, a.o, a.by, p, i, false); }
      const real = dmg[x] * (perk(c, 'hive') ? .8 : 1) * (a.or < .06 && !a.ret && T?.org !== 0 ? 2 : 1) * (1 - .35 * backing(a, 4)), was = sum(a.u); hurt(a.u, mass, real);
      const gone = was - sum(a.u); c.ww += gone * .25; c.dead_ = (c.dead_ || 0) + gone; mourn(W, p, i, gone, foes[x].map(b => b.o)); for (const b of foes[x]) { W.score[b.o][a.o] += gone / foes[x].length * .5; b.k = (b.k || 0) + gone / foes[x].length; const r = champ(b, 'raise'), l = champ(b, 'loot'); if (r && W.civs[b.o].s.army < limit(W.civs[b.o]) * 1.5) b.u[0] += gone * r / foes[x].length; if (l) W.civs[b.o].r.cr += gone * l * 8 * COST(W.civs[b.o].age) / foes[x].length; } if (t.o >= 0 && hostile(W, t.o, a.o)) W.score[t.o][a.o] += gone * .3;
      const m = leader(c, 'p', p); if (m) drillUp(W, c, m, loss * 6);
    });
  }
  W.armies = W.armies.filter(a => { if (line(a.u) > .15) return true; const c = W.civs[a.o]; if (perk(c, 'rewind') && !a.re) { c.back = [...(c.back || []), Math.max(2, c.age)]; } msg(W, c, `${a.n || 'An army'} was destroyed on ${W.sys[a.p].n}.`, 'bad', { p: a.p, i: a.at }); boom(W, 'dead', { p: a.p, i: a.at, o: a.o }); if (a.by >= 0) clash(W, a.o, a.by, a.p, a.at, true); return false; });
}
// Steps a second of an army entering territory t, and the seconds left on its road. Fleets likewise, over a lane from a to b.
const stride = (W, a, t) => { const c = W.civs[a.o]; return (1 + mod(c, 'speed') + trait(leader(c, 'p', a.p), 'speed') + .15 * backing(a, 5) + champ(a, 'speed') + .2 * share(a.u, 0) * (a.u[8] > a.u[0] + a.u[9] ? 1 : 0)) * geared(c, a.u, 'speed') * (a.da > W.t ? 2 : 1) * (.6 + .4 * a.su) * Math.max(1, W.sys[a.p].f / 4.5) * (t.e === 'frost' ? perk(c, 'frostborn') ? 1 : t.o >= 0 && perk(W.civs[t.o], 'frostborn') ? .3 : .6 : 1) / ((t.t === 2 ? geared(c, a.u, 'rough') > 1.5 ? 2.8 : 4.2 : t.t === 0 ? perk(c, 'tidal') ? 2.4 : 3.4 : 2.8) * (a.u[0] + a.u[2] < .5 ? .7 : 1)); };
const marchTime = (W, a, path = a.path) => path.length ? sum(path.map((i, k) => (k || path !== a.path ? 1 : 1 - a.g) / stride(W, a, W.sys[a.p].tiles[i]))) : null;
const cruise = (W, f, a, b) => Math.max(1, Math.sqrt(W.sys.length / 60)) * (f.o < 0 ? .6 : (1 + mod(W.civs[f.o], 'speed') + trait(leader(W.civs[f.o], 'f', f.id), 'speed')) * Math.min(...f.s.map((n, k) => n > 0 ? fit(W.civs[f.o], k, 'speed') : 9))) / laneTime(W, a, b);
const flightTime = (W, f) => f.path.length ? sum(f.path.map((b, k) => (k ? 1 : 1 - f.g) / cruise(W, f, k ? f.path[k - 1] : f.at, b))) : null;
function march(W, dt) {
  for (const a of W.armies) {
    if (!a.path.length || (a.f && !a.ret)) continue;
    const c = W.civs[a.o], t = W.sys[a.p].tiles[a.path[0]];
    if (t.o >= 0 && t.o !== a.o && !mayPass(W, a.o, t.o)) { a.path = []; a.g = 0; continue; } a.en = 0;
    a.g += dt * stride(W, a, t);
    if (a.g >= 1) { a.sea = t.t && !W.sys[a.p].tiles[a.at].t && hostile(W, a.o, t.o) ? 1 : 0; a.fr = a.at; a.at = a.path.shift(); a.g = 0; a.ret = 0; }
  }
  // Idle armies standing together become one.
  const seen = new Map();
  W.armies = W.armies.filter(a => {
    if (a.path.length) return true;
    const k = a.p + '.' + a.at + '.' + a.o + '.' + (a.pl ? 1 : 0) + '.' + (a.s ?? ''), b = seen.get(k);
    if (!b) { seen.set(k, a); return true; }
    const x = sum(a.u) / (sum(a.u) + sum(b.u)); for (const q of ['or', 'su', 'xp']) b[q] += (a[q] - b[q]) * x; if (x > .5 && a.n) { b.n = a.n; b.h = a.h; b.w = a.w; } b.k = (b.k || 0) + (a.k || 0); b.en = Math.min(b.en || 0, a.en || 0); if (a.full && b.full) b.full = b.full.map((n, i) => n + a.full[i]);
    b.u = b.u.map((n, i) => n + a.u[i]); return false;
  });
}
function spaceWar(W, dt) {
  const at = new Map();
  for (const f of W.fleets) { f.f = 0; if (!f.g) at.has(f.at) ? at.get(f.at).push(f) : at.set(f.at, [f]); }
  for (const [p, list] of at) {
    const bat = batteries(W, p), dmg = list.map(() => 0);
    list.forEach((a, x) => {
      const foes = list.filter(b => hostile(W, a.o, b.o)), A = fleetPower(W, a) * (1 + (a.o < 0 ? 0 : mod(W.civs[a.o], 'dmg')));
      const forts = Object.keys(bat).map(Number).filter(o => a.o < 0 ? false : hostile(W, a.o, o));
      if (!foes.length && !forts.length) return;
      a.f = 1;
      for (const o of forts) dmg[x] += bat[o] * SHIPS[6].v * fleetTech(W, o) * .035 * dt;
      if (foes.length) { const tot = sum(foes.map(b => fleetValue(b.s))) || 1; for (const b of foes) dmg[list.indexOf(b)] += A * .035 * dt * edge(a.s, b.s, SHIPS) * fleetValue(b.s) / tot; }
      else if (Math.random() < A * .035 * dt / (SHIPS[6].v * fleetTech(W, forts[0]))) { const s = W.sys[p], i = s.tiles.findIndex(t => t.b === 'battery' && t.o === forts[0]); if (i >= 0) { s.tiles[i].b = null; boom(W, 'nuke', { p, i }); } }
    });
    list.forEach((f, x) => { if (!dmg[x]) return; if (f.o >= 0) { const c = W.civs[f.o], m = leader(c, 'f', f.id); if (m) drillUp(W, c, m, dt * .05); } hurt(f.s, fleetValue(f.s) * fleetTech(W, f.o) * (1 + (f.o < 0 ? 0 : mod(W.civs[f.o], 'hp') + trait(leader(W.civs[f.o], 'f', f.id), 'gdef'))), dmg[x]); });
  }
  W.fleets = W.fleets.filter(f => { if (sum(f.s) > .15) return true; if (f.o >= 0) msg(W, W.civs[f.o], `A fleet was lost at ${W.sys[f.at].n}.`, 'bad', { p: f.at }); return false; });
}
function sail(W, dt) {
  for (const f of W.fleets) {
    if (!f.path.length || (f.f && !f.ret)) continue;
    f.g += dt * cruise(W, f, f.at, f.path[0]);
    if (f.g < 1) continue;
    f.at = f.path.shift(); f.g = 0; f.ret = 0; if (f.o < 0) continue; discover(W, f.at);
    const c = W.civs[f.o], s = W.sys[f.at];
    for (const j of [f.at, ...s.links]) if (!c.seen.includes(j)) c.seen.push(j);
    if (s.an) { s.an = false; const g = pick([{ ma: 40 }, { en: 40 }, { ex: 12 }, { cr: 50 }, { inf: 15 }]); give(c, g, COST(c.age) / 2); msg(W, c, `Survey teams found something at ${s.n}: ${Object.keys(g).map(k => RES[k].toLowerCase())}.`, 'good', { p: f.at }); }
  }
  const seen = new Map();
  W.fleets = W.fleets.filter(f => {
    if (f.path.length || f.g || f.o < 0) return true;
    const k = f.at + '.' + f.o, b = seen.get(k);
    if (!b) { seen.set(k, f); return true; }
    for (const m of W.civs[f.o].cm) if (m.at && m.at[0] === 'f' && m.at[1] === f.id) m.at = leader(W.civs[f.o], 'f', b.id) ? null : ['f', b.id];
    b.s = b.s.map((n, i) => n + f.s[i]); b.c = b.c.map((n, i) => n + f.c[i]); return false;
  });
}

// ---- The clock ----
function tick(W) {
  if (W.over) return;
  const dt = STEP; W.t += dt; W.n++; if (!W.civs[0].s?.at) census(W); // the index of who holds what is not saved
  // Land changes once a second, on a beat of its own so the work is spread out.
  if (W.n % 4 === 2) for (const p of lively.get(W)) W.sys[p].tiles.forEach((t, i) => {
    if (t.o < 0 && !t.j && !t.cp) return;
    if (t.o >= 0) { const m = garrison(W, t); if (t.g < m && !t.cp && t.e !== 'fire') t.g = Math.min(m, t.g + m * .02 * (perk(W.civs[t.o], 'hearth') ? 5 : t.e === 'bloom' ? 2 : 1)); else if (t.g > m * 1.05) t.g *= .998; }
    if (t.cp) t.cp = Math.max(0, t.cp - .25);
    const j = t.j; if (!j) return;
    if (besieged(W, p, i, j.o)) return;
    if ((j.p += 1) < j.d) return;
    t.j = null;
    if (j.k === 'claim') { if (t.o === WILD) { flip(W, p, i, j.o); spill(W, p, i, j.o, null); } }
    else if (t.o === j.o) { const c = W.civs[j.o]; if (j.k === 'up') { t.l++; deed(W, c, 'grow', .7); } else { t.b = j.b; deed(W, c, ['shop', 'temple', 'fort'].includes(j.b) ? j.b : 'build'); if (j.b === 'sanctum') deed(W, c, 'temple'); } boom(W, 'done', { p, i, o: j.o }); }
  });
  landWar(W, dt); march(W, dt); spaceWar(W, dt); sail(W, dt);
  for (const s of W.strikes) if ((s.eta -= dt) <= 0) impact(W, s);
  W.strikes = W.strikes.filter(s => s.eta > 0);
  for (const c of W.civs) if (!c.dead) produce(W, c, dt);
  if (W.n % 4 === 0) second(W); else if (W.n % 4 === 1) elements(W); else if (W.n % 4 === 3) logistics(W);
  // The counting tick stands alone; the peoples share the other three, and fronts move every other second, so no tick carries everything.
  for (const c of W.civs) if (!c.dead) { if (c.i % 3 + 1 === W.n % 4) life(W, c); if (c.i % 8 === W.n % 8) for (const p in c.plan) front(W, c, +p); }
}
function produce(W, c, dt) {
  const active = c.q.slice(0, 3), speed = c.stall > 0 ? 0 : dt * (1 + c.s.b.shop * .55 + c.s.b.foundry * .2) * Math.max(.2, 1 + mod(c, 'fac')) / Math.max(1, active.length);
  for (const l of active) {
    const T = l.k === 'u' ? c.tp[l.i] : null; if (l.k === 'u' && !T) { l.n = 0; continue; }
    if (!l.paid) { const men = T ? sum(T.u) : 0; if (men > c.mp || !pay(c, T ? unitCost(c, T.u) : shipCost(c, l.i))) continue; c.mp -= men; l.paid = 1; if (T) l.u = [...T.u]; }
    if ((l.p += speed) < (T ? unitTime(l.u) : SHIPS[l.i].s)) continue;
    l.p = 0; l.paid = 0; if (l.n > 0) l.n--;
    if (T) { W.armies.push(enlist(c, { id: W.id++, o: c.i, p: c.home, at: c.cap, path: [], g: 0, u: perk(c, 'swarm') ? l.u.map(n => n * 1.33) : l.u, or: .5, su: 1, xp: perk(c, 'veterans') ? .4 : 0, pl: c.plan[c.home] ? 1 : 0 }, T.n)); delete l.u; deed(W, c, 'train', .5); }
    else {
      const p = W.sys[l.at].tiles.some(t => t.o === c.i && t.b === 'yard') ? l.at : W.sys.findIndex(s => s.tiles.some(t => t.o === c.i && t.b === 'yard'));
      if (p < 0) { l.n = 0; continue; }
      const s = [0, 0, 0, 0, 0, 0]; s[l.i] = 1; W.fleets.push({ id: W.id++, o: c.i, at: p, path: [], g: 0, s, c: force() });
    }
  }
  c.q = c.q.filter(l => l.n !== 0);
  if (c.wo) {
    const o = c.wo, w = WONDERS[o.k];
    if (!o.paid && pay(c, wonderCost(o.k))) o.paid = 1;
    if (o.paid && c.stall <= 0 && (o.p += dt * Math.max(.4, 1 + mod(c, 'fac') * .5)) >= (w.win ? 75 * Math.min(2, W.pace) : 25)) {
      o.p = 0; o.paid = 0; o.st++;
      if (w.win) mile(W, c, 'loom', `${c.n}: stage ${o.st} of ${w.st}`, { n: o.st }); if (w.win && o.st < w.st) tell(W, `${c.n} has finished stage ${o.st} of ${w.st} of ${wonderName(c, o.k)}.`, 'bad');
      if (o.st >= w.st) finishWonder(W, c, o.k);
    }
  }
}
function finishWonder(W, c, k) {
  const w = WONDERS[k]; c.wo = null; c.won.push(k); recalc(W, c);
  mile(W, c, 'wonder', wonderName(c, k), { p: c.home, i: c.cap }); tell(W, `${c.n} completed ${wonderName(c, k)}.`, 'info', { p: c.home, i: c.cap }); boom(W, 'wonder', { p: c.home, i: c.cap, o: c.i });
  if (w.win) W.over = { c: c.i, k: 'loom', p: c.main };
  if (w.shared) return;
  W.won[k] = c.i;
  for (const d of W.civs) if (d.wo && d.wo.k === k) { give(d, wonderCost(k), d.wo.st / 2); d.wo = null; msg(W, d, `${c.n} finished ${w.n} first. Half of your materials were recovered.`, 'bad'); }
}
function impact(W, s) {
  if (s.k !== undefined) return blast(W, s); const y = W.sys[s.p], t = y.tiles[s.i]; boom(W, 'nuke', { p: s.p, i: s.i, r: .5 });
  t.g *= .1; if (t.l > 1) t.l--; t.b = null; t.j = null; deed(W, W.civs[s.o], 'strike'); touch(W, s.p, s.i, 'fire', s.o); for (const j of sphere(y.f).nb[s.i]) if (Math.random() < .5) touch(W, s.p, j, Math.random() < .6 ? 'fire' : 'rot', s.o);
  for (const a of W.armies) if (a.p === s.p) { if (a.at === s.i) a.u = a.u.map(n => n * .15); else if (sphere(y.f).nb[s.i].includes(a.at)) a.u = a.u.map(n => n * .65); }
  for (const c of W.civs) if (c.i !== s.o) W.op[c.i][s.o] -= 12;
  if (t.o >= 0) { W.op[t.o][s.o] -= 25; msg(W, W.civs[t.o], `${W.civs[s.o].n} struck a territory on ${y.n}.`, 'bad', { p: s.p, i: s.i }); }
}
function second(W) {
  census(W);
  W.fx = W.fx.filter(f => W.t - f.t < 3);
  if (W.t % 30 === 0) harvest(W);
  if (W.t % 20 === 0) for (const r of W.op) for (let i = 0; i < r.length; i++) r[i] = Math.max(-100, Math.min(100, r[i] * .985 + .15 - W.civs[i].bad * .008));
  if (W.n % 40 === 0) W.top = leading(W); tides(W); congress(W); conferences(W); crisis(W); if (W.t % 10 === 0) { endings(W); returns(W); }
  if (W.t % 30 === 0) { W.hist.push(W.civs.map(c => c.dead ? 0 : [+c.k.toFixed(2), c.s.tiles, Math.round(might(c))])); if (W.hist.length > 240) W.hist = W.hist.filter((_, i) => i % 2); }
}
// One second in the life of a people.
function life(W, c) {
  const beat = Math.floor(W.n / 4);
  const cap = store(c); let spare = 0; for (const k in c.r) { const full = k === 'ae' ? 160 + c.age * 20 : k === 'inf' ? ip(c, 160) : cap, was = c.r[k]; if (c.rate[k] < 0 || c.r[k] < full) c.r[k] = Math.max(0, Math.min(Math.max(full, c.r[k]), c.r[k] + c.rate[k])); if (k === 'inf' && c.r.inf >= full) for (const d of W.civs) if (met(W, c.i, d.i) && W.st[c.i][d.i] !== WAR) W.op[d.i][c.i] = Math.min(100, W.op[d.i][c.i] + .008); // a good name nobody is spending wins friends slowly
    if (c.rate[k] > 0 && RUN.includes(k)) spare += c.rate[k] - Math.max(0, c.r[k] - was); }
  surplus(W, c, spare / COST(c.age));
  const room = c.r.fo <= 0 && c.rate.fo < 0 ? -.012 : .012 * (1 + mod(c, 'grow')) * Math.max(-1, 1 - c.pop / c.s.cap);
  c.pop = Math.max(3, c.pop * (1 + room));
  if (!c.res && (c.autoR || c.ai)) c.res = nextTech(c);
  if (c.res) { const t = c.res; c.pr[t] = (c.pr[t] || 0) + c.rate.sci; if (c.pr[t] >= techCost(W, c, t)) { learn(W, c, t); msg(W, c, `Discovery: ${TECH[t].n}. ${fxText(TECH[t].fx)}.`, 'good'); if (c.autoR) c.res = nextTech(c); } }
  if (c.fo && ++c.fp >= FOCUS_SEC * Math.min(4, W.pace) ** .6) { const F = FOCUS[c.fo]; c.foc.push(c.fo); c.fo = null; c.fp = 0; if (F.give) give(c, F.give, COST(c.age)); if (F.do) bestow(W, c, F.do, F.n, c.home, c.cap); recalc(W, c); msg(W, c, `Focus complete: ${F.n}. ${fxText(F.fx)}.`, 'good'); }
  if (c.tmp.some(x => x.till < W.t)) { if (c.tmp.some(x => x.sleep && x.till < W.t)) for (const a of W.armies) if (a.o === c.i) a.or *= .5; c.tmp = c.tmp.filter(x => x.till >= W.t); recalc(W, c); }
  if (c.tk && W.t - c.tk.t >= 20) { const T = c.tk; c.tk = null; if (T.n) msg(W, c, `${W.civs[T.o].n} has taken ${T.n} more territor${T.n > 1 ? 'ies' : 'y'} on ${W.sys[T.p].n}.`, 'bad', { p: T.p, i: T.i }); }
  if (c.nk > 0) c.nk--; if (c.ch?.charter && c.wld !== c.s.worlds) { c.wld = c.s.worlds; recalc(W, c); }
  if (c.ev && W.t > c.ev.till) chooseEvent(W, c, 2);
  if (!c.ev && (W.t > c.evAt || (c.nx && W.t >= c.nx[1]))) { const e = c.nx ? { i: taleOf(c.nx[0]) } : nextTale(W, c); c.nx = null; if (e) { c.ev = { ...e, till: W.t + 90 }; c.evd.push(c.ev.i); c.evAt = W.t + 150 + rnd(90); if (c.ai) chooseEvent(W, c, rnd(3)); } }
  c.offers = c.offers.filter(o => o.till > W.t); if (beat % 5 === 0 || !c.adj) { borders(W, c); if (c.who) contact(W, c); } raiders(W, c); works(W, c);
  society(W, c); fate(W, c); campaign(W, c); if (c.back) { for (const n of c.back) { muster(W, c, [n, 0, 0]); W.armies[W.armies.length - 1].re = 1; } delete c.back; }
  if (c.who) W.sys.forEach((s, p) => { if (s.tiles.length && (c.s.at.has(p) || W.armies.some(a => a.p === p && a.o === c.i) || W.fleets.some(f => f.o === c.i && f.at === p && !f.g))) remember(W, c, p, sight(W, c, p)); });
  if (!c.ai) {
    if (c.del.state && beat % 6 === 0) statecraft(W, c); if (c.del.spies && beat % 6 === 3) intrigue(W, c); if (c.del.war && beat % 2 === 0) generalStaff(W, c);
    const g = GOALS[c.goal]; c.s.tech = c.tech.length; c.s.foc = c.foc.length; c.s.conq = c.conq; c.s.won = c.won.length; c.s.age = c.age; c.s.dyson = c.won.includes(9) ? 1 : 0; c.s.loom = c.won.includes(10) ? 1 : 0;
    if (g && g.v(c.s) >= g.need) { give(c, g.give, COST(c.age)); c.goal++; msg(W, c, `Goal reached: ${g.n}.`, 'good'); }
    for (const p of c.gov) if (develop(W, c, p)) tally(W, c, 'works'); steward(W, c, beat);
  }
  if (c.ai && (c.think -= 1) <= 0) { c.think = 2; try { think(W, c); } catch (e) { if (globalThis.STRICT) throw e; console.error(e); } } // one ruler's confusion must not stop the world
}
// What no longer fits into the stores is not lost: c.sp says what it goes into. c.spv is how much that has been lately, in goods of the first age.
const SURPLUS = [
  { n: 'Learning', t: 'Scholars live off what the stores cannot hold. Speeds up what you are studying.' }, { n: 'Public works', t: 'Baths, bread and statues. Up to +12 stability, and influence.' }, { n: 'Arms', t: 'Drill yards and training. Army experience and manpower.' },
  { n: 'Trade', t: 'Merchants sell what the stores cannot hold and bring back what you have least of.' },
];
const spOf = c => c.sp ?? 3;
function surplus(W, c, n) {
  c.spv = (c.spv || 0) * .95 + n * .05; if (!(n > 0)) return; const k = spOf(c); if (k === 0 && c.res) c.pr[c.res] = (c.pr[c.res] || 0) + spillOf(c, n); if (k === 1) c.r.inf += n * .012; if (k === 2) { c.ax += n * .01; c.mp = Math.min(Math.max(1, limit(c) - c.s.army), c.mp + n * .012); }
  if (k === 3) { const lo = ['fo', 'ma', 'cr', ...(c.age > 4 ? ['en'] : []), ...(c.age > 6 ? ['ex'] : [])].sort((a, b) => c.r[a] - c.r[b])[0]; c.r[lo] = Math.min(store(c), c.r[lo] + n * COST(c.age) / rateOf(c)); }
}
const spillOf = (c, n) => n * .07 * OUT(c.age) * Math.max(.2, 1 + mod(c, 'sci'));
// Standing orders of a player: an army kept at c.std units without asking, in fresh designs; and every few minutes one line on what governors and staff have done.
const tally = (W, c, k, n = 1) => { c.rep ||= { t: W.t }; c.rep[k] = (c.rep[k] || 0) + n; };
function steward(W, c, beat) {
  if (c.std && beat % 3 === 0 && !c.q.length) {
    if (c.stA !== c.age) { c.stA = c.age; [0, 1, 2, 3].forEach(r => { try { CMDS.design(W, c, r, ROLES[r].n, shape(c, r)); } catch { } }); }
    if (c.s.army + 1 < Math.min(c.std, limit(c))) { const n = c.rep?.divisions || 0, k = [0, 1, 0, 2, 0, 3][n % 6] % c.tp.length; if (c.mp >= sum(c.tp[k].u) && has(c, unitCost(c, c.tp[k].u))) { c.q.push({ k: 'u', i: k, n: 1, p: 0, paid: 0, at: c.home }); tally(W, c, 'divisions'); } }
  }
  const R = c.rep; if (!R || W.t - R.t < 240) return; c.rep = { t: W.t }; const l = [R.works && `${R.works} works begun by your governors`, R.divisions && `${R.divisions} division${R.divisions > 1 ? 's' : ''} raised under standing orders`].filter(Boolean); if (l.length) msg(W, c, `Report: ${l.join(', ')}.`, 'info');
}
// ---- Raiders: in the first ages, bands from the wild come for the edges of a realm, and say so ----
// c.rd: { p, i, g: their strength, till: when they arrive }. Soldiers standing there, the garrison and a fort all count.
const guardAt = (W, c, p, i) => W.sys[p].tiles[i].g + sum(W.armies.filter(a => a.p === p && a.at === i && a.o === c.i).map(a => strength(W, a)));
// A player's first raid comes early, is small, and is remembered either way: sending the first soldiers home beats it, and ignoring it does not.
function firstRaid(W, c) {
  const s = W.sys[c.home], nb = sphere(s.f).nb, l = c.s.at.get(c.home).filter(i => i !== c.cap && nb[i].some(j => s.tiles[j].t && s.tiles[j].o < 0)); if (!l.length) return; const i = pick(l), g = Math.round((7.3 + Math.random() * 1.6) * DIFFS[W.diff].rough); c.rd0 = 1;
  c.rd = { p: c.home, i, g, till: W.t + 55, first: 1 }; msg(W, c, `Smoke on the hills. Raiders are coming for ${placeName(W, c.home, i)}, ${g} strong, in ${span(c, 55)}.`, 'bad', { p: c.home, i });
}
function raiders(W, c) {
  const R = c.rd, s = W.sys[c.home];
  if (!R) {
    if (c.who && !c.rd0 && W.t >= 90 && W.t < 400 && c.s.tiles > 1) return firstRaid(W, c); if (c.age > 3 || W.t < 150 || c.s.tiles < 5 || Math.random() > .004 * DIFFS[W.diff].rough) return; const nb = sphere(s.f).nb, l = []; s.tiles.forEach((t, i) => { if (t.o === c.i && i !== c.cap && nb[i].some(j => s.tiles[j].t && s.tiles[j].o < 0)) l.push(i); }); if (!l.length) return;
    const i = pick(l); c.rd = { p: c.home, i, g: Math.round((9 + W.t / 60) * (.7 + Math.random() * .7) * OUT(c.age) * DIFFS[W.diff].rough), till: W.t + 50 }; msg(W, c, `Raiders are gathering near ${s.n}, ${c.rd.g} strong. They come in ${span(c, 50)}.`, 'bad', { p: c.home, i }); return;
  }
  if (R.till > W.t) return; c.rd = null; const t = s.tiles[R.i]; if (R.p !== c.home || t.o !== c.i) return; const d = guardAt(W, c, R.p, R.i); if (R.first) { (c.ch ||= {}).raid1 = [d >= R.g ? 0 : 1, Math.round(W.t), -1]; mile(W, c, d >= R.g ? 'held' : 'burned', placeName(W, R.p, R.i), { p: R.p, i: R.i }); }
  if (d >= R.g) { t.g *= .8; give(c, { cr: 14, inf: 3 }, COST(c.age)); c.ax += 1; return msg(W, c, 'The raiders are beaten off. They left their loot behind.', 'good', { p: R.p, i: R.i }); }
  const n = Math.round(c.r.cr * .15), f = Math.round(c.r.fo * .15); c.r.cr -= n; c.r.fo -= f; t.g *= .3; if (t.b) t.b = null; else if (t.l > 1) t.l--; else if (R.g > d * 1.6 && !besieged(W, R.p, R.i, c.i)) { t.g = R.g * .5; Object.assign(t, { o: NATIVE, j: null, cp: 0 }); } c.sb = Math.max(0, c.sb - 4); boom(W, 'dead', { p: R.p, i: R.i, o: c.i }); touch(W, R.p, R.i, 'fire');
  msg(W, c, `Raiders burn your border. They carry off ${n} wealth and ${f} food.`, 'bad', { p: R.p, i: R.i });
}
// ---- The works queue: c.wq = [{ p, i, w }], w a building, 'claim' or 'up'. Strictly in order: what cannot be paid yet waits, and what has become impossible is struck off. ----
const QUEUE = 24;
function works(W, c) {
  if (!c.wq || !c.wq.length) return;
  for (const q of [...c.wq]) {
    if (c.s.jobs >= builders(c)) return; const t = W.sys[q.p].tiles[q.i]; if ((t.j && t.j.o === c.i) || besieged(W, q.p, q.i, c.i)) continue; let J;
    try { J = jobOf(W, c, q.p, q.i, q.w); } catch (e) { if (coming(W, c, q)) continue; c.wq = c.wq.filter(x => x !== q); msg(W, c, `Struck off the works list on ${W.sys[q.p].n}: ${e.message.toLowerCase()}.`, 'info', { p: q.p, i: q.i }); continue; }
    if (!has(c, J.cost)) return; c.wq = c.wq.filter(x => x !== q); start(W, c, q.p, q.i, q.w);
  }
}
// Whether something under way or ahead in the queue will make this possible.
const coming = (W, c, q) => { const s = W.sys[q.p], mine_ = (i, w) => (s.tiles[i].j && s.tiles[i].j.o === c.i && s.tiles[i].j.k === 'claim') || c.wq.some(x => x !== q && x.p === q.p && x.i === i && x.w === 'claim'); return q.w === 'claim' ? s.tiles[q.i].o === WILD && sphere(s.f).nb[q.i].some(j => mine_(j)) : (s.tiles[q.i].o === WILD && mine_(q.i)); };
function enqueue(W, c, p, i, w) {
  whole(p, W.sys.length); whole(i, W.sys[p].tiles.length); if (typeof w !== 'string' || (w !== 'claim' && w !== 'up' && !Object.hasOwn(BUILD, w))) fail('Bad value'); if (c.wq.length >= QUEUE) fail('The works list is full'); const q = { p, i, w }, t = W.sys[p].tiles[i], same = c.wq.filter(x => x.p === p && x.i === i);
  if (w === 'up' ? t.l + (t.j && t.j.k === 'up' ? 1 : 0) + same.filter(x => x.w === 'up').length >= MAXLVL : same.some(x => x.w !== 'up')) fail(w === 'up' ? 'It will already be fully grown' : 'Already on the works list'); if (w !== 'up' && w !== 'claim' && t.j && t.j.k === 'b') fail('Already being built');
  if (!(t.j && t.j.o === c.i)) try { jobOf(W, c, p, i, w); } catch (e) { if (!coming(W, c, q)) throw e; }
  c.wq.push(q); works(W, c);
}
// The dice of fortune: every territory whose number comes up yields ten seconds' worth at once.
function harvest(W) {
  const roll = 2 + rnd(6) + rnd(6); W.dice = { v: roll, t: W.t };
  if (roll === 7) return void W.civs.forEach(c => { const k = Object.keys(c.r).sort((a, b) => c.r[b] - c.r[a])[0], cap = store(c) * .6; if (c.r[k] > cap) { const loss = Math.round((c.r[k] - cap) * .2); c.r[k] -= loss; if ((c.svn = (c.svn || 0) + 1) < 4) msg(W, c, `Sevens. Raiders carry off ${loss} ${RES[k].toLowerCase()} from overfull stores.`, 'bad'); } });
  for (const p of lively.get(W)) for (const t of W.sys[p].tiles) if (t.o >= 0 && t.k === roll) { const c = W.civs[t.o], y = tileYield(c, t); for (const k in y) if (k !== 'sci') c.r[k] += y[k] * (k === 'inf' || k === 'ae' ? 3 : 10); }
}
function congress(W) {
  if (!W.vote && W.t >= W.voteAt && W.civs.some(c => !c.dead && c.age >= 5)) {
    const free = LAWS.map((_, i) => i).filter(i => !W.laws.some(l => l.i === i));
    W.vote = { i: pick(free), till: W.t + 60, v: {} }; tell(W, `Congress debates the ${LAWS[W.vote.i].n}.`, 'info');
    for (const c of W.civs) if (c.ai && c.age >= 5 && !c.dead) { const amt = Math.floor(c.r.inf * Math.random() * .3); c.r.inf -= amt; W.vote.v[c.i] = [Math.random() < .55 ? 1 : 0, amt]; }
  }
  if (!W.vote || W.t < W.vote.till) return;
  const n = [0, 0]; for (const [i, [y, amt]] of Object.entries(W.vote.v)) { const c = W.civs[i]; n[y] += (1 + c.s.tiles / 20 + amt / 10) * (1 + mod(c, 'vote')); }
  if (n[1] > n[0]) W.laws.push({ i: W.vote.i }); if (W.laws.length > 3) W.laws.shift();
  tell(W, `Congress ${n[1] > n[0] ? 'passed' : 'rejected'} the ${LAWS[W.vote.i].n}, ${n[1].toFixed(0)} votes to ${n[0].toFixed(0)}.`, 'info');
  W.vote = null; W.voteAt = W.t + LAW_SEC; W.civs.forEach(c => recalc(W, c));
}
function chooseEvent(W, c, i) {
  const e = c.ev, E = EVENTS[e.i], o = E.o[i]; c.ev = null; if (E.k) (c.ch ||= {})[E.k] = [i, Math.round(W.t), e.v ?? -1, e.m];
  give(c, o[1], COST(c.age)); if (o[2]) { c.tmp.push({ fx: o[2], till: W.t + 240, n: E.n }); recalc(W, c); } if (o[3]) bestow(W, c, o[3], E.n, c.home, c.cap, e);
}
const nextTech = c => { const l = c.deck.flatMap((h, a) => h.map(x => x[0])).filter(t => !c.tech.includes(t)); return l.sort((a, b) => (TECH[a].cost - (c.pr[a] || 0)) / (1 + c.cnt[TECH[a].p] * .06) - (TECH[b].cost - (c.pr[b] || 0)) / (1 + c.cnt[TECH[b].p] * .06))[0] || null; };

// ---- Diplomacy ----
function setWar(W, a, b) {
  if (W.st[a][b] === WAR || W.civs[a].lord === b || W.civs[b].lord === a) return; if (W.st[a][b] >= PACT || W.truce[a][b] > W.t) remind(W, W.civs[b], 'betrayed', a);
  if (W.civs[b].lord !== null && W.civs[b].lord !== a) { const l = W.civs[b].lord; W.st[a][b] = W.st[b][a] = WAR; return setWar(W, a, l); } // war on a vassal is war on its lord
  for (const x of [a, b]) { const c = W.civs[x]; if (!W.civs.some(d => d.i !== x && !d.dead && W.st[x][d.i] === WAR)) { c.base = c.s.tiles; c.lost = 0; } }
  for (const x of W.tr.filter(x => (x.a === a && x.b === b) || (x.a === b && x.b === a))) { if (['nap', 'wed', 'guard'].includes(x.k)) W.civs[a].bad += 14; W.tr = W.tr.filter(y => y !== x); } recalc(W, W.civs[a]); recalc(W, W.civs[b]); if (!(W.civs[a].cb[b] > W.t)) W.civs[a].bad += 9;
  W.score[a][b] = W.score[b][a] = 0; W.civs[b].ws = Math.min(100, W.civs[b].ws + 20);
  if (!(W.civs[a].cb[b] > W.t)) { W.civs[a].sb = Math.max(5, W.civs[a].sb - 12); W.civs[a].ws = Math.max(5, W.civs[a].ws - 10); } else delete W.civs[a].cb[b];
  W.st[a][b] = W.st[b][a] = WAR; W.op[b][a] -= 40; W.civs[a].warAt = W.civs[b].warAt = W.t;
  deed(W, W.civs[a], 'war'); for (const [x, y] of [[a, b], [b, a]]) mile(W, W.civs[x], 'war', `War with ${W.civs[y].n}`, { f: y }); tell(W, `${W.civs[a].n} declared war on ${W.civs[b].n}.`, 'bad');
  for (const c of W.civs) if (c.i !== a && c.i !== b) { W.op[c.i][a] -= 5; if ((W.st[c.i][b] === ALLY || treaty(W, c.i, b, 'guard')) && W.st[c.i][a] !== ALLY && c.lord === null && W.st[c.i][a] !== WAR && !c.dead) { setWar(W, c.i, a); remind(W, W.civs[b], 'helped', c.i, W.civs[a].n); } }
}
function setPeace(W, a, b, s = PEACE) {
  const was = W.st[a][b]; W.st[a][b] = W.st[b][a] = s;
  if (was === WAR) { W.civs[a].ww *= .5; W.civs[b].ww *= .5; W.truce[a][b] = W.truce[b][a] = W.t + 150; W.op[a][b] += 15; W.op[b][a] += 15; for (const x of W.armies) if (x.path.length && (x.o === a || x.o === b)) x.path = []; }
  if (s >= PACT) { W.op[a][b] += 8; W.op[b][a] += 8; }
  tell(W, `${W.civs[a].n} and ${W.civs[b].n} ${s === PEACE ? 'made peace' : s === PACT ? 'signed a pact' : 'formed an alliance'}.`, 'info');
}
const warlike = c => FACTIONS[c.f].war * (1 + c.et[0] / 160);
const might = c => (c.s.power || 0) * 1.2 + c.s.fleet * fleetTech({ civs: [c] }, 0) * 3 + c.s.tiles * 6 * OUT(c.age);
// Would an AI accept? Returns a score; above zero means yes. The player sees the same number as a likelihood.
function regard(W, ai, by, k) {
  const c = W.civs[ai], d = W.civs[by], op = W.op[ai][by] + feeling(W, W.civs[ai], by), ratio = might(d) / (might(c) + 1), F = { war: warlike(c) };
  if (c.lord !== null) return -99;
  if (k === 'peace') return (ratio - .75) * 40 + op * .2 + Math.min(40, (W.t - (c.warAt || 0)) / 8) - F.war * 18 + (40 - c.ws) * .5;
  if (k === 'pact') return op + ratio * 8 - 16 * F.war;
  return op + ratio * 8 - 45 * F.war;
}
// Does c want war with d? Above zero it would start one today. The people deciding and the warnings shown to a player both read this.
function covets(W, c, d) {
  if (c.dead || d.dead || !met(W, c.i, d.i) || W.st[c.i][d.i] !== PEACE || W.truce[c.i][d.i] > W.t || c.lord !== null || d.lord === c.i || treaty(W, c.i, d.i, 'nap')) return -9;
  const L = DIFFS[W.diff], busy = W.civs.some(e => !e.dead && e.i !== c.i && W.st[d.i][e.i] === WAR), reach_ = (c.adj && c.adj[d.i]) || (c.age >= 8 && d.age >= 7 && c.s.fleet > d.s.fleet * 1.2 && c.s.fleet > 150);
  if (!reach_) return -8;
  return might(c) / (might(d) + 1) * warlike(c) * L.bold - 1.15 + (c.cb[d.i] > W.t ? .15 : 0) - clamp(W.op[c.i][d.i] + feeling(W, c, d.i), -20, 100) / 50 + (busy ? .3 * L.wit : 0) + ((d.s.power || 0) < (c.s.power || 0) * .5 ? .3 * L.wit : 0) + (d.sb < 35 ? .15 : 0) + (W.top === d.i ? .6 * L.gang : 0) - (atWar(W, c) ? .7 : 0) - (d.fell && W.t - d.fellAt < 600 * Math.sqrt(W.pace) ? .5 : 0) - Math.max(0, 12 - d.s.tiles) * .05; // little is left to take from the beaten and the small
}
// Who lives next door on the home world: { people: length of the shared border }.
function borders(W, c) { const s = W.sys[c.home], nb = sphere(s.f).nb; c.adj = {}; s.tiles.forEach((t, i) => { if (t.o === c.i) for (const j of nb[i]) { const o = s.tiles[j].o; if (o >= 0 && o !== c.i) c.adj[o] = (c.adj[o] || 0) + 1; } }); }
// The first sight of somebody else, next door and later among the stars.
function contact(W, c) {
  if (!W.mile.some(m => m.k === 'contact' && m.c === c.i && m.n === 0)) { const s = W.sys[c.home], i = s.tiles.findIndex((t, i) => t.o >= 0 && t.o !== c.i && seenTile(c, c.home, i)); if (i >= 0) mile(W, c, 'contact', `You are not alone: ${W.civs[s.tiles[i].o].n}`, { n: 0, f: s.tiles[i].o, p: c.home, i }); }
  if (c.age > 7) { const d = W.civs.find(d => d.home !== c.home && met(W, c.i, d.i)); if (d) mile(W, c, 'contact', `A voice from another star: ${d.n}`, { n: 1, f: d.i }); }
}
// The strongest free people, if it stands well clear of the second.
function leading(W) { const l = W.civs.filter(c => !c.dead && c.lord === null).map(c => [might(c), c.i]).sort((a, b) => b[0] - a[0]); return l.length > 1 && l[0][0] > l[1][0] * 1.25 ? l[0][1] : null; }
function propose(W, a, b, k) {
  const d = W.civs[b];
  if (!d.ai) { if (k !== 'peace' && W.civs[a].ai) { if ((d.post || 0) > W.t) return; d.post = W.t + 100 * Math.sqrt(W.pace); } if (!d.offers.some(o => o.f === a && o.k === k)) d.offers.push({ f: a, k, till: W.t + 60 }); return; }
  if (regard(W, b, a, k) > 0) setPeace(W, a, b, k === 'peace' ? PEACE : k === 'pact' ? PACT : ALLY);
  else msg(W, W.civs[a], `${d.n} refuses your offer.`, 'bad');
}

// ---- Commands: the only door for players. Everything that arrives here is checked. ----
const whole = (v, n) => { if (!Number.isInteger(v) || v < 0 || v >= n) throw Error('Bad value'); return v; };
const fail = t => { throw Error(t); };
const CMDS = {
  claim(W, c, p, i) { start(W, c, p, i, 'claim'); }, up(W, c, p, i) { start(W, c, p, i, 'up'); },
  build(W, c, p, i, b) { if (!Object.hasOwn(BUILD, b)) fail('Bad value'); start(W, c, p, i, b); },
  survey(W, c, p) { whole(p, W.sys.length); if (!c.seen.includes(p)) fail('Nobody has seen that star'); discover(W, p); },
  queue(W, c, p, i, w) { enqueue(W, c, p, i, w); }, unqueue(W, c, x) { c.wq.splice(whole(x, c.wq.length), 1); }, queueup(W, c, x) { whole(x, c.wq.length); if (x) c.wq.splice(x - 1, 0, ...c.wq.splice(x, 1)); },
  raze(W, c, p, i) { const t = W.sys[whole(p, W.sys.length)].tiles[whole(i, W.sys[p].tiles.length)]; if (t.o !== c.i || t.j) fail('Not yours'); t.b = null; deed(W, c, 'raze'); },
  train(W, c, k, i, n, at) {
    if (k !== 'u' && k !== 's') fail('Bad value'); whole(i, k === 'u' ? c.tp.length : 6); if (n !== -1) whole(n, 100);
    if (c.q.length >= 8) fail('The queue is full');
    if (k === 's' && (c.age < (SHIPS[i].age || 7) || !c.s.b.yard)) fail('Needs a launch complex');
    c.q.push({ k, i, n, p: 0, paid: 0, at: k === 's' ? whole(at, W.sys.length) : c.home });
  },
  cancel(W, c, x) { const l = c.q[whole(x, c.q.length)]; if (l.paid) { give(c, l.k === 'u' ? unitCost(c, l.u) : shipCost(c, l.i)); if (l.u) c.mp += sum(l.u); } c.q.splice(x, 1); },
  research(W, c, t) { if (!Object.hasOwn(TECH, t) || c.tech.includes(t) || !cardOf(c, t)) fail('Not in your hand'); c.res = t; },
  auto(W, c, on) { c.autoR = on === true; if (c.autoR && !c.res) c.res = nextTech(c); },
  focus(W, c, f) { if (!canFocus(c, f)) fail('Not available yet'); if (c.fo !== f) { c.fo = f; c.fp = 0; } },
  age(W, c) {
    if (!canAge(c)) fail('Not ready'); if (!pay(c, ageCost(c))) fail('Not enough wealth');
    c.age++; crownFace(W, c); newAge(W, c); mile(W, c, 'age', ageName(c), { n: c.age, p: c.home, i: c.cap }); c.evAt = Math.max(c.evAt, W.t + 30); recalc(W, c); census(W); boom(W, 'age', { p: c.home, i: c.cap, o: c.i });
    tell(W, `${c.n} entered the ${ageName(c)}.`, 'info', { p: c.home, i: c.cap });
  },
  wonder(W, c, k) { whole(k, WONDERS.length); const w = canWonder(W, c, k); if (w) fail(w); c.wo = { k, st: 0, p: 0, paid: 0 }; },
  move(W, c, id, i) { const a = mine(W.armies, c, id); whole(i, W.sys[a.p].tiles.length); if (i === a.at) { a.path = []; a.g = 0; return; } const p = landPath(W, a, i); if (!p) fail('No way through. Oceans need the Iron Age, and borders need a pact or a war'); if (a.f) a.ret = 1; a.pl = 0; if (p[0] !== a.path[0]) a.g = 0; a.path = p; },
  split(W, c, id) { const a = mine(W.armies, c, id); if (sum(a.u) < 2 || a.f) fail('Too small to split'); const half = a.u.map(n => Math.floor(n / 2)); if (!line(half)) fail('Too small to split'); const t = sphere(W.sys[a.p].f).nb[a.at].find(j => W.sys[a.p].tiles[j].o === c.i); if (t === undefined) fail('No room to split'); a.u = a.u.map((n, k) => n - half[k]); const b = enlist(c, { id: W.id++, o: c.i, p: a.p, at: a.at, path: [t], g: 0, u: half, or: a.or, su: a.su, xp: a.xp }, (a.n || 'Division').replace(/^\d+\w\w /, '')); if (a.full) { b.full = a.full.map((n, k) => n * half[k] / Math.max(.01, a.u[k] + half[k])); a.full = a.full.map((n, k) => n - b.full[k]); } W.armies.push(b); },
  fleet(W, c, id, p) { const f = mine(W.fleets, c, id); whole(p, W.sys.length); if (f.g) { const n = f.path[0]; f.path = [n, ...(lanePath(W, n, p) || [])]; return; } if (f.f) f.ret = 1; f.path = lanePath(W, f.at, p) || []; },
  splitf(W, c, id, s) { const f = mine(W.fleets, c, id); if (f.f || f.g || !Array.isArray(s) || s.length !== 6) fail('Cannot split now'); s.forEach((n, k) => whole(n, Math.floor(f.s[k]) + 1)); if (!sum(s) || sum(f.s) - sum(s) < .5) fail('Choose some ships'); f.s = f.s.map((n, k) => n - s[k]); const g = { id: W.id++, o: c.i, at: f.at, path: [], g: 0, s: [...s], c: force() }; if (sum(f.c) > cargoCap(W, f)) { g.c = f.c; f.c = force(); } W.fleets.push(g); return g.id; },
  load(W, c, id, aid) { const f = mine(W.fleets, c, id), a = mine(W.armies, c, aid); if (a.p !== f.at || f.g || a.f || f.f) fail('The army must be on this world, at rest'); const room = cargoCap(W, f) - sum(f.c); if (room < 1) fail('No room aboard'); const k = Math.min(1, room / sum(a.u)); f.c = f.c.map((n, i) => n + a.u[i] * k); a.u = a.u.map(n => n * (1 - k)); W.armies = W.armies.filter(x => sum(x.u) > .15); },
  land(W, c, id, i) { const f = mine(W.fleets, c, id), s = W.sys[f.at], t = s.tiles[whole(i, s.tiles.length)]; if (f.g || !sum(f.c)) fail('No troops aboard'); if (!orbitClear(W, f.at, c.i)) fail('Clear the orbit first'); if (t.o >= 0 && t.o !== c.i && W.st[c.i][t.o] === PEACE) fail('You are not at war'); W.armies.push({ id: W.id++, o: c.i, p: f.at, at: i, path: [], g: 0, u: f.c, or: .9, su: 1, xp: .1, sea: t.o !== c.i && t.o !== WILD ? 1 : 0 }); f.c = force(); boom(W, 'land', { p: f.at, i, o: c.i }); },
  strike(W, c, p, i) { const w = canStrike(W, c, p, i); if (w) fail(w); pay(c, strikeCost(c)); c.nk = 45; W.strikes.push({ p, i, from: W.sys[p].tiles.findIndex(t => t.o === c.i && t.b === 'silo'), o: c.i, eta: 4, id: W.id++ }); },
  trade(W, c, a, b) { if (!Object.hasOwn(RES, a) || !Object.hasOwn(RES, b) || a === b || a === 'inf' || b === 'inf' || a === 'ae' || b === 'ae') fail('Bad value'); const n = Math.round(10 * COST(c.age)); if (!pay(c, { [a]: n * rateOf(c) })) fail('Not enough ' + RES[a].toLowerCase()); c.r[b] += n; deed(W, c, 'trade', .3); },
  gift(W, c, d) { whole(d, W.civs.length); if (!met(W, c.i, d)) fail('Not met'); const n = Math.round(30 * COST(c.age)); if (!pay(c, { cr: n })) fail('Not enough wealth'); W.civs[d].r.cr += n; W.op[d][c.i] += 14; remind(W, W.civs[d], 'gift', c.i); msg(W, W.civs[d], `${c.n} sent a gift of ${n} wealth.`, 'good'); },
  war(W, c, d) { whole(d, W.civs.length); if (!met(W, c.i, d) || W.st[c.i][d] === WAR) fail('Not possible'); if (c.lord !== null) fail('A vassal cannot declare war'); if (W.civs[d].lord === c.i) fail('They are your vassal'); if (W.truce[c.i][d] > W.t) fail('A truce holds'); if (treaty(W, c.i, d, 'nap')) fail('A treaty of non-aggression holds. Tear it up first'); if (c.ws < 20) fail('Your people will not follow you into war'); setWar(W, c.i, d); },
  offer(W, c, d, k) { whole(d, W.civs.length); if (!['peace', 'pact', 'ally'].includes(k) || !met(W, c.i, d)) fail('Not possible'); const s = W.st[c.i][d]; if ((k === 'peace') !== (s === WAR) || (k === 'pact' && s >= PACT) || (k === 'ally' && s !== PACT)) fail('Not possible'); if ((c.lastOffer ?? -99) > W.t - 8) fail('Give the envoys a moment'); c.lastOffer = W.t; propose(W, c.i, d, k); },
  answer(W, c, x, yes) { const o = c.offers[whole(x, c.offers.length)]; c.offers.splice(x, 1); if (o.k === 'deal' || o.k === 'demand') { const f = W.civs[o.f]; if (f.dead) return; if (yes !== true) { if (o.k === 'demand') refuse(W, c, f); else snub(W, c, f, 3); return; } const no = barred(W, f, c, o.g, o.w); if (no) { c.offers.splice(x, 0, o); fail(no); } if (o.k === 'demand') { yieldTo(W, c, f, o.w[0]); return; } strike_(W, f, c, o.g, o.w); msg(W, f, `${c.n} accepts.`, 'good'); return; } if (yes !== true && !W.civs[o.f].dead) snub(W, c, W.civs[o.f], o.k === 'ally' ? 10 : o.k === 'pact' ? 7 : 4); if (yes === true && !W.civs[o.f].dead && (o.k === 'peace' || W.st[c.i][o.f] !== WAR)) setPeace(W, o.f, c.i, o.k === 'peace' ? PEACE : o.k === 'pact' ? PACT : ALLY); },
  event(W, c, i) { if (!c.ev) fail('Too late'); chooseEvent(W, c, whole(i, 3)); },
  vote(W, c, y, amt) { if (!W.vote || c.age < 5) fail('No vote now'); whole(amt, 1e9); if (W.vote.v[c.i]) fail('You have voted'); if (!pay(c, { inf: amt })) fail('Not enough influence'); W.vote.v[c.i] = [y === true ? 1 : 0, amt]; },
  govern(W, c, g) { whole(g, GOVTS.length); if (g === c.gv) fail('Already in force'); if (c.age < GOVTS[g].age) fail(`Needs the ${AGES[GOVTS[g].age].n}`); if (!pay(c, { inf: ip(c, 60) })) fail('Not enough influence'); c.gv = g; c.sb = Math.max(5, c.sb - 20); shift(W, c, 1, [-5, 5, 5, -10, 15, -15, 12, 5, 15][g]); if (g === 2) shift(W, c, 3, 15); if (g === 7) shift(W, c, 3, -15); recalc(W, c); tell(W, `${c.n} is now a ${GOVTS[g].n.toLowerCase()}.`, 'info'); rename(W, c); },
  policy(W, c, k, x) { whole(k, POLICIES.length); whole(x, POLICIES[k].o.length); if (POLICIES[k].o[x][3] > c.cnt[7]) fail(`Needs ${POLICIES[k].o[x][3]} Chrome discoveries`); if (c.pol[k] === x) fail('Already in force'); if (c.ws < POLICIES[k].o[x][2]) fail(`Needs ${POLICIES[k].o[x][2]} war support`); if (!pay(c, { inf: ip(c, 25) })) fail('Not enough influence'); c.pol[k] = x; recalc(W, c); },
  minister(W, c, x) { whole(x, MINISTERS.length); const s = MINISTERS[x].seat; if (c.min[s] === x) { c.min[s] = null; return recalc(W, c); } if (!pay(c, { inf: ip(c, 35) })) fail('Not enough influence'); c.min[s] = x; recalc(W, c); },
  labour(W, c, l) { if (!Array.isArray(l) || l.length !== 5) fail('Bad value'); l.forEach(n => whole(n, 6)); if (sum(l) !== 10) fail('Share out all ten parts'); c.lab = [...l]; recalc(W, c); },
  doctrine(W, c, d) { whole(d, DOCTRINE.length); if (c.doc !== null && c.doc !== d) { c.doc = d; c.dl = Math.floor(c.dl / 2); return recalc(W, c); } if (c.dl >= 5) fail('Mastered'); if (c.ax < DOC_COST[c.dl]) fail('Not enough army experience'); c.ax -= DOC_COST[c.dl]; c.doc = d; c.dl++; recalc(W, c); },
  design(W, c, x, n, u) {
    whole(x, 8); if (x > c.tp.length) fail('Bad value'); if (!Array.isArray(u) || u.length !== UNITS.length) fail('Bad value'); u.forEach((v, k) => { whole(v, mostOf(k) + 1); const no = v && noUnit(c, k); if (no) fail(`${unitName(c, k)}: ${no.toLowerCase()}`); });
    if (!line(u)) fail('A division needs at least one line unit'); if (line(u) > slots(c)) fail(`At most ${slots(c)} line units`); c.tp[x] = { n: String(n).replace(/[^\p{L}\p{N} .'-]/gu, '').trim().slice(0, 18) || 'Division', u: [...u] };
  },
  refit(W, c, k, s, m) { whole(k, 6); whole(s, 3); whole(m, MODULES[s].length); if (c.sh[k][s] === m) fail('Already fitted'); if (c.age < (MODULES[s][m].age || 7)) fail('Not available yet'); const n = sum(W.fleets.filter(f => f.o === c.i).map(f => f.s[k])); if (!pay(c, scale({ ma: 8 + n * SHIPS[k].c.ma * .12 }, COST(c.age) / 2.2))) fail('Not enough materials'); c.sh[k][s] = m; },
  hire(W, c) { if (c.cm.length >= 6) fail('Your staff is full'); if (!pay(c, { inf: ip(c, 15) })) fail('Not enough influence'); commander(W, c); },
  post(W, c, id, k, x) { const m = c.cm.find(m => m.id === id) || fail('No such commander'); if (k === null) { m.at = null; return; } if (k === 'p') whole(x, W.sys.length); else if (k === 'f') mine(W.fleets, c, x); else fail('Bad value'); for (const o of c.cm) if (o.at && o.at[0] === k && o.at[1] === x) o.at = null; m.at = [k, x]; },
  learn(W, c, id, x) { const m = c.cm.find(m => m.id === id) || fail('No such commander'); if (!m.pick) fail('Nothing to learn'); m.tr.push(m.pick[whole(x, 2)]); m.pick = null; },
  dismiss(W, c, id) { c.cm = c.cm.filter(m => m.id !== id); },
  plan(W, c, p, m, to) { whole(p, W.sys.length); if (m === null) { delete c.plan[p]; for (const a of W.armies) if (a.o === c.i && a.p === p) a.pl = 0; return; } if (!PLANS.includes(m)) fail('Bad value'); const aims = m === 'spear' || m === 'pincer'; if (aims) whole(to, W.sys[p].tiles.length); if (!c.plan[p]) for (const a of W.armies) if (a.o === c.i && a.p === p) a.pl = 1; c.plan[p] = { m, to: aims ? to : null, pr: c.plan[p] ? c.plan[p].pr : 0 }; },
  assign(W, c, id, on) { const a = mine(W.armies, c, id); a.pl = on === true && c.plan[a.p] ? 1 : 0; },
  justify(W, c, d) { whole(d, W.civs.length); if (!met(W, c.i, d) || W.st[c.i][d] === WAR) fail('Not possible'); if (c.cb[d] > W.t || c.jus) fail('Your lawyers are already busy'); if (!pay(c, { inf: ip(c, 20) })) fail('Not enough influence'); c.jus = { d, till: W.t + 40 }; },
  decide(W, c, x) {
    const D = DECISIONS[whole(x, DECISIONS.length)]; if (c.age < (D.age || 0)) fail(`Needs the ${AGES[D.age].n}`); if (c.cd[x] > W.t) fail('Too soon'); if (D.war && !atWar(W, c)) fail('Only in wartime'); if (!pay(c, { inf: ip(c, D.c) })) fail('Not enough influence');
    c.cd[x] = W.t + D.cd; if (D.fx) { c.tmp.push({ fx: D.fx, till: W.t + D.d }); recalc(W, c); } if (D.give) give(c, D.give, COST(c.age)); c.sb = clamp(c.sb + (D.stab || 0), 0, 100); c.ws = clamp(c.ws + (D.ws || 0), 0, 100); if (D.mp) c.mp += limit(c) * D.mp; if (D.purge) for (const o of W.civs) if (o.net[c.i]) o.net[c.i] *= .5;
  },
  agents(W, c, d, n) { whole(d, W.civs.length); whole(n, 9); if (d !== c.i && !met(W, c.i, d)) fail('Not met'); if (n + sum(Object.entries(c.ag).filter(([k]) => +k !== d).map(x => x[1])) > spies(c)) fail('No agents to spare'); c.ag[d] = n; },
  mission(W, c, d, k) { whole(d, W.civs.length); const M = MISSIONS.find(m => m.k === k) || fail('Bad value'); if (d === c.i || !met(W, c.i, d)) fail('Not met'); if ((c.net[d] || 0) < M.net) fail('Your network there is too thin'); if (k === 'coup' && W.civs[d].sb >= COUP) fail('Their government stands too firmly'); c.net[d] -= M.net; deed(W, c, 'spy'); operate(W, c, W.civs[d], M); },
  terms(W, c, d, l) { const F = W.conf.find(f => f.w === c.i && f.d === d) || fail('The conference is over'); if (!Array.isArray(l) || l.length > TERMS.length) fail('Bad value'); settle(W, F, [...new Set(l)]); },
  secede(W, c) { if (c.lord === null) fail('You kneel to no one'); const l = c.lord; free(W, c); W.st[c.i][l] = W.st[l][c.i] = PEACE; W.truce[c.i][l] = W.truce[l][c.i] = 0; setWar(W, c.i, l); },
  surplus(W, c, k) { whole(k, SURPLUS.length); if (spOf(c) === k) fail('Already so'); c.sp = k; },
  standing(W, c, n) { whole(n, 1000); c.std = n || null; },
  delegate(W, c, k, on) { if (!DELEGATE.includes(k)) fail('Bad value'); c.del[k] = on === true; },
  gov(W, c, p, on) { whole(p, W.sys.length); c.gov = c.gov.filter(x => x !== p); if (on === true) c.gov.push(p); },
};
Object.assign(CMDS, FATES, WARS);
const mine = (list, c, id) => list.find(a => a.id === id && a.o === c.i) || fail('That force is gone');
const canFocus = (c, f) => Object.hasOwn(FOCUS, f) && branchOpen(c, f) && !c.foc.includes(f) && FOCUS[f].req.every(r => c.foc.includes(r)) && !(FOCUS[f].x || []).some(x => c.foc.includes(x));
const canWonder = (W, c, k) => c.won.includes(k) ? 'Built' : c.wo ? 'Busy with another wonder' : WONDERS[k].age > c.age ? `Needs the ${AGES[WONDERS[k].age].n}` : WONDERS[k].path !== undefined && !(c.cnt[WONDERS[k].path] >= 3 && c.cnt.filter(n => n > c.cnt[WONDERS[k].path]).length < 2) ? `Only for a people of the ${PATHS[WONDERS[k].path].n}` : W.won[k] !== undefined ? `Built by ${W.civs[W.won[k]].n}` : null;
const strikeCost = c => scale({ en: 40, ma: 30 }, COST(c.age));
const canStrike = (W, c, p, i) => { const s = W.sys[whole(p, W.sys.length)], t = s.tiles[whole(i, s.tiles.length)]; return !s.tiles.some(u => u.o === c.i && u.b === 'silo') ? 'Needs a silo on this world' : t.o < 0 || !hostile(W, c.i, t.o) ? 'You are not at war' : c.nk > 0 ? `Reloading for ${span(c, c.nk)}` : !has(c, strikeCost(c)) ? 'Not enough energy or materials' : null; };
// What a piece of work costs and how long it takes. Throws the reason when it cannot be done. w: a building, 'claim' or 'up'.
function jobOf(W, c, p, i, w) {
  const s = W.sys[whole(p, W.sys.length)], t = s.tiles[whole(i, s.tiles.length)], k = w === 'claim' || w === 'up' ? w : 'b', b = w;
  let cost, d;
  if (k === 'claim') { const q = claimable(W, c, p, i); if (q.no) fail(q.no); cost = claimCost(c, t, q.colony); d = q.colony ? 12 : 6; }
  else {
    if (t.o !== c.i || t.j) fail('Not possible here');
    if (k === 'up') { if (t.l >= MAXLVL) fail('Fully grown'); cost = upCost(c, t); d = 9 * t.l; }
    else { if (t.b) fail('Clear the old building first'); if (c.age < (BUILD[b].age || 0)) fail('Not available yet'); if (BUILD[b].path !== undefined && c.cnt[BUILD[b].path] < 2) fail(`Needs 2 ${PATHS[BUILD[b].path].n} discoveries`); if (b === 'dock' && t.t && !sphere(s.f).nb[i].some(j => !s.tiles[j].t)) fail('Needs a coast'); cost = buildCost(c, b); d = BUILD[b].s; }
  }
  return { t, k, cost, d };
}
function start(W, c, p, i, w) {
  whole(p, W.sys.length); if (c.s.jobs >= builders(c)) fail('All builders are busy'); const { t, k, cost, d } = jobOf(W, c, p, i, w);
  if (besieged(W, p, i, c.i)) fail('Under attack');
  if (!pay(c, cost)) fail('Not enough ' + Object.keys(cost).filter(r => c.r[r] < cost[r]).map(r => RES[r].toLowerCase()).join(' and '));
  t.j = { k, b: k === 'b' ? w : undefined, o: c.i, p: 0, d }; c.s.jobs++; stir(W, p);
}
// Returns an error message, or null when the command was carried out.
function cmd(W, who, name, args) {
  const c = W.civs[who];
  if (!c || c.dead || W.over || !Object.hasOwn(CMDS, name) || !Array.isArray(args)) return 'Not possible now';
  try { CMDS[name](W, c, ...args); return null; } catch (e) { return e.message; }
}

// ---- Society: order, war support, resistance, manpower ----
const atWar = (W, c) => W.civs.some(d => d.i !== c.i && !d.dead && W.st[c.i][d.i] === WAR), spies = c => 1 + Math.floor(c.age / 3) + (c.min[2] !== null ? 1 : 0);
// What stability and war support are drifting towards, item by item.
const COUP = 35, REVOLT = 32; // below these a rival can stage a coup, and land breaks away
const mood = (W, c) => [['People', 50], ['Government and council', mod(c, 'stab')], ['Places of worship', Math.min(18, Math.round(c.s.b.temple / Math.max(4, c.s.tiles) * 200))], ['Hunger', c.r.fo <= 0 && c.rate.fo < 0 ? -30 : 0], ['War weariness', -Math.min(40, Math.round(c.ww))], ['Occupied lands', -Math.min(30, Math.round(c.s.rs / Math.max(1, c.s.tiles) * 60))], ['Demands of the age', -c.age * 4], ['A wide realm', -Math.min(60, Math.round(c.s.tiles / (20 + c.age * 12) * 8))], ['Restless vassals', -Math.min(30, 5 * W.civs.filter(d => d.lord === c.i && !d.dead).length)], ['Land taken too fast', -Math.min(35, Math.round((c.ox || 0) * 1.5))], ['Unpaid soldiers', c.r.cr <= 0 && c.rate.cr < 0 ? -15 : 0], ['Vassal', c.lord !== null ? -8 : 0], ['Haunted land', -Math.min(20, perk(c, 'undertow') ? 0 : Math.round((c.s.el.shade || 0) / Math.max(4, c.s.tiles) * 80))], ['Public works', c.sp === 1 ? Math.min(12, Math.round((c.spv || 0) * 1.5)) : 0], ['Land in bloom', Math.min(10, Math.round((c.s.el.bloom || 0) / Math.max(4, c.s.tiles) * 60))]];
const spirit = (W, c) => [['People', 45], ['Government and council', mod(c, 'ws')], ['War weariness', -Math.min(45, Math.round(c.ww * 1.2))], ['Homeland under attack', c.s.tiles < c.base * .95 && atWar(W, c) ? 20 : 0]];
const OATH = 700; // seconds a vassal is bound, times the root of the pace: about twenty minutes at full pace
function society(W, c) {
  const war = atWar(W, c), total = l => clamp(l.reduce((a, x) => a + x[1], 0), 0, 100);
  c.sb += (total(mood(W, c)) - c.sb) * .015; c.ws += (total(spirit(W, c)) - c.ws) * .012; c.ww = Math.max(0, c.ww + (war ? .03 : -.12)); if (c.stall > 0) c.stall--;
  c.ax += Math.min(.12, c.s.army * .004) * (1 + mod(c, 'xp')); c.mp = c.s.army > limit(c) * 1.1 ? Math.max(0, c.mp - .1) : Math.min(Math.max(1, limit(c) - c.s.army), c.mp + limit(c) / 220);
  if (c.s.army > limit(c) * 1.6) for (const a of W.armies) if (a.o === c.i && !a.f) hurt(a.u, 1, .0015); // more soldiers than the people can keep: they drift home
  for (const k in c.ag) if (+k !== c.i && c.ag[k]) c.net[k] = W.civs[k].dead ? 0 : Math.min(100, (c.net[k] || 0) + c.ag[k] * .22 * (1 + mod(c, 'spy')) / (1 + mod(W.civs[k], 'guard') + (W.civs[k].ag[k] || 0) * .3));
  if (c.jus && c.jus.till <= W.t) { c.cb[c.jus.d] = W.t + 180; msg(W, c, `You now have a just cause for war against ${W.civs[c.jus.d].n}.`, 'good'); c.jus = null; }
  if (c.lord === null) c.oath = 0; else if (!c.oath) c.oath = Math.round(W.t + OATH * Math.sqrt(W.pace)); else if (W.t > c.oath) { const l = c.lord; free(W, c); W.truce[c.i][l] = W.truce[l][c.i] = W.t + 300; W.op[c.i][l] += 10; msg(W, W.civs[l], `The oath of ${c.n} has run out. They bow, thank you, and go home.`, 'info'); msg(W, c, 'Your oath has run out. You answer to no one.', 'good'); }
  if (c.lord !== null) { const l = W.civs[c.lord]; for (const k of ['fo', 'ma', 'cr', 'en', 'ex']) if (c.rate[k] > 0) l.r[k] += c.rate[k] * .2; if (c.ai && W.op[c.i][l.i] < 20 && Math.random() < .01 && (might(c) > might(l) * 1.25 || (l.sb < 38 && might(c) > might(l) * .3))) CMDS.secede(W, c); }
  if (c.ox > 0) c.ox = Math.max(0, c.ox - .02 - c.s.tiles * .0002); if (c.r.cr <= 0 && c.rate.cr < 0) for (const a of W.armies) if (a.o === c.i) { a.or = Math.max(.1, a.or - .02); hurt(a.u, 1, .002); }
  // Land without order slips away.
  if (c.sb < REVOLT && Math.random() < (REVOLT - c.sb) * .0014) {
    const l = []; W.sys.forEach((s, p) => s.tiles.forEach((t, i) => { if (t.o === c.i && !(p === c.home && i === c.cap) && !W.armies.some(a => a.p === p && a.at === i)) l.push([p, i, (t.rs || 0) + Math.random() * .6]); }));
    if (l.length) { const [p, i] = l.sort((a, b) => b[2] - a[2])[0], most = 1 + Math.floor(c.s.tiles / 40 * (REVOLT - c.sb) / 16), nb = sphere(W.sys[p].f).nb, rise_ = [i]; for (const u of rise_) for (const j of nb[u]) { const v = W.sys[p].tiles[j]; if (!rise_.includes(j) && v.o === c.i && (rise_.length < most || (u === i && (v.rs || 0) > .35)) && !(p === c.home && j === c.cap) && !W.armies.some(a => a.p === p && a.at === j)) rise_.push(j); } // the wider the realm, the larger the piece that goes
      for (const j of rise_) { const u = W.sys[p].tiles[j]; u.g = garrison(W, u) * 1.1; Object.assign(u, { o: NATIVE, j: null, cp: 0, rs: 0 }); } msg(W, c, `Revolt. ${rise_.length > 1 ? rise_.length + ' territories' : 'A territory'} on ${W.sys[p].n} ${rise_.length > 1 ? 'throw' : 'throws'} out your officials.`, 'bad', { p, i }); boom(W, 'dead', { p, i, o: c.i }); }
  }
}
function commander(W, c) {
  const p = newFace(W, c), known = new Set(staffOf(W).map(([m]) => m.n.split(' ')[0])), l = CAPTAINS[0].filter(n => nameSuits(n, p?.sex)), fresh = l.filter(n => !known.has(n));
  const m = { id: W.id++, n: pick(fresh.length ? fresh : l) + ' ' + pick(CAPTAINS[1]), tr: [rnd(TRAITS.length)], lv: 1, xp: 0, at: null, pick: null, no: c.i + (c.nc = (c.nc || 0) + 1), log: [], ...(p && { face: p.k }) }; c.cm.push(m); if (!c.cm.some(x => x.at && x.at[0] === 'p' && x.at[1] === c.home)) m.at = ['p', c.home];
}
// Lessons that fit who they already are.
const lessons = m => shuffle(TRAITS.map((_, i) => i).filter(i => !m.tr.includes(i) && !m.tr.some(x => clashing(i, x)))).slice(0, 2);
function drillUp(W, c, m, n) {
  m.xp += n * (1 + mod(c, 'xp')); if (m.pick && !c.ai && !c.del.war) return; if (m.xp < 1 + m.lv || m.lv >= 6) return;
  m.xp = 0; m.lv++; m.pick = lessons(m); if (c.ai || c.del.war) CMDS.learn(W, c, m.id, 0); else msg(W, c, `${m.n} has grown into a better commander. Choose what they learned.`, 'good');
}

// ---- Supply: flows from capitals, ports and great cities through friendly land ----
const reach = (c, f = 4) => Math.max(1, f / 5) * Math.round((3 + era(c.age) * 1.5) * (1 + mod(c, 'sup')));
function supplyMap(W, c, p) {
  const s = W.sys[p], S = sphere(s.f), d = new Map(), q = [];
  for (const i of c.s.at ? c.s.at.get(p) || [] : s.tiles.keys()) { const t = s.tiles[i]; if (t.o === c.i && ((p === c.home && i === c.cap) || t.b === 'yard' || t.b === 'air' || t.b === 'barracks' || t.b === 'dock' || t.l >= 3)) { d.set(i, 0); q.push(i); } }
  if (!q.length && (orbitClear(W, p, c.i) || !s.tiles.some(t => t.o >= 0 && hostile(W, t.o, c.i)))) s.tiles.forEach((t, i) => { if (t.o === c.i) { d.set(i, 1); q.push(i); } });
  for (const u of q) for (const v of S.nb[u]) { const t = s.tiles[v]; if (!d.has(v) && t.o >= 0 && (t.o === c.i || W.st[c.i][t.o] >= PACT)) { d.set(v, d.get(u) + 1); q.push(v); } }
  return d;
}
function logistics(W) {
  const maps = {}, map = (o, p) => maps[o + '.' + p] ??= supplyMap(W, W.civs[o], p);
  for (const a of W.armies) {
    const c = W.civs[a.o], m = leader(c, 'p', a.p), d = map(a.o, a.p), S = sphere(W.sys[a.p].f), i = a.at, own = d.get(i) ?? Math.min(99, ...S.nb[i].map(j => (d.get(j) ?? 98) + 1)), far = own - reach(c, W.sys[a.p].f) * (1 + trait(m, 'sup')) * (1 + .5 * backing(a, 6));
    quarters(W, a, c, W.sys[a.p].tiles[a.at]); if (W.sys[a.p].tiles[a.at].ra && geared(c, a.u, 'seal') < 1.5) hurt(a.u, 1, .008);
    const want = own > 97 ? orbitClear(W, a.p, a.o) ? .6 : 0 : far <= 0 ? 1 : clamp(1 - far * .15, .3, 1); a.su += (want - a.su) * (want < a.su ? .05 * (1 - .5 * backing(a, 6)) : .15);
    if (a.su < .15) hurt(a.u, 1, .006 * (1 - .5 * backing(a, 6)));
    if (!a.f) a.or = Math.min(1, a.or + (a.path.length ? .006 : .03) * a.su * (1 + backing(a, 7)) * (1 + mod(c, 'org') * .5));
  }
  if (W.n % 16 !== 3) return; const live = W.civs.filter(c => !c.dead), drill = OUT(live.reduce((x, c) => x + c.age, 0) / live.length) * DIFFS[W.diff].rough; // free peoples learn from their neighbours
  for (const p of lively.get(W)) { const s = W.sys[p]; for (let i = 0; i < s.tiles.length; i++) { const t = s.tiles[i];
    if (t.ra && (t.ra -= 4) <= 0) delete t.ra; if (t.o === NATIVE && !t.cp) { t.g0 ??= t.g; const m = t.g0 * drill; if (t.g < m * .85 && !W.armies.some(a => a.p === p && a.at === i)) t.g = Math.min(m, t.g + m * .25); } if (t.o < 0) continue; if (t.rs) { const c = W.civs[t.o]; t.rs = Math.max(0, t.rs - .012 * OCCUPY[c.pol[OCCUPIED]].fade); if (!t.rs) t.cu = t.o; }
    t.cut = s.f > 2 && atWar(W, W.civs[t.o]) && !map(t.o, p).has(i) ? 1 : 0;
  } }
}

const PLANS = ['hold', 'push', 'spear', 'pincer', 'bleed', 'raid', 'depth'];
// ---- Fronts: armies given to a world's war plan find their own places in the line ----
function front(W, c, p) {
  const P = c.plan[p], s = W.sys[p], S = sphere(s.f), foe = i => s.tiles[i].o >= 0 && hostile(W, s.tiles[i].o, c.i), mine_ = W.armies.filter(a => a.o === c.i && a.p === p && a.pl);
  const line_ = []; s.tiles.forEach((t, i) => { if (t.o === c.i) { const n = S.nb[i].filter(foe); if (n.length) line_.push([i, n]); } });
  P.n = line_.length; if (!line_.length) { P.pr = Math.max(0, P.pr - .01); return; }
  const m = leader(c, 'p', p), busy = mine_.some(a => a.f && s.tiles[a.at].o !== c.i); P.pr = clamp(P.pr + (busy ? -.02 : .006 * (1 + trait(m, 'plan'))), 0, .3);
  const aimed_ = P.m === 'spear' || P.m === 'pincer', at = i => W.armies.filter(a => a.p === p && a.at === i), threat = new Map(line_.map(([i, n]) => [i, 1 + sum(n.map(j => sum(at(j).filter(b => hostile(W, b.o, c.i)).map(b => armyPower(W, b))) + s.tiles[j].g * .3)) + (aimed_ ? 40 * OUT(c.age) * Math.max(0, S.pts[i].reduce((x, v, k) => x + v * S.pts[P.to][k], 0)) ** 6 : 0)])), held = new Map(line_.map(([i]) => [i, 0]));
  const near_ = j => P.to === null || P.to === undefined ? 0 : S.pts[j].reduce((x, v, k) => x + v * S.pts[P.to][k], 0), bar_ = { push: 1.2, spear: 1.05, pincer: 1.1, bleed: 2.2, raid: 1.2, depth: 1.05 }[P.m], prize = { spear: j => near_(j) * 3, pincer: j => near_(j) * 2 + S.nb[j].filter(k => s.tiles[k].o === c.i).length * .5, raid: j => (s.tiles[j].b && s.tiles[j].b !== 'fort' ? 3 : 0) + s.tiles[j].l * .4, depth: j => s.tiles[j].cu === c.i ? 2 : -99 }[P.m] || (j => S.nb[j].filter(k => s.tiles[k].o === c.i).length * .25 + (s.tiles[j].t && s.tiles[j].l > 1 ? .3 : 0)); // close pockets, take towns
  const ready = mine_.filter(a => !a.f && !a.ret), spot = a => a.path.length ? a.path[a.path.length - 1] : a.at; for (const a of ready) if (held.has(spot(a))) held.set(spot(a), held.get(spot(a)) + armyPower(W, a));
  const go = (a, i) => { const path = landPath(W, a, i); if (path) { a.path = path; a.g = 0; } };
  // First thrusts, where the odds are good.
  if (P.m !== 'hold') {
    const aims = new Map(); for (const [i, n] of line_) for (const j of n) aims.set(j, [...(aims.get(j) || []), i]);
    const list = [...aims].map(([j, from]) => { const def = s.tiles[j].g + sum(at(j).filter(b => hostile(W, b.o, c.i)).map(b => strength(W, b, c.i) * 1.25)), who = ready.filter(a => !a.path.length && from.includes(a.at) && a.or > .65 && a.su > .3); return { j, def, who, odds: sum(who.map(a => strength(W, a, s.tiles[j].o, s.tiles[j]))) / (def + 1), v: prize(j) }; });
    for (const x of list.sort((a, b) => b.odds + b.v - a.odds - a.v)) {
      if (x.odds < bar_ || x.v < -50 || (aimed_ && near_(x.j) < Math.max(...line_.map(l => near_(l[0]))) - .35)) continue;
      let sent = 0; for (const a of x.who.filter(a => !a.path.length).sort((a, b) => armyPower(W, b) - armyPower(W, a))) { if (sent > x.def * 1.45 + 1) break; go(a, x.j); sent += strength(W, a); }
    }
  }
  // Then everyone else to the thinnest stretch, unless they already stand on one that needs them.
  for (const a of ready.filter(a => !a.path.length).sort((x, y) => armyPower(W, y) - armyPower(W, x))) {
    const me_ = armyPower(W, a), D = i => 1 - S.pts[i].reduce((x, v, k) => x + v * S.pts[a.at][k], 0), need = i => (held.get(i) - (i === a.at ? me_ : 0)) / threat.get(i) + D(i) * .4 - (i === a.at ? .25 : 0);
    const best = line_.map(l => l[0]).sort((x, y) => need(x) - need(y))[0]; if (best !== a.at) { if (held.has(a.at)) held.set(a.at, held.get(a.at) - me_); held.set(best, held.get(best) + me_); go(a, best); }
  }
}

// ---- Spies ----
// After an incident everyone is on the watch for a while: d.wary.
const spyRisk = (W, c, d, M) => clamp(M.risk + mod(d, 'guard') * .25 + (d.ag[d.i] || 0) * .1 - mod(c, 'spy') * .1 + (d.wary > W.t ? .4 : 0), .03, .95);
function operate(W, c, d, M) {
  const caught = Math.random() < spyRisk(W, c, d, M); d.wary = W.t + 60 + 60 * Math.sqrt(W.pace);
  if (caught) { remind(W, d, 'spies', c.i); W.op[d.i][c.i] -= 20; c.net[d.i] = (c.net[d.i] || 0) * .5; msg(W, c, `Your agents in ${d.n} were caught.`, 'bad'); msg(W, d, `You caught agents of ${c.n} in the act.`, 'good'); if (M.k === 'coup') tell(W, `A coup in ${d.n} has failed. ${c.n} was behind it.`, 'bad'); return; }
  const victim = x => msg(W, d, x, 'bad');
  if (M.k === 'steal') { const l = d.tech.filter(t => !c.tech.includes(t) && TECH[t].age <= c.age && !shutOut(c, TECH[t].p)); if (!l.length) { msg(W, c, `${d.n} knows nothing you do not.`, 'info'); return; } const t = pick(l); learn(W, c, t); msg(W, c, `Your agents bring home ${TECH[t].n}.`, 'good'); }
  if (M.k === 'sabotage') { const l = []; W.sys.forEach((s, p) => s.tiles.forEach((t, i) => { if (t.o === d.i && t.b && t.b !== 'work') l.push([p, i]); })); d.stall = 60; if (l.length) { const [p, i] = pick(l); W.sys[p].tiles[i].b = null; boom(W, 'dead', { p, i, o: d.i }); d.who && msg(W, d, 'Sabotage. A building burns and production has stopped.', 'bad', { p, i }); } msg(W, c, `Production in ${d.n} has stopped.`, 'good'); }
  if (M.k === 'unrest') { d.sb = Math.max(0, d.sb - 18); msg(W, c, `Crowds fill the squares of ${d.n}.`, 'good'); victim('Someone is paying for the riots in your cities.'); }
  if (M.k === 'poison') { const l = [0, 1, 2].filter(s => d.min[s] !== null); if (l.length) { const s = pick(l); victim(`${MINISTERS[d.min[s]].n} has left office in disgrace.`); d.min[s] = null; recalc(W, d); } msg(W, c, `The council of ${d.n} is one voice short.`, 'good'); }
  if (M.k === 'coup') { d.gv = c.gv; d.sb = 30; W.op[d.i][c.i] += 60; for (const s of [0, 1, 2]) d.min[s] = null; recalc(W, d); if (W.st[c.i][d.i] === WAR) setPeace(W, c.i, d.i); tell(W, `The government of ${d.n} has fallen overnight.`, 'info'); }
}

// ---- Capitulation and peace conferences ----
const broken = c => c.base < 4 ? 0 : clamp(1 - c.s.tiles / c.base + (c.lost ? .2 : 0) + Math.max(0, 25 - c.ws) * .008);
function free(W, c) { const l = c.lord; c.lord = null; if (l !== null) { W.st[c.i][l] = W.st[l][c.i] = PEACE; tell(W, `${c.n} answers to no one now.`, 'info'); } }
function conferences(W) {
  if (W.n % 8 === 0) for (const d of W.civs) {
    if (d.dead || W.conf.some(f => f.d === d.i) || broken(d) < .6 || !atWar(W, d)) continue;
    const foes = W.civs.filter(c => c.i !== d.i && !c.dead && W.st[c.i][d.i] === WAR), w = foes.sort((a, b) => W.score[b.i][d.i] - W.score[a.i][d.i])[0]; if (!w || W.score[w.i][d.i] < 5) continue;
    d.fell = (d.fell || 0) + 1; d.fellAt = W.t; W.conf.push({ w: w.i, d: d.i, pts: Math.round(45 + broken(d) * 75), till: W.t + 60 }); tell(W, `${d.n} capitulates. ${w.n} will dictate the peace.`, 'info', { p: d.home, i: d.cap });
    for (const c of foes) { setPeaceQuiet(W, c.i, d.i); } for (const x of W.tr) if (x.k === 'wed' && (x.a === d.i || x.b === d.i)) { const s = W.civs[x.a === d.i ? x.b : x.a]; s.cb[w.i] = W.t + 300; s.ws = Math.min(100, s.ws + 15); msg(W, s, `The house you married into has fallen. You have a claim against ${w.n}.`, 'info'); } for (const v of W.civs) if (v.lord === d.i) free(W, v);
  }
  for (const F of [...W.conf]) if (W.civs[F.w].ai || W.civs[F.w].dead || F.till < W.t) { const w = warlike(W.civs[F.w]); settle(W, F, W.civs[F.d].fell < 2 ? ['border', 'repar', 'secrets'] : Math.random() < w * .35 ? ['annex'] : ['vassal', 'repar', 'disarm', 'secrets']); } // the first defeat costs land and gold, the second the crown
}
function setPeaceQuiet(W, a, b) { W.st[a][b] = W.st[b][a] = PEACE; W.truce[a][b] = W.truce[b][a] = W.t + 200; for (const x of W.armies) if (x.path.length && (x.o === a || x.o === b)) x.path = []; }
function settle(W, F, l) {
  W.conf = W.conf.filter(f => f !== F); const w = W.civs[F.w], d = W.civs[F.d]; if (w.dead || d.dead) return; remind(W, d, ['annex', 'vassal', 'disarm', 'regime'].some(k => l.includes(k)) ? 'beaten' : 'spared', w.i); let pts = F.pts;
  if (l.includes('annex')) l = ['annex'];
  for (const k of l) {
    const T = TERMS.find(t => t.k === k); if (!T || T.c > pts) continue; pts -= T.c;
    if (k === 'annex') w.bad += 22; if (k === 'annex' && d.ai) { W.sys.forEach((s, p) => s.tiles.forEach(t => { if (t.o === d.i) Object.assign(t, { o: w.i, j: null, rs: .9, cp: 0 }); })); fall(W, d, w.i); return; }
    if (k === 'border') { let most = Math.ceil(d.s.tiles / 3); for (const s of W.sys) { const S = sphere(s.f); s.tiles.map((t, i) => t.o === d.i && !(W.sys[d.home] === s && i === d.cap) && S.nb[i].some(j => s.tiles[j].o === w.i) ? t : null).filter(Boolean).slice(0, most).forEach(t => { most--; Object.assign(t, { o: w.i, j: null, rs: .8 }); }); } }
    if (k === 'vassal' || k === 'annex') { for (const v of W.civs) if (v.lord === d.i) v.lord = w.i; d.lord = w.i; if (w.lord === d.i) w.lord = null; W.st[w.i][d.i] = W.st[d.i][w.i] = ALLY; for (const c of W.civs) if (c.i !== w.i && c.i !== d.i && W.st[d.i][c.i] === WAR && W.st[w.i][c.i] !== WAR) setPeaceQuiet(W, d.i, c.i); }
    if (k === 'repar') for (const r of ['fo', 'ma', 'cr', 'en', 'ex']) { const n = d.r[r] * .5; d.r[r] -= n; w.r[r] += n; }
    if (k === 'disarm') { W.armies = W.armies.filter(a => a.o !== d.i || a.at === d.cap); W.fleets = W.fleets.filter(f => f.o !== d.i); }
    if (k === 'regime') { d.gv = w.gv; W.op[d.i][w.i] += 50; recalc(W, d); }
    if (k === 'secrets') for (const t of d.tech.filter(t => !w.tech.includes(t) && TECH[t].age <= w.age).slice(0, 2)) learn(W, w, t);
  }
  W.armies.forEach(a => { const t = W.sys[a.p].tiles[a.at]; if (a.o === w.i && t.o === d.i) { a.at = W.sys[a.p].tiles.findIndex(x => x.o === w.i); a.path = []; } }); W.armies = W.armies.filter(a => a.at >= 0);
  d.base = d.s.tiles; d.lost = 0; d.ww = 0; d.sb = Math.max(d.sb, 35); w.ws = Math.min(100, w.ws + 15); census(W); tell(W, `The peace is signed. ${d.n} accepts the terms of ${w.n}.`, 'info'); crown(W);
}

// ---- Councils: what an AI people, or a player who delegates, decides about state, spies and war ----
// How well a form of government suits what a people believes.
const creed = (c, g) => ((x, y) => c.et[1] * x + c.et[3] * y)(...[[0, 0], [.6, 0], [.2, 1], [-.8, -.3], [.8, 0], [-1, 0], [.5, -.3], [.1, -1], [.4, -.5]][g]) / 40 + GOVTS[g].age * .15 + Math.random() * 1.2;
function statecraft(W, c) {
  const act = (n, ...a) => cmd(W, c.i, n, a), war = atWar(W, c); if (c.ai) c.sp = Math.min(c.r.fo, c.r.ma, c.r.cr) < store(c) * .15 ? 3 : c.sb < 45 ? 1 : war ? 2 : 0; const inf = c.r.inf / (1 + c.age * .3);
  if (c.doc === null || c.ax >= DOC_COST[c.dl]) act('doctrine', c.doc ?? c.f * 5 % DOCTRINE.length);
  if (inf > 35 && Math.random() < .25) { const s = [0, 1, 2].find(s => c.min[s] === null); if (s !== undefined) act('minister', pick(MINISTERS.map((m, i) => i).filter(i => MINISTERS[i].seat === s))); }
  if (inf > 110 && Math.random() < .05) { const l = GOVTS.map((_, i) => i).filter(i => GOVTS[i].age <= c.age && GOVTS[i].age > GOVTS[c.gv].age && i !== 4 || (i === 4 && warlike(c) > 1.3 && c.age > 2)); if (l.length) act('govern', l.sort((a, b) => creed(c, b) - creed(c, a))[0]); }
  if (c.cnt[7] >= 3 && c.pol[BODIES] < (c.cnt[7] >= 8 ? 3 : 2) && Math.random() < .1) act('policy', BODIES, c.pol[BODIES] + 1);
  if (c.bp) act('branch', rnd(c.bp.length)); if (c.xr) decideCross(W, c);
  if (inf > 25 && Math.random() < .3) { const want = war ? 3 : c.age > 3 ? 1 : 0; for (const k of [0, 1]) { const x = [3, 2, 1, 0].find(x => x <= want && c.ws >= POLICIES[k].o[x][2] + 3); if (x !== c.pol[k] && act('policy', k, x) === null) break; } }
  if (inf > 60 && Math.random() < .2) { if (c.sb < 45) act('decide', 2); else if (war && c.ws < 40) act('decide', 3); else if (war && c.mp < 2) act('decide', 5); else act('decide', pick([0, 1, 7])); }
  // Labour follows need.
  if (Math.random() < .1) { const l = [2, 2, 2, 2, 2], hungry = c.rate.fo < .3 * OUT(c.age); if (hungry) { l[0] = 4; l[2] = 1; l[3] = 1; } else if (war) { l[4] = 4; l[2] = 1; l[3] = 1; } else { l[3] = 3; l[4] = 1; } if (l.join() !== c.lab.join()) act('labour', l); }
  if (c.age > 6 && Math.random() < .02) act('refit', rnd(6), rnd(3), rnd(4));
}
function intrigue(W, c) {
  const act = (n, ...a) => cmd(W, c.i, n, a), l = W.civs.filter(d => met(W, c.i, d.i) && d.lord !== c.i && W.st[c.i][d.i] < PACT && (!c.ai || W.st[c.i][d.i] === WAR || might(d) > might(c) * .7 || covets(W, c, d) > -.3)); if (!l.length) return; // nobody spends spies on the harmless
  const d = l.sort((a, b) => W.op[c.i][a.i] - (W.st[c.i][a.i] === WAR ? 100 : 0) - W.op[c.i][b.i] + (W.st[c.i][b.i] === WAR ? 100 : 0))[0], n = spies(c);
  if ((c.ag[d.i] || 0) + (c.ag[c.i] || 0) !== n) { for (const k in c.ag) c.ag[k] = 0; const guard = n > 1 ? 1 : 0; act('agents', c.i, guard); act('agents', d.i, n - guard); }
  if ((c.net[d.i] || 0) > 55 && !(d.wary > W.t) && Math.random() < .3 * warlike(c)) act('mission', d.i, pick(['steal', 'steal', 'sabotage', 'unrest', 'poison', 'coup']));
}
function generalStaff(W, c) {
  const act = (n, ...a) => cmd(W, c.i, n, a), wit = c.ai ? DIFFS[W.diff].wit : .7, worlds = [...new Set(W.armies.filter(a => a.o === c.i).map(a => a.p))];
  for (const p of worlds) {
    const s = W.sys[p], S = sphere(s.f), foes = new Set(); s.tiles.forEach((t, i) => { if (t.o === c.i) for (const j of S.nb[i]) if (s.tiles[j].o >= 0 && hostile(W, s.tiles[j].o, c.i)) foes.add(s.tiles[j].o); }); const P = c.plan[p];
    if (!foes.size) { if (P) act('plan', p, null); continue; }
    // The plan follows the odds: strike at the capital when far stronger, give ground when far weaker.
    if (!P || (c.ai && Math.random() < .04)) {
      const mine_ = c.s.power, l = [...foes].map(o => W.civs[o]), theirs = sum(l.map(d => d.s.power)), x = mine_ / (theirs + 1), weak = l.sort((a, b) => a.s.power - b.s.power)[0], m = Math.random() > wit ? pick(['push', 'push', 'raid', 'bleed']) : broken(c) > .25 || x < .55 ? 'depth' : x < .85 ? 'hold' : x > 1.5 && weak.home === p ? 'spear' : 'push';
      if (!P || P.m !== m) act('plan', p, m, m === 'spear' ? weak.cap : undefined);
    }
    // Somebody always stays with the crown while an enemy is near it.
    const guard = W.armies.filter(a => a.o === c.i && a.p === p && a.at === c.cap && a.keep); let watch = p !== c.home || !c.ai || wit < .3 || guard.length;
    if (!watch) { const near_ = around(s.f, c.cap, 5), l = W.armies.filter(a => a.o === c.i && a.p === p && !a.f).sort((a, b) => armyPower(W, a) - armyPower(W, b)); if (l.length > 1 && near_.some(i => s.tiles[i].o >= 0 && hostile(W, s.tiles[i].o, c.i))) { const a = l[l.length >> 1]; if (a.at === c.cap || act('move', a.id, c.cap) === null) a.keep = 1; } }
    for (const a of W.armies) if (a.o === c.i && a.p === p) a.pl = a.keep ? 0 : 1;
  }
  if (!atWar(W, c)) for (const a of W.armies) if (a.keep && a.o === c.i) delete a.keep;
  if (c.cm.length < 1 + c.age / 3 && c.r.inf > 40) act('hire');
  for (const m of c.cm) if (!m.at) { const p = worlds.find(p => !leader(c, 'p', p)), f = W.fleets.find(f => f.o === c.i && !leader(c, 'f', f.id)); if (p !== undefined) m.at = ['p', p]; else if (f) m.at = ['f', f.id]; }
  // Keep the division designs up to date, and shaped against whoever is most dangerous.
  if (c.tp.length < 3 || (c.ai && Math.random() < .03)) { const d = threat(W, c); [0, 1, 2, 3].forEach(r => act('design', r, ROLES[r].n, shape(c, r, d && Math.random() < wit ? answerTo(W, d, r) : null))); }
  if (c.ai || c.del.war) quartermaster(W, c, act);
  marshal(W, c, act);
}
// The enemy at the gates, or else the strongest neighbour who is not a friend.
const threat = (W, c) => W.civs.filter(d => d !== c && !d.dead && (W.st[c.i][d.i] === WAR || (W.st[c.i][d.i] === PEACE && c.adj?.[d.i]))).sort((a, b) => (W.st[c.i][b.i] === WAR ? 1e9 : 0) + b.s.power - (W.st[c.i][a.i] === WAR ? 1e9 : 0) - a.s.power)[0];

// ---- Minds of the other civilisations. They play through the same commands. ----
// One piece of work on one world. Answers whether anything was started.
function develop(W, c, p) {
  if (c.s.jobs >= builders(c)) return false;
  const s = W.sys[p], S = sphere(s.f), own = [], q = c.s, T = q.tiles;
  for (const i of c.s.at.get(p) || []) if (s.tiles[i].o === c.i && !s.tiles[i].j) own.push(i);
  if (!own.length) return false;
  const go = (n, ...a) => cmd(W, c.i, n, [p, ...a]) === null, hungry = c.rate.fo < .1 * OUT(c.age) + T * .01 || c.r.fo < 15;
  const bare = own.filter(i => !s.tiles[i].b), tr = i => s.tiles[i].t;
  if (hungry) { const f = bare.find(i => TERR[tr(i)].y.fo >= 3) ?? bare.find(i => TERR[tr(i)].y.fo); if (f !== undefined && go('build', f, 'work')) return true; }
  const wild = [...new Set(own.flatMap(i => S.nb[i]))].filter(i => s.tiles[i].o === WILD && !s.tiles[i].j && (tr(i) || c.age >= 2));
  const worth = i => { const y = TERR[tr(i)].y; return (y.fo || 0) * (hungry ? 3 : 1) + (y.ma || 0) * 1.2 + (y.cr || 0) + (y.en || 0) * (c.age > 4 ? 1.4 : .4) + (y.ex || 0) * (c.age > 6 ? 5 : .5) + (y.sci || 0) * 1.6 + Math.random(); };
  if (wild.length && Math.random() < .6) { const i = wild.sort((a, b) => worth(b) - worth(a))[0]; if (go('claim', i)) return true; }
  const want = [['school', T / 6 + .5], ['shop', T / 7 + .5], ['market', T / 9], ['temple', T / 13], ['granary', T / 25], ['barracks', T / 25], ['embassy', c.age ? T / 30 : 0], ['power', c.age > 4 ? T / 18 : 0], ...HALLS.map((h, p) => [h, c.cnt[p] >= 2 ? T / 40 * Math.min(3, c.cnt[p] / 3) : 0]), ['yard', c.age > 6 ? 1 + T / 40 : 0], ['silo', c.age > 5 ? T / 40 : 0], ['battery', c.age > 6 ? T / 25 : 0], ['air', c.age > 5 ? T / 22 : 0], ['fort', T / 14]].filter(([b, n]) => q.b[b] < n).sort((a, b) => q.b[a[0]] / a[1] - q.b[b[0]] / b[1]);
  // Good land is worked; poor land takes the city's buildings.
  const poor = bare.sort((a, b) => worth(a) - worth(b))[0];
  if (poor !== undefined) { if (want.length && Math.random() < .6) { const w = want[0][0], edge_ = w === 'fort' ? bare.find(i => S.nb[i].some(j => s.tiles[j].o >= 0 && s.tiles[j].o !== c.i)) : poor; if (go('build', edge_ ?? poor, w)) return true; } else if (go('build', bare[bare.length - 1], 'work')) return true; }
  const small = own.filter(i => s.tiles[i].l < Math.min(MAXLVL, 1 + Math.ceil(c.age / 2))).sort((a, b) => s.tiles[a].l - s.tiles[b].l)[0];
  if (small !== undefined && (Math.random() < .3 || !wild.length) && go('up', small)) return true;
  // Built up everywhere: clear a worked tile when something important is missing.
  const key = want.map(w => w[0]).find(b => b === 'yard' && !q.b.yard) || want.map(w => w[0]).find(b => ['yard', 'silo', 'school', 'battery', 'air'].includes(b));
  if (poor === undefined && key && (!hungry || (key === 'yard' && !q.b.yard))) { const i = own.filter(i => s.tiles[i].b === 'work').sort((a, b) => worth(a) - worth(b))[0]; if (i !== undefined && go('raze', i)) return go('build', i, key); }
  return false;
}
// How much a ruler wants a bundle of effects.
const PRIZE = { sci: 3, cr: 2.2, ma: 2, fo: 1.6, fac: 1.6, inf: 1.2, cost: -2, claim: -2, build: .5, trade: .3, grow: .6, gdef: 1, mp: 1, org: .8, siege: .6, en: 1, ex: 1, stab: .02, ws: .01, ae: .6, hp: .8, dmg: .8, speed: .5, xp: .3, sup: .3, air: .4 };
const appeal = (c, fx) => { let v = Math.random() * .1; for (const k in fx) v += fx[k] * (k === 'gdmg' ? 1.4 * warlike(c) : PRIZE[k] || .1); return v; };
function think(W, c) {
  const L = DIFFS[W.diff], F = { war: warlike(c) }, act = (n, ...a) => cmd(W, c.i, n, a), foes = W.civs.filter(d => !d.dead && d.i !== c.i && W.st[c.i][d.i] === WAR), q = c.s, clever = () => Math.random() < L.wit;
  if (canAge(c)) act('age');
  if (!c.fo) { const l = Object.keys(FOCUS).filter(f => canFocus(c, f)); if (l.length) act('focus', clever() ? l.sort((a, b) => appeal(c, FOCUS[b].fx) - appeal(c, FOCUS[a].fx))[0] : pick(l)); }
  if (!c.wo && !foes.length && Math.random() < .03 + L.wit * .05) { const l = WONDERS.map((_, k) => k).filter(k => k > 10 && !canWonder(W, c, k)); if (l.length && has(c, wonderCost(l[0]))) act('wonder', pick(l)); }
  const worlds = [...q.at.keys()], big = c.wo ? c.wo.k : c.age > 7 ? [c.age, c.age - 1].find(k => (WONDERS[k].gate || WONDERS[k].win) && !canWonder(W, c, k)) : undefined; let hands = big !== undefined && (WONDERS[big].gate || WONDERS[big].win) && !c.wo?.paid && !has(c, wonderCost(big)) ? 0 : L.hand; // what the next age hangs on is saved up for
  for (const p of shuffle(worlds).sort((a, b) => (b === c.home) - (a === c.home)).slice(0, 4)) while (hands > 0 && develop(W, c, p)) hands--;
  if (!c.wo) {
    const k = [c.age, c.age - 1, c.age - 2].find(k => k >= 0 && !canWonder(W, c, k)), gate = k !== undefined && WONDERS[k].shared; // gates matter more than any war
    if (k !== undefined && has(c, wonderCost(k)) && (gate || (!foes.length && Math.random() < .15 + L.wit * .2))) act('wonder', k);
  }
  // Production: an army in proportion to the land, and never far behind the most dangerous neighbour; then a fleet.
  const fear = L.wit > .3 ? threat(W, c) : null, need = Math.max(3 + q.tiles * .32 * F.war * (foes.length ? 1.8 : 1), fear ? fear.s.army * (foes.includes(fear) ? 1.2 : .75) * L.wit : 0), fleetNeed = c.age < 7 || !q.b.yard ? 0 : (40 + q.tiles * 7 * F.war) * (1 + (c.age - 7) * .8);
  if (q.army > limit(c) * .95 || c.mp < 1) c.q = c.q.filter(l => l.paid || l.k === 's'); // recruits nobody can find must not hold up the shipyard
  if (c.q.length < 1 + Math.ceil(L.hand / 2)) {
    if (q.army < Math.min(need, limit(c)) && c.mp > 2) act('train', 'u', foes.length && broken(c) > .15 && clever() ? 3 : rnd(c.tp.length), 1);
    if (q.fleet < fleetNeed) { const ok = SHIPS.slice(0, 6).map((s, i) => i).filter(i => c.age >= (SHIPS[i].age || 7) && (i < 5 || q.fleet > 700)); act('train', 's', pick(ok), 1, pick(worlds.filter(p => W.sys[p].tiles.some(t => t.o === c.i && t.b === 'yard')))); }
  }
  // Swap what overflows for what is short.
  const ks = ['fo', 'ma', 'cr', ...(c.age > 4 ? ['en'] : []), ...(c.age > 6 ? ['ex'] : [])].sort((a, b) => c.r[a] - c.r[b]), lo = ks[0], hi = ks[ks.length - 1];
  for (let k = 0; k < Math.ceil(L.hand / 2); k++) if (c.r[hi] > (60 - 40 * L.wit) * COST(c.age) && c.r[hi] > c.r[lo] * (5 - 2.5 * L.wit)) act('trade', hi, lo);
  dream(W, c, act); statecraft(W, c); if (Math.random() < .3) intrigue(W, c); generalStaff(W, c); if (c.age >= 7) admiral(W, c, foes, act);
  letters(W, c); if (Math.random() < .12) envoys(W, c, foes, act);
  if (c.age >= 6 && q.b.silo && foes.length && !c.nk && Math.random() < .12) { const p = c.home, l = W.sys[p].tiles.map((t, i) => i).filter(i => W.sys[p].tiles[i].o >= 0 && hostile(W, c.i, W.sys[p].tiles[i].o)).sort((a, b) => W.sys[p].tiles[b].g - W.sys[p].tiles[a].g); if (l.length) act('strike', p, l[0]); }
}
// Peace, war and friends.
function envoys(W, c, foes, act) {
  const L = DIFFS[W.diff], live = W.civs.filter(d => met(W, c.i, d.i));
  for (const d of shuffle(foes.filter(d => live.includes(d)))) if (regard(W, c.i, d.i, 'peace') > 0) return void propose(W, c.i, d.i, 'peace');
  for (const d of shuffle([...live])) if (W.st[c.i][d.i] === PACT && W.op[c.i][d.i] < -30) return void setPeace(W, c.i, d.i, PEACE);
  if (W.t > L.calm * Math.sqrt(Math.max(1, W.pace)) && c.ws > 25 && c.sb > 35) {
    const prey = live.map(d => [covets(W, c, d) + (WONDERS[10] && d.wo && d.wo.k === 10 ? 1 : 0), d]).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0])[0];
    if (prey) { const d = prey[1]; if (!(c.cb[d.i] > W.t)) { if (!c.jus) act('justify', d.i); } else if (act('war', d.i) === null) callFriends(W, c, d); return; }
  }
  for (const d of shuffle([...live])) { const st = W.st[c.i][d.i]; if (st !== WAR && st < ALLY && W.op[c.i][d.i] > 25 && W.top !== d.i && Math.random() < .4) return void propose(W, c.i, d.i, st === PACT ? 'ally' : 'pact'); }
}
// A war is better in company: friends who also want a piece join at once, and a human friend gets a letter with money in it.
function callFriends(W, c, d) {
  const L = DIFFS[W.diff];
  for (const e of W.civs) {
    if (e === c || e === d || e.dead || e.lord !== null || W.st[c.i][e.i] < PACT || W.st[e.i][d.i] !== PEACE) continue;
    if (e.ai) { if (!atWar(W, e) && W.truce[e.i][d.i] <= W.t && !treaty(W, e.i, d.i, 'nap') && covets(W, e, d) > -.6 * L.gang - .1 && Math.random() < L.wit) setWar(W, e.i, d.i); }
    else if (e.offers.length < 3 && !legal(W, e, c, ['war', d.i])) e.offers.push({ f: c.i, k: 'deal', g: [['res', 'cr', Math.max(1, Math.floor(c.r.cr * .3))]], w: [['war', d.i]], till: W.t + 90 });
  }
}
function marshal(W, c, act) {
  const idle = W.armies.filter(a => a.o === c.i && !a.path.length && !a.f && !a.pl && !a.keep && a.or > .7);
  for (const a of idle) {
    const s = W.sys[a.p], S = sphere(s.f), P = strength(W, a);
    const raid = W.armies.find(b => b.p === a.p && s.tiles[b.at].o === c.i && hostile(W, b.o, c.i) && armyPower(W, b) < P * 1.3);
    if (raid && act('move', a.id, raid.at) === null) continue;
    let best = null;
    s.tiles.forEach((t, i) => {
      if (t.o === WILD || t.o === c.i || !hostile(W, t.o, c.i) || !S.nb[i].some(j => s.tiles[j].o === c.i || j === a.at)) return;
      const def = t.g + sum(W.armies.filter(b => b.p === a.p && b.at === i && hostile(W, b.o, c.i)).map(b => armyPower(W, b)));
      if (def * 1.15 > P) return;
      const v = (t.o >= 0 ? 12 + t.l * 4 : 7) - def / P * 8 + Math.random() * 3; if (!best || v > best[1]) best = [i, v];
    });
    if (best && act('move', a.id, best[0]) === null) continue;
    // Nothing weak enough: gather with the largest army of this world.
    const big = idle.filter(b => b.p === a.p).sort((x, y) => sum(y.u) - sum(x.u))[0];
    if (big && big !== a && s.tiles[big.at].o === c.i) act('move', a.id, big.at);
  }
}
function admiral(W, c, foes, act) {
  for (const f of W.fleets.filter(f => f.o === c.i && !f.path.length && !f.g && !f.f)) {
    const s = W.sys[f.at], V = fleetPower(W, f);
    if (sum(f.c) && orbitClear(W, f.at, c.i)) { const i = s.tiles.map((t, i) => i).filter(i => s.tiles[i].o >= 0 && hostile(W, c.i, s.tiles[i].o)).sort((a, b) => s.tiles[a].g - s.tiles[b].g)[0]; if (i !== undefined && act('land', f.id, i) === null) continue; }
    if (s.o === WILD && orbitClear(W, f.at, c.i)) {
      if (s.tiles.some(t => t.j && t.j.o === c.i)) continue;
      const i = s.tiles.map((t, i) => i).filter(i => s.tiles[i].o === WILD && s.tiles[i].t).sort((a, b) => (TERR[s.tiles[b].t].y.fo || 0) - (TERR[s.tiles[a].t].y.fo || 0))[0];
      if (i !== undefined && has(c, claimCost(c, s.tiles[i], true))) { act('claim', f.at, i); continue; }
    }
    if (foes.length && !sum(f.c) && cargoCap(W, f) >= 2) { const a = W.armies.filter(a => a.o === c.i && a.p === f.at && !a.f && !a.path.length).sort((x, y) => sum(y.u) - sum(x.u))[0]; if (a && sum(a.u) > 3) act('load', f.id, a.id); }
    let best = null;
    for (const [p, d] of near(W, f.at, 5)) {
      const q = W.sys[p], bat = batteries(W, p), def = sum(W.fleets.filter(g => g.at === p && hostile(W, g.o, c.i)).map(g => fleetPower(W, g))) + sum(Object.entries(bat).filter(([o]) => hostile(W, +o, c.i)).map(([, n]) => n * 60));
      if (def * 1.2 > V) continue;
      const v = (q.o === WILD ? !q.tiles.length || q.tiles.some(t => t.o === WILD && t.t) ? 10 : -9 : q.o >= 0 && hostile(W, q.o, c.i) ? 14 : q.o === c.i ? (def ? 20 : 0) : -9) - d * 2.5 + Math.random() * 2; if (v > 2 && (!best || v > best[1])) best = [p, v];
    }
    if (best && best[0] !== f.at) act('fleet', f.id, best[0]);
    else { const big = W.fleets.filter(g => g.o === c.i && !g.g).sort((x, y) => fleetValue(y.s) - fleetValue(x.s))[0]; if (big && big.at !== f.at) act('fleet', f.id, big.at); }
  }
}
function near(W, from, n) { const d = new Map([[from, 0]]); for (const [u, k] of d) if (k < n) for (const v of W.sys[u].links) if (!d.has(v)) d.set(v, k + 1); return d; }

// Drop-in seats for online play: a newcomer takes over an AI people, and the AI resumes when they leave.
function takeSeat(W, name) {
  const c = W.civs.find(c => c.ai && !c.dead); if (!c) return -1;
  Object.assign(c, { ai: false, who: String(name).replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 18) || 'Player', msg: [], offers: [], gov: [], del: { state: false, spies: false, war: false } });
  tell(W, `${c.who} now leads ${c.n}.`, 'info'); return c.i;
}
function leaveSeat(W, i) { const c = W.civs[i]; if (!c || c.ai) return; tell(W, `${c.who} has left. Their council rules ${c.n}.`, 'info'); Object.assign(c, { ai: true, who: null, autoR: true }); }

// ---- The adviser: what is coming, why, and what can be done about it. Read-only, from the same functions that make it happen, so that it can run on the page too ----
// Answers are kept until the world moves on or the people does something.
const counsel = new WeakMap(), asked = (W, c, k, f) => {
  const sign_ = [W.n, c.res, c.fo, c.pol, c.min, c.lab, c.gv, c.wq.length, c.q.length, c.s.jobs, c.offers.length, c.ev && c.ev.i, c.oo, c.xr && c.xr.i, c.or, Math.round(sum(Object.values(c.r)))].join(); let m = counsel.get(W); if (!m) counsel.set(W, m = new Map());
  const key = k + c.i, old = m.get(key); if (old && old[0] === sign_) return old[1]; const v = f(); m.set(key, [sign_, v]); return v;
};
// Seconds until something that drifts by a share k of the gap each second goes from x past line on its way to goal, or null.
const driftTo = (x, goal, line, k) => x <= line ? 0 : goal >= line ? null : Math.round(Math.log((x - goal) / (line - goal)) / -Math.log(1 - k));
const settling = l => clamp(sum(l.map(x => x[1])), 0, 100), costing = (c, cost) => { const l = Object.entries(cost).filter(([k, n]) => c.r[k] < n); return l.length ? `Needs ${l.map(([k, n]) => `${n} ${RES[k].toLowerCase()}, you have ${Math.floor(c.r[k])}`).join(' and ')}` : null; };
const per = n => `${n < 0 ? '−' : '+'}${Math.abs(n) < 10 ? +Math.abs(n).toFixed(Math.abs(n) < 1 ? 2 : 1) : Math.round(Math.abs(n))}`, few = (l, n = 6) => l.sort((a, b) => !!a.no - !!b.no || b.v - a.v).slice(0, n).map(({ v, ...x }) => x);
// Own ground at rest, as [world, place, tile].
const ownLand = (W, c) => [...c.s.at].flatMap(([p, l]) => l.filter(i => W.sys[p].tiles[i].o === c.i && !W.sys[p].tiles[i].j && !besieged(W, p, i, c.i)).map(i => [p, i, W.sys[p].tiles[i]]));
// Everything that moves stability, each with what it would head for.
function calming(W, c) {
  const l = mood(W, c), goal = settling(l), raw = sum(l.map(x => x[1])), inf = n => ({ inf: ip(c, n) }), out = [], stab = fx => fx.stab || 0;
  const add = (x, d, cost, act, open, no, gain) => { if (d > .5) out.push({ x, v: d, gain: gain || `Heads for ${Math.round(clamp(raw + d, 0, 100))}% instead of ${Math.round(goal)}%`, ...(cost && { cost }), act, open, no: no || (cost && costing(c, cost)) || null }); };
  for (const s of [0, 1, 2]) { const now = c.min[s] === null ? 0 : stab(MINISTERS[c.min[s]].fx), k = MINISTERS.map((_, i) => i).filter(i => MINISTERS[i].seat === s).sort((a, b) => stab(MINISTERS[b].fx) - stab(MINISTERS[a].fx))[0]; add(`Appoint ${MINISTERS[k].n}, ${MINISTERS[k].t.toLowerCase()}`, stab(MINISTERS[k].fx) - now, inf(35), ['minister', k], ['realm', 'gov']); }
  POLICIES.forEach((P, k) => { const now = stab(P.o[c.pol[k]][1]), x = P.o.map((_, i) => i).filter(i => !(P.o[i][3] > c.cnt[7])).sort((a, b) => stab(P.o[b][1]) - stab(P.o[a][1]))[0]; add(`${P.n}: ${P.o[x][0].toLowerCase()}`, stab(P.o[x][1]) - now, inf(25), ['policy', k, x], ['realm', 'gov'], c.ws < P.o[x][2] ? `Needs ${P.o[x][2]} war support` : null); });
  { const g = GOVTS.map((_, i) => i).filter(i => GOVTS[i].age <= c.age).sort((a, b) => GOVTS[b].stab - GOVTS[a].stab)[0], d = GOVTS[g].stab - GOVTS[c.gv].stab; add(`Become a ${GOVTS[g].n.toLowerCase()}, 20 lower at first`, d, inf(60), ['govern', g], ['realm', 'gov'], c.sb < 45 ? 'The change itself would bring you down' : null); }
  { const D = DECISIONS[2], up = Math.round(Math.min(100 - c.sb, D.stab)); add(D.n, up * .5, inf(D.c), ['decide', 2], ['realm', 'decide'], c.cd[2] > W.t ? `Again in ${span(c, c.cd[2] - W.t)}` : null, `+${up} now${goal < COUP && c.sb >= COUP ? `, ${span(c, driftTo(clamp(c.sb + D.stab, 0, 100), goal, COUP, .015) - driftTo(c.sb, goal, COUP, .015))} more` : ''}`); }
  { const f = Object.keys(FOCUS).filter(f => stab(FOCUS[f].fx) > 0 && canFocus(c, f)).sort((a, b) => stab(FOCUS[b].fx) - stab(FOCUS[a].fx))[0]; if (f && c.fo !== f) add(`Focus: ${FOCUS[f].n}`, stab(FOCUS[f].fx), null, ['focus', f], ['focus'], c.fo ? `Would drop the work on ${FOCUS[c.fo].n}` : null); }
  { const has_ = Math.min(18, Math.round(c.s.b.temple / Math.max(4, c.s.tiles) * 200)), d = Math.min(18, Math.round((c.s.b.temple + 1) / Math.max(4, c.s.tiles) * 200)) - has_, l = d > 0 ? ownLand(W, c).find(x => !x[2].b) : null; if (d > 0) add(`Build a ${BUILD.temple.n[era(c.age)].toLowerCase()}`, d, buildCost(c, 'temple'), l && ['queue', l[0], l[1], 'temple'], ['build'], l ? null : 'No free ground'); }
  if (c.ww > 2) for (const d of W.civs) if (!d.dead && W.st[c.i][d.i] === WAR) { const now = Math.min(40, Math.round(c.ww)), yes = !d.ai || regard(W, d.i, c.i, 'peace') > 0; add(`Offer ${d.n} peace`, now - Math.min(40, Math.round(c.ww * .5)), null, ['offer', d.i, 'peace'], ['nations', 'n' + d.i], yes ? null : 'They would refuse today'); }
  { const ox = Math.min(35, Math.round((c.ox || 0) * 1.5)); if (ox > 2) add('Take no more land for a while', ox, null, null, null, null, `+${ox} in ${Math.round(c.ox / (.02 + c.s.tiles * .0002) / 60)} min`); }
  if (c.pol[OCCUPIED] !== 0 && c.s.rs > 1) add('Self-rule for occupied lands', 1, inf(25), ['policy', OCCUPIED, 0], ['realm', 'gov'], null, `Resistance fades ${Math.round((OCCUPY[0].fade / OCCUPY[c.pol[OCCUPIED]].fade - 1) * 100)}% faster`);
  if (c.r.fo <= 0 && c.rate.fo < 0) add('Feed the people', 30, null, null, ['stores']); if (c.r.cr <= 0 && c.rate.cr < 0) add('Pay the soldiers', 15, null, null, ['stores']);
  return { goal, raw, fix: few(out) };
}
// Ways to earn more of one good, or to need less of it.
function earning(W, c, r) {
  const out = [], q = c.s, grip = (.8 + c.sb * .004) * boost(W, c) * (1 - girth(c)) * (r === 'fo' ? 1 - W.wint : 1), base = q.y[r] + ({ ma: .25, en: .1, ex: .03 }[r] || 0) * OUT(c.age) + (r === 'cr' ? c.pop * .011 * OUT(c.age) : 0), up = Math.max(.2, 1 + mod(c, r)) * grip;
  const add = (x, d, cost, act, open, no, gain) => { if (d > 0) out.push({ x, v: d, gain: gain || `${per(d)} ${RES[r].toLowerCase()} ${each(c)}`, ...(cost && { cost }), act, open, no: no || (cost && costing(c, cost)) || null }); };
  { const k = LABOUR.findIndex(l => l.includes(r, 1)), l = [...c.lab]; if (k >= 0 && l[k] < 4) { let n = 0; while (l[k] < 4) { const from = l.map((v, i) => i).filter(i => i !== k && l[i] > 1).sort((a, b) => l[b] - l[a])[0]; if (from === undefined) break; l[from]--; l[k]++; n++; } add(`More hands to the ${LABOUR[k][0].toLowerCase()}`, base * .15 * n * grip, null, ['labour', l], ['realm', 'work']); } }
  { const b = { cr: 'market', en: c.age > 4 ? 'power' : null }[r] || 'work', best = BUILD[b] && ownLand(W, c).filter(x => !x[2].b).map(([p, i, t]) => [((tileYield(c, { ...t, b })[r] || 0) - (tileYield(c, t)[r] || 0)) * up, p, i, t]).sort((a, b) => b[0] - a[0])[0]; if (best) add(`Build a ${shopName(b, best[3], c.age).toLowerCase()}`, best[0], buildCost(c, b), ['queue', best[1], best[2], b], ['build']); }
  if (r === 'fo') add(DECISIONS[0].n, base * .3 * grip, { inf: ip(c, DECISIONS[0].c) }, ['decide', 0], ['realm', 'decide'], c.cd[0] > W.t ? `Again in ${span(c, c.cd[0] - W.t)}` : null, `${per(base * .3 * grip)} food ${each(c)} for ${span(c, DECISIONS[0].d)}`);
  if (r !== 'inf') { const n = Math.round(10 * COST(c.age)), a = ['fo', 'ma', 'cr', 'en', 'ex'].filter(k => k !== r && c.r[k] >= n * rateOf(c) && c.rate[k] >= 0).sort((a, b) => c.r[b] - c.r[a])[0]; if (a) add(`Trade ${RES[a].toLowerCase()} for ${RES[r].toLowerCase()}`, n / 200, { [a]: n * rateOf(c) }, ['trade', a, r], ['stores'], null, c.rate[r] < 0 ? `+${n}, lasts ${span(c, n / -c.rate[r])} longer` : `+${n} now`); }
  if (r === 'cr' && q.army > 5) { const a = W.armies.filter(a => a.o === c.i && !a.f && W.sys[a.p].tiles[a.at].o === c.i).sort((a, b) => armyPower(W, a) - armyPower(W, b))[0]; if (a) add(`Send home ${a.n || 'the weakest army'}`, Math.min(sum(a.u), q.army - 4) * .05 * OUT(c.age), null, ['disband', a.id], ['recruit', 'land']); }
  return few(out, 4);
}
// What one people can do about a galactic crisis: build what it asks for, meet its fleets, or call on others.
function rescue(W, c) {
  const X = CRISES[W.cris.i], out = [], K = crisisNow(W);
  if (X.cure) {
    const need = Math.max(0, Math.ceil(K.b - K.a)), step = `${Math.floor(K.a)} of ${K.b} becomes ${Math.floor(K.a) + 1}`, b = { school: 'school', temple: 'temple', bloom: 'grove' }[X.cure[0]];
    if (b) { const l = ownLand(W, c), at = l.find(x => !x[2].b), no = c.age < (BUILD[b].age || 0) || (BUILD[b].path !== undefined && c.cnt[BUILD[b].path] < 2) ? `Needs 2 ${PATHS[BUILD[b].path]?.n || ''} discoveries` : at ? costing(c, buildCost(c, b)) : 'No free ground: clear a worked territory first'; out.push({ x: `Build a ${BUILD[b].n[era(c.age)].toLowerCase()}`, v: 5, gain: b === 'grove' ? 'Its land comes into bloom, again and again' : step, cost: buildCost(c, b), act: at ? ['queue', at[0], at[1], b] : null, open: ['build'], no }); }
    if (X.cure[0] === 'ley') { const s = W.sys[c.home], nb = sphere(s.f).nb, i = (c.s.at.get(c.home) || []).flatMap(i => nb[i]).find(j => s.tiles[j].ly && s.tiles[j].o === WILD && !s.tiles[j].j); out.push({ x: i === undefined ? 'Find a ley node' : `Claim the ley node in ${placeName(W, c.home, i)}`, v: 5, gain: step, cost: i === undefined ? undefined : claimCost(c, s.tiles[i], false), act: i === undefined ? null : ['queue', c.home, i, 'claim'], open: ['maps'], no: i === undefined ? 'None beside your land' : costing(c, claimCost(c, s.tiles[i], false)) }); }
  } else {
    const foes = W.fleets.filter(f => f.cz), mine_ = W.fleets.filter(f => f.o === c.i && !f.f && sum(f.s) > 0).sort((a, b) => fleetPower(W, b) - fleetPower(W, a))[0];
    if (mine_) { const V = fleetPower(W, mine_), l = foes.map(f => [lanePath(W, mine_.at, f.at)?.length ?? 99, fleetPower(W, f), f]).sort((a, b) => (a[1] > V) - (b[1] > V) || a[0] - b[0])[0]; if (l) out.push({ x: `Send your strongest fleet to ${W.sys[l[2].at].n}`, v: 5, gain: `${Math.round(V)} strong against ${Math.round(l[1])}`, act: ['fleet', mine_.id, l[2].at], open: ['space', 'space'], no: l[1] > V * 1.3 ? `They are ${(l[1] / Math.max(1, V)).toFixed(1)} times as strong` : null }); }
    if (!mine_ || foes.some(f => fleetPower(W, f) > fleetPower(W, mine_))) { const k = [4, 3, 2, 1, 0].find(k => c.age >= (SHIPS[k].age || 7)), p = [...c.s.at.keys()].find(p => W.sys[p].tiles.some(t => t.o === c.i && t.b === 'yard')); out.push({ x: k === undefined ? 'Build ships' : `Build a ${SHIPS[k].n.toLowerCase()}`, v: 3, gain: k === undefined ? 'You have no fleet' : `+${Math.round(SHIPS[k].v * fleetTech(W, c.i))} strength`, cost: k === undefined ? undefined : shipCost(c, k), act: k === undefined || p === undefined ? null : ['train', 's', k, 1, p], open: ['space', 'ships'], no: k === undefined ? `Opens in the ${AGES[7].n}` : p === undefined ? 'Needs a launch complex' : costing(c, shipCost(c, k)) }); }
  }
  const no = noAppeal(W, c), n = helpers(W, c).length; out.push({ x: 'Call on the other peoples', v: 4, gain: `${n} would answer${X.cure ? `, one ${X.cure[2].replace(/s of .*|s$/, '')} each` : ' with their fleets'}`, cost: { inf: ip(c, 30) }, act: ['appeal'], open: ['nations'], no: no || costing(c, { inf: ip(c, 30) }) });
  return out;
}
// The best thing the builders could start on now, as [world, place, work, words], or null.
function bestWork(W, c) {
  const own = ownLand(W, c), hungry = c.rate.fo < .1 * OUT(c.age) + c.s.tiles * .01, l = [], q = c.s; if (!own.length) return null;
  const worth = t => { const y = TERR[t.t].y; return (y.fo || 0) * (hungry ? 3 : 1) + (y.ma || 0) * (c.rate.ma < c.rate.fo ? 1.8 : 1.2) + (y.cr || 0) + (y.en || 0) * (c.age > 4 ? 1.4 : .4) + (y.ex || 0) * (c.age > 6 ? 5 : .5) + (y.sci || 0) * 1.6 + (t.ly ? 1 : 0); };
  const add = (v, p, i, w, x) => { try { const J = jobOf(W, c, p, i, w); if (has(c, J.cost)) l.push([v, p, i, w, x]); } catch { } };
  const want = q.tiles > 2 ? [['school', q.tiles / 6 + .5, 'knowledge opens the next age'], ['shop', q.tiles / 7 + .4, 'builds and trains faster'], ['market', q.tiles / 9, 'wealth pays for land'], ['temple', q.tiles / 13, 'influence and order']].find(([b, n]) => q.b[b] < n) : null;
  const bare = own.filter(x => !x[2].b).sort((a, b) => worth(b[2]) - worth(a[2]));
  if (want && bare.length) { const [p, i] = bare.at(-1); add(5, p, i, want[0], want[2]); }
  if (bare.length) { const [p, i, t] = bare[0]; add(hungry && TERR[t.t].y.fo ? 9 : 3 + worth(t) / 3, p, i, 'work', hungry && TERR[t.t].y.fo ? 'your people eat more than they grow' : 'worked land yields double'); }
  { const [p, l_] = [c.home, c.s.at.get(c.home) || []], s = W.sys[p], nb = sphere(s.f).nb, wild = [...new Set(l_.flatMap(i => nb[i]))].filter(i => s.tiles[i].o === WILD && !s.tiles[i].j && (s.tiles[i].t || c.age > 1)).sort((a, b) => worth(s.tiles[b]) - worth(s.tiles[a]))[0]; if (wild !== undefined) add(4 + worth(s.tiles[wild]) / 4, p, wild, 'claim', 'more land, more of everything'); }
  { const x = own.filter(x => x[2].l < Math.min(MAXLVL, 1 + Math.ceil(c.age / 2))).sort((a, b) => a[2].l - b[2].l || worth(b[2]) - worth(a[2]))[0]; if (x) add(2, x[0], x[1], 'up', 'room for people'); }
  const b = l.sort((a, b) => b[0] - a[0])[0]; return b ? b.slice(1) : null;
}
const workName = (W, c, p, i, w) => w === 'claim' ? `Claim ${placeName(W, p, i)}` : w === 'up' ? `Raise ${placeName(W, p, i)}` : `Build a ${shopName(w, W.sys[p].tiles[i], c.age).toLowerCase()}`;
const bestFocus = c => Object.keys(FOCUS).filter(f => canFocus(c, f)).sort((a, b) => (FOCUS[b].fac !== undefined) - (FOCUS[a].fac !== undefined) || Object.values(FOCUS[b].fx || {}).length - Object.values(FOCUS[a].fx || {}).length)[0];
// → [{ k, sev, x, eta, why, fix, … }], most urgent first. k: coup revolt starve full broke desert supply raid losing outgrown idle crisis. sev: 3 now, 2 soon, 1 worth a look, 0 for the record. eta: seconds, or null.
// Extra: r (the good) for starve, full, broke and desert; from, to and line for coup and revolt; p, i a place; f a people; what (research, focus, builders) for idle. A fix has x, gain, cost, act, open, no; blocked ones come last.
const outlook = (W, c) => asked(W, c, 'o', () => {
  const out = [], q = c.s, put = (k, sev, x, eta, why, fix, o) => out.push({ k, sev, x, eta, why, fix, ...o }); if (c.dead || W.over) return out; const mins = t => span(c, t), worst = (l, n = 4) => l.filter(x => x[1] < -1e-9).sort((a, b) => a[1] - b[1]).slice(0, n);
  { const { goal, fix } = calming(W, c), now = Math.round(c.sb), to = Math.round(goal), why = worst(breakdown(W, c, 'sb')), o = { from: now, to };
    if (c.sb < REVOLT || (c.sb < COUP && goal < REVOLT)) put('revolt', 3, `Order has broken down at ${now}%. Land may throw out your officials at any moment${goal >= REVOLT ? ', though it is recovering' : ''}.`, 0, why, fix, { ...o, line: REVOLT });
    else if (goal < COUP) { const t = driftTo(c.sb, goal, COUP, .015); put('coup', t < 90 ? 3 : 2, t ? `Stability is falling from ${now}% to ${to}%. In ${mins(t)} it passes ${COUP}%: rivals can stage a coup${goal < REVOLT ? ', and soon after land revolts' : ''}.` : `Stability is ${now}%. Rivals can stage a coup below ${COUP}%.`, t, why, fix, { ...o, line: COUP }); } }
  if (c.rate.fo < 0) { const t = Math.round(c.r.fo / -c.rate.fo); if (t < 240) put('starve', t < 45 ? 3 : t < 120 ? 2 : 1, t ? `Food runs out in ${mins(t)}. Then people starve and order falls by 30.` : 'The stores are empty and people are starving.', t, worst(breakdown(W, c, 'fo')), earning(W, c, 'fo'), { r: 'fo' }); }
  if (c.rate.cr < 0) { const t = Math.round(c.r.cr / -c.rate.cr); if (t < 240) put(q.army > 4 ? 'desert' : 'broke', t < 45 ? 3 : 2, t ? `Wealth runs out in ${mins(t)}.${q.army > 4 ? ' Unpaid soldiers lose heart and leave.' : ''}` : 'The treasury is empty. Soldiers are unpaid and walking home.', t, worst(breakdown(W, c, 'cr')), earning(W, c, 'cr'), { r: 'cr' }); }
  if (c.age > 4 && c.r.en < 20 * COST(c.age) && c.rate.en < .05 * OUT(c.age)) put('broke', 1, 'Energy is scarce. Warheads, ships and air bases need it.', null, worst(breakdown(W, c, 'en')), earning(W, c, 'en'), { r: 'en' });
  { const cap = store(c), l = RUN.filter(k => c.rate[k] > 0 && c.r[k] >= cap * .97); if (l.length) { const lost = l.map(k => [RES[k], +c.rate[k].toFixed(2)]).sort((a, b) => b[1] - a[1]), fix = [], short = ['fo', 'ma', 'cr', ...(c.age > 4 ? ['en'] : []), ...(c.age > 6 ? ['ex'] : [])].filter(k => !l.includes(k)).sort((a, b) => c.r[a] - c.r[b])[0], b = bestWork(W, c), n = Math.round(10 * COST(c.age));
    if (b && q.jobs < builders(c)) fix.push({ x: workName(W, c, b[0], b[1], b[2]), v: 3, gain: 'Uses the builders and the stores', cost: jobOf(W, c, b[0], b[1], b[2]).cost, act: ['queue', b[0], b[1], b[2]], open: ['build'], no: null });
    if (short) fix.push({ x: `Trade ${RES[l[0]].toLowerCase()} for ${RES[short].toLowerCase()}`, v: 2, gain: `+${n} ${RES[short].toLowerCase()}`, cost: { [l[0]]: n * rateOf(c) }, act: ['trade', l[0], short], open: ['stores'], no: null });
    { const g = ownLand(W, c).find(x => !x[2].b); fix.push({ x: `Build a ${BUILD.granary.n[era(c.age)].toLowerCase()}`, v: 1, gain: `Room for ${Math.round(40 * COST(c.age))} more of everything`, cost: buildCost(c, 'granary'), act: g ? ['queue', g[0], g[1], 'granary'] : null, open: ['build'], no: g ? costing(c, buildCost(c, 'granary')) : 'No free ground' }); }
    const flow = Math.max(c.spv || 0, sum(l.map(k => c.rate[k])) / COST(c.age));
    SURPLUS.forEach((S, k) => { if (k !== spOf(c)) fix.push({ x: `Surplus into ${S.n.toLowerCase()}`, v: k === 1 && c.sb < 50 || k === 2 && atWar(W, c) ? 2.5 : .5, gain: k === 0 ? `${per(spillOf(c, flow))} knowledge ${each(c)}` : k === 1 ? `+${Math.min(12, Math.round(flow * 1.5))} stability, ${per(flow * .012)} influence ${each(c)}` : k === 3 ? `${per(flow * COST(c.age) / rateOf(c))} ${each(c)} of what is scarcest` : `${per(flow * .012)} manpower ${each(c)}`, act: ['surplus', k], open: ['stores'], no: null }); });
    put('full', l.length > 2 ? 1 : 0, `The stores are full. ${l.map(k => RES[k]).join(', ').replace(/, ([^,]*)$/, ' and $1')} ${l.length > 1 ? 'spill' : 'spills'} over into ${SURPLUS[spOf(c)].n.toLowerCase()}.`, null, lost, few(fix), { r: l[0] }); } }
  { const l = W.armies.filter(a => a.o === c.i && a.su < .5); if (l.length) { const a = l.sort((x, y) => x.su - y.su)[0], d = supplyMap(W, c, a.p), P = sphere(W.sys[a.p].f).pts, to = [...d].filter(([i, n]) => n <= Math.max(1, reach(c, W.sys[a.p].f) - 1) && W.sys[a.p].tiles[i].o === c.i).map(([i]) => [dot3(P[i], P[a.at]), i]).sort((x, y) => y[0] - x[0]).slice(0, 4).find(x => x[1] === a.at || landPath(W, a, x[1])), t = a.su > .15 ? Math.round(Math.log(a.su / .15) / .05) : 0;
    put('supply', a.su < .15 ? 3 : 2, `${l.length > 1 ? `${l.length} armies are` : `${a.n || 'An army'} is`} short of supply at ${placeName(W, a.p, a.at)}.${a.su < .15 ? ' Soldiers are dying of it.' : ''}`, t, [['Supply', Math.round(a.su * 100)], ['Strength lost to it', -Math.round((.5 - .5 * a.su) * 100)]], few([to && { x: `Pull back to ${placeName(W, a.p, to[1])}`, v: 2, gain: 'Full supply there', act: ['move', a.id, to[1]], open: null, no: to[1] === a.at ? 'Already there' : null }, { x: 'Take the land between, or build barracks near the front', v: 1, gain: `Supply reaches ${reach(c, W.sys[a.p].f)} territories from a base`, act: null, open: ['build'], no: null }].filter(Boolean)), { p: a.p, i: a.at }); } }
  if (c.rd) { const R = c.rd, have = Math.round(guardAt(W, c, R.p, R.i)), t = Math.max(0, Math.round(R.till - W.t)), safe = have >= R.g, l = safe ? [] : W.armies.filter(a => a.o === c.i && a.p === R.p && !a.f && a.at !== R.i && (a.path.at(-1) !== R.i)).map(a => { const path = landPath(W, a, R.i), s = path ? Math.round(marchTime(W, a, path)) : 999; return { x: `Send ${a.n || 'an army'}`, v: s < t ? 100 + strength(W, a) : 1, gain: `${Math.round(have + strength(W, a))} strong instead of ${have}`, act: ['move', a.id, R.i], open: null, no: s < t ? null : path ? `Needs ${span(c, s)} to get there` : 'No way there' }; });
    put('raid', safe ? 1 : 3, `Raiders reach ${placeName(W, R.p, R.i)} in ${span(c, t)}.${safe ? ' The guard there can hold.' : ''}`, t, [['Raiders', R.g], ['Your guard', have]], few(l, 3), { p: R.p, i: R.i }); }
  { const foes = W.civs.filter(d => !d.dead && W.st[c.i][d.i] === WAR), b = broken(c), theirs = sum(foes.map(d => d.s.power)), x = q.power / (theirs + 1); if (foes.length && (b > .2 || x < .6 || c.ws < 20)) {
    const F = foes.sort((a, b) => b.s.power - a.s.power)[0], fix = foes.map(d => { const v = regard(W, d.i, c.i, 'peace'); return { x: `Offer ${d.n} peace`, v: 5 + v / 100, gain: 'They would accept', act: ['offer', d.i, 'peace'], open: ['nations', 'n' + d.i], no: !d.ai ? null : v > 0 ? null : 'They would refuse today' }; });
    if (c.s.at.has(c.home) && c.plan[c.home]?.m !== 'depth') fix.push({ x: 'Defend in depth', v: 3, gain: 'Digs in 60% faster and takes back only your own land', act: ['plan', c.home, 'depth'], open: ['plans', 'plans'], no: W.armies.some(a => a.o === c.i && a.p === c.home) ? null : 'No army there' }); if (c.q.length < 8 && c.mp > 2) fix.push({ x: `Raise another ${c.tp[0].n.toLowerCase()} division`, v: 2, gain: `+${Math.round(unitValue(c.tp[0].u) * OUT(c.age))} strength`, cost: unitCost(c, c.tp[0].u), act: ['train', 'u', 0, 1], open: ['recruit', 'land'], no: costing(c, unitCost(c, c.tp[0].u)) });
    put('losing', b > .45 || x < .35 ? 3 : 2, b > .2 ? `You have lost ${Math.round((1 - q.tiles / Math.max(1, c.base)) * 100)}% of your land to ${F.n}. At ${Math.round(b / .6 * 100)}% of the way to surrender.` : c.ws < 20 ? 'Your people no longer support this war.' : `${F.n} fields ${x > 0 ? (1 / x).toFixed(1) : 'many'} times your strength.`, null, [['Your armies', Math.round(q.power)], ['Theirs', Math.round(theirs)], ['War support', Math.round(c.ws)], ['War weariness', -Math.round(c.ww)]], few(fix), { f: F.i }); } }
  { const H = W.hist, now = H.at(-1), old = H[Math.max(0, H.length - 11)], d = now && old !== now && W.civs.filter(d => met(W, c.i, d.i) && d.lord !== c.i && c.lord !== d.i && W.st[c.i][d.i] !== ALLY && might(d) > might(c) * 1.5 && (c.adj?.[d.i] || c.age > 7)).sort((a, b) => might(b) - might(a))[0];
    if (d) { const g = i => old[i] && now[i] ? now[i][2] / Math.max(1, old[i][2]) - 1 : 0, a = g(d.i), b = g(c.i), risk = danger(W, c, d), x = might(d) / (might(c) + 1); if (a > b || risk > 1) { const friend = W.civs.filter(e => e !== d && e !== c && e.ai && !e.dead && met(W, c.i, e.i) && W.st[c.i][e.i] === PEACE).map(e => [regard(W, e.i, c.i, 'pact'), e]).sort((a, b) => b[0] - a[0])[0], fix = [];
      if (friend) fix.push({ x: `Sign a pact with ${friend[1].n}`, v: 3, gain: 'They would accept', act: ['offer', friend[1].i, 'pact'], open: ['nations', 'n' + friend[1].i], no: friend[0] > 0 ? null : 'They would refuse today' }); if (W.st[c.i][d.i] === PEACE && !treaty(W, c.i, d.i, 'nap')) { const ok = d.ai && !barred(W, c, d, [['treaty', 'nap']], []) && verdict(W, c, d, [['treaty', 'nap']], []) >= 0; fix.push({ x: `Agree non-aggression with ${d.n}`, v: 4, gain: 'No war between you until it is torn up', act: ['deal', d.i, [['treaty', 'nap']], []], open: ['nations', 'deal'], no: ok ? null : 'They would refuse today' }); }
      put('outgrown', risk > 1 ? 2 : 1, `${d.n} has ${x.toFixed(1)} times your strength${a > b ? ' and grows faster' : ''}.${risk > 1 ? ' They want your land.' : ''}`, null, [[`Their growth in ${span(c, 300)}, %`, Math.round(a * 100)], ['Yours, %', Math.round(b * 100)]], few(fix), { f: d.i }); } } }
  if (!c.res && !c.autoR) { const t = nextTech(c); if (t) put('idle', 1, 'Nobody is studying anything.', null, [[`Knowledge ${each(c)}, unused`, +c.rate.sci.toFixed(2)]], [{ x: `Study ${TECH[t].n}`, gain: `Known in ${mins(Math.round((techCost(W, c, t) - (c.pr[t] || 0)) / Math.max(.01, c.rate.sci)))}`, act: ['research', t], open: ['research', 'hand'], no: null }], { what: 'research' }); }
  if (!c.fo) { const f = bestFocus(c); if (f) put('idle', 1, 'Your people have no focus.', null, [], [{ x: FOCUS[f].n, gain: fxText(FOCUS[f].fx || {}) || 'A gift', act: ['focus', f], open: ['focus'], no: null }], { what: 'focus' }); }
  { const free_ = builders(c) - q.jobs; if (free_ > 0 && !c.wq.length && !(c.gov.length && c.gov.includes(c.home))) { const b = bestWork(W, c); if (b) put('idle', free_ > 1 ? 1 : 0, `${free_} of ${builders(c)} builders have nothing to do.`, null, [], [{ x: workName(W, c, b[0], b[1], b[2]), gain: b[3][0].toUpperCase() + b[3].slice(1), cost: jobOf(W, c, b[0], b[1], b[2]).cost, act: ['queue', b[0], b[1], b[2]], open: ['build'], no: null }], { what: 'builders', p: b[0], i: b[1] }); } }
  if (atWar(W, c)) { const l = spirit(W, c), goal = settling(l), low = 25; if (goal < low && c.ws < 60) { const t = driftTo(c.ws, goal, low, .012), fix = [], raw = sum(l.map(x => x[1])), D = DECISIONS[3], lift = x => `Heads for ${Math.round(clamp(raw + x, 0, 100))}% instead of ${Math.round(goal)}%`;
      fix.push({ x: D.n, v: 3, gain: `+${Math.round(Math.min(100 - c.ws, D.ws))} now`, cost: { inf: ip(c, D.c) }, act: ['decide', 3], open: ['realm', 'decide'], no: c.cd[3] > W.t ? `Again in ${span(c, c.cd[3] - W.t)}` : costing(c, { inf: ip(c, D.c) }) });
      for (const s of [0, 1, 2]) { const v = k => k === null ? 0 : MINISTERS[k].fx.ws || 0, k = MINISTERS.map((_, i) => i).filter(i => MINISTERS[i].seat === s).sort((a, b) => v(b) - v(a))[0], d = v(k) - v(c.min[s]); if (d > 0) fix.push({ x: `Appoint ${MINISTERS[k].n}, ${MINISTERS[k].t.toLowerCase()}`, v: 2 + d / 100, gain: lift(d), cost: { inf: ip(c, 35) }, act: ['minister', k], open: ['realm', 'gov'], no: costing(c, { inf: ip(c, 35) }) }); }
      for (const d of W.civs) if (!d.dead && W.st[c.i][d.i] === WAR) fix.push({ x: `Offer ${d.n} peace`, v: 4, gain: lift(Math.round(c.ww * 1.2) - Math.round(c.ww * .6)), act: ['offer', d.i, 'peace'], open: ['nations', 'n' + d.i], no: !d.ai || regard(W, d.i, c.i, 'peace') > 0 ? null : 'They would refuse today' });
      put('weary', t < 60 ? 2 : 1, `War support ${c.ws < low ? 'is' : 'is falling'} ${c.ws < low ? '' : `from ${Math.round(c.ws)}% `}to ${Math.round(c.ws < low ? c.ws : goal)}%. Below ${low}% the realm gives up sooner, and armies fight worse at every step down.`, t, worst(breakdown(W, c, 'ws')), few(fix), { from: Math.round(c.ws), to: Math.round(goal), line: low }); } }
  { const K = crisisNow(W); if (K) { const t = Math.max(0, Math.round(900 - (W.t - W.cris.t))); put('crisis', t < 240 ? 3 : 2, `${K.n}: ${K.b ? `${Math.floor(K.a)} of ${K.b} ${K.w}, by all peoples together` : `${K.a} ${K.w}`}. ${mins(t)} left.`, t, K.b ? [['Done', Math.floor(K.a)], ['Needed', K.b]] : [['Left', K.a]], few(rescue(W, c)), {}); } }
  return out.sort((a, b) => b.sev - a.sev || (a.eta ?? 1e9) - (b.eta ?? 1e9));
});
// → the one to three things a good adviser would do now: { x, why, act, open, p, i }.
const nextUp = (W, c) => asked(W, c, 'n', () => {
  const l = [], add = (v, x, why, act, open, p, i) => l.push({ v, x, why, act: act || null, open: open || null, p, i }); if (c.dead || W.over) return l;
  for (const o of outlook(W, c)) { const f = o.fix.find(f => !f.no && (f.act || f.open)); if (o.k === 'full') { if (f) add(20, f.x, 'The stores are full', f.act, f.open); continue; } if (o.sev < 1) continue; if (o.k === 'idle') { if (f) add({ research: 46, focus: 44, builders: 40 }[o.what], f.x, f.gain, f.act, f.open, o.p, o.i); } else if (f) add(o.sev * 30 + (o.eta !== null && o.eta < 60 ? 10 : 0), f.x, o.x, f.act, f.open, o.p, o.i); else if (o.sev > 1) add(o.sev * 30 - 8, o.x, o.why.map(w => `${w[0]} ${w[1]}`).join(', '), null, { raid: ['recruit', 'land'], crisis: ['story', 'quests'] }[o.k] || ['realm', 'order'], o.p, o.i); }
  if (c.oo) add(75, 'Say where your people come from', 'It shapes what they discover, and is asked only once', null, ['realm', 'self']); if (W.conf.some(f => f.w === c.i)) add(95, 'Dictate the peace', 'An enemy has surrendered', null, ['peace']);
  for (const o of c.offers) add(o.k === 'demand' ? 80 : 55, o.k === 'demand' ? `Answer ${W.civs[o.f].n}` : `Hear ${W.civs[o.f].n}`, because(W, o) || 'An envoy is waiting', null, ['nations', 'meet']);
  if (c.ev) add(52, EVENTS[c.ev.i].n, 'Your people wait for a word from you', null, ['story', 'quests']); if (c.xr) add(54, CROSS[c.xr.i].n, 'Whatever you choose, another way closes', null, ['story', 'quests']); if (c.bp) add(48, 'Choose a branch', 'A new line of focuses opens', null, ['focus']);
  if (canAge(c)) { const no = costing(c, ageCost(c)); add(no ? 47 : 70, `Enter the ${AGES[c.age + 1].n}`, no || 'New units, buildings and seven new discoveries', no ? null : ['age'], ['age']); }
  for (const q of c.qs) { const [a, b] = questAt(W, c, q); if (a >= b && !(QUESTS[q.i].s[q.st].k === 'pay' && !has(c, questAsk(W, c, q)))) { add(45, QUESTS[q.i].n, 'This step of the tale is done. Choose how it goes on', null, ['story', 'quests'], q.p, q.at); break; } }
  for (const m of c.cm) if (m.pick) { add(38, `Promote ${m.n}`, 'Choose what they learned', null, ['plans', 'staff']); break; }
  if (l.filter(x => x.v > 39).length < 3) {
    const s = W.sys[c.home], S = sphere(s.f), a = W.armies.filter(a => a.o === c.i && a.p === c.home && !a.f && !a.path.length && a.or > .7).sort((x, y) => armyPower(W, y) - armyPower(W, x))[0];
    if (a) { let best = null; for (const i of c.s.at.get(c.home) || []) for (const j of S.nb[i]) { const t = s.tiles[j]; if (t.o === WILD || t.o === c.i || !hostile(W, t.o, c.i) || W.armies.some(b => b.p === c.home && b.at === j && b.o !== c.i)) continue; const odds = strength(W, a, t.o, t) / (t.g + 1); if (odds > 1.4 && (!best || odds > best[0])) best = [odds, j, t]; } if (best && landPath(W, a, best[1])) add(41, `Take ${placeName(W, c.home, best[1])}`, `${a.n || 'Your army'} is ${Math.min(99, best[0]).toFixed(1)} times as strong as its guard`, ['move', a.id, best[1]], null, c.home, best[1]); }
    const w = [c.age, c.age - 1].find(k => k >= 0 && !canWonder(W, c, k)); if (w !== undefined) { const no = costing(c, wonderCost(w)); if (!no) add(36, `Begin ${wonderName(c, w)}`, fxText(WONDERS[w].fx) || WONDERS[w].t, ['wonder', w], ['build']); }
    if (c.dl < 5 && c.ax >= DOC_COST[c.dl]) add(35, 'Teach the army a doctrine', `${Math.floor(c.ax)} army experience is waiting`, c.doc === null ? null : ['doctrine', c.doc], ['plans', 'doctrine']); { const s = [0, 1, 2].find(s => c.min[s] === null); if (s !== undefined && c.r.inf >= ip(c, 35)) add(34, `Appoint a ${SEATS[s].toLowerCase()}`, `${Math.floor(c.r.inf)} influence is waiting`, null, ['realm', 'gov']); }
    if (c.q.length === 0 && c.s.army < 3 + c.s.tiles * .25 && c.mp >= sum(c.tp[0].u) && has(c, unitCost(c, c.tp[0].u))) add(37, `Raise a ${c.tp[0].n.toLowerCase()} division`, `${Math.round(c.s.army)} units guard ${c.s.tiles} territories`, ['train', 'u', 0, 1], ['recruit', 'land']);
    if (l.length < 2) add(1, 'Let time run', c.res ? `${TECH[c.res].n} is known in about ${Math.max(1, Math.round((techCost(W, c, c.res) - (c.pr[c.res] || 0)) / Math.max(.01, c.rate.sci) / 60))} min` : 'The stores are filling', null, null);
  }
  return l.sort((a, b) => b.v - a.v).filter((x, i) => l.findIndex(y => y.x === x.x) === i).slice(0, 3).map(({ v, ...x }) => x);
});
// ---- What a people is like to play, from its real numbers and nature ----
// → { tags, start: 'easy' | 'fair' | 'hard', war, wealth, faith, craft, reach (each 1 to 5), path: place in PATHS, line }
const LATE = ['en', 'ex', 'dmg', 'hp', 'air', 'vote'], styles = [], PLAY = {
  Warlord: 'Take what you need, and keep taking before they gather against you.', Trader: 'Earn more than anyone, then pay others to fight.', Mystic: 'Win hearts and gods. Your influence does what armies cannot.',
  Builder: 'Outbuild everyone from behind good walls.', Settler: 'Claim land early, and be there before the others.', Scholar: 'Reach each age first and let the lead decide.', Defender: 'Let them come. Few will leave.',
};
function styleOf(f) {
  if (styles[f]) return styles[f]; const F = FACTIONS[f], N = NATURE[f], own = Object.values(FOCUS).filter(x => x.fac === f), at = k => (Math.abs(F.fx[k] || 0) + sum(own.map(x => Math.abs(x.fx?.[k] || 0))) * .25) / Math.abs(MAG[k] || .15), all = ks => sum(ks.map(at)), five = x => clamp(Math.round(x), 1, 5);
  const S = { Warlord: (F.war - .5) * 2.2 + all(['gdmg', 'siege', 'mp', 'ws', 'org', 'xp']) * .7, Trader: all(['cr', 'trade', 'vote']) * 1.1 + (N.path === 10 ? .8 : 0), Mystic: all(['inf', 'ae', 'pow', 'stab']) * .9 + Math.max(0, N.eth[3]) / 30, Builder: all(['fac', 'ma', 'cost', 'en', 'build']) + Math.max(0, N.eth[2]) / 40, Settler: all(['claim', 'speed', 'grow', 'fo', 'sup']) * .9, Scholar: all(['sci', 'ex', 'guard', 'spy']) * .9 + Math.max(0, -N.eth[3]) / 40, Defender: all(['gdef', 'hp']) * 1.2 };
  const top = Object.keys(S).sort((a, b) => S[b] - S[a]), use = sum(Object.keys(F.fx).filter(k => !LATE.includes(k)).map(k => Math.abs(F.fx[k] / (MAG[k] || .15)))), calm = use + at('fo') * .4 + at('grow') * .3 + at('gdef') * .4 + at('stab') * .4 + at('cr') * .3 - Math.max(0, F.war - 1.1) * 1.5;
  return styles[f] = { tags: top.slice(0, S[top[1]] > S[top[0]] * .55 ? 2 : 1), start: calm >= 2.8 ? 'easy' : calm >= 1.55 ? 'fair' : 'hard', war: five(1 + S.Warlord * 1.1), wealth: five(1 + S.Trader * 1.5), faith: five(1 + S.Mystic * 1.4), craft: five(1 + Math.max(S.Builder, S.Scholar) * 1.5), reach: five(1 + S.Settler * 1.6), path: N.path, line: PLAY[top[0]] };
}

if (typeof module !== 'undefined') {
  Object.assign(globalThis, { lessons, stir, fleetPower, clashing, placeName, jobOf, borders, leading, DIFFS, level, covets, cmd, harm, WILD, NATIVE, MAXLVL, rnd, pick, sum, shuffle, COST, OUT, mod, clamp, force, sphere, recalc, census, msg, tell, boom, flip, hurt, hostile, give, has, pay, scale, limit, armyPower, atWar, whole, fail, ip, near, lanePath, sail, WAR, PEACE, PACT, ALLY, leader, trait, strength, backing, line, slots, mine, met, might, regard, warlike, atWar, broken, commander, drillUp, setWar, setPeace, orbitClear, landPath });
  module.exports = { girth, SURPLUS, spyRisk, marchTime, flightTime, outlook, nextUp, styleOf, placeName, jobOf, QUEUE, DIFFS, breakdown, regions, touch, sight, seenTile, questAt, canCast, powersOf, sphere, newWorld, tick, cmd, CMDS, sum, census, recalc, armyPower, fleetValue, hostile, setWar, setPeace, landPath, orbitClear, garrison, OUT, COST, WAR, STEP, takeSeat, leaveSeat, force, strength, factors, supplyMap, fleetPower, limit, broken, spies, ip, slots, discover, tileYield, claimable, canWonder, canFocus, kardashev, builders, factors, garrison, line, regard, might, setPeace, PLANS, broken };
}

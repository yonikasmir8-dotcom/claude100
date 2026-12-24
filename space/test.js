// Run: node space/test.js for rules, hostile input and battle balance; node space/test.js games for whole AI games.
const assert = require('assert'), D = Object.assign({}, require('./data.js'), require('./paths.js'), require('./more.js'), require('./tales.js')), S = require('./sim.js'), B = require('./battle.js'), N = require('./net.js');
Object.assign(globalThis, require('./war.js'));
const GAMES = process.argv.includes('games');
const run = (W, s) => { for (const end = W.t + s; W.t < end && !W.over;) S.tick(W); };
const world = o => S.newWorld({ seats: [{ n: 'Tester', f: 0 }], pace: 1, size: 60, ...o });
const rich = c => { for (const k in c.r) c.r[k] = 1e9; };

if (!GAMES) {
{ // Hex spheres: right tile count, symmetric neighbours, twelve pentagons.
  for (const f of [2, 5, 13]) { const s = S.sphere(f); assert.equal(s.pts.length, 10 * f * f + 2); assert.equal(s.nb.filter(n => n.length === 5).length, 12); s.nb.forEach((n, i) => { assert.equal(new Set(n).size, n.length); n.forEach(j => assert(s.nb[j].includes(i))); assert.equal(s.corners[i].length, n.length); }); }
}
{ // Every system can be reached.
  const W = world(), seen = new Set([0]); for (const i of seen) W.sys[i].links.forEach(j => seen.add(j)); assert.equal(seen.size, W.sys.length);
}
{ // Farming: build, claim, and the costs are paid once.
  const W = world(), c = W.civs[0], i = c.cap, before = c.r.ma;
  assert.equal(S.cmd(W, 0, 'build', [c.home, i, 'work']), null); assert(c.r.ma < before);
  assert.equal(S.cmd(W, 0, 'build', [c.home, i, 'work']), 'Not possible here');
  run(W, 8); assert.equal(W.sys[c.home].tiles[i].b, 'work');
  const n = S.sphere(13).nb[i][0]; assert.equal(S.cmd(W, 0, 'claim', [c.home, n]), null); run(W, 7); assert.equal(W.sys[c.home].tiles[n].o, 0);
}
{ // Hostile input: nothing a client sends may throw or change someone else's things.
  const W = world(), junk = [undefined, null, -1, 1e9, .5, NaN, 'x', {}, [], '__proto__', 'constructor', true];
  const other = JSON.stringify(W.civs[1].q) + W.civs[1].age;
  for (const n of [...Object.keys(S.CMDS), 'nope', '__proto__', 'constructor']) for (const a of junk) for (const b of junk) { const e = S.cmd(W, 0, n, [a, b, a, b]); assert(e === null || typeof e === 'string', n); }
  assert.equal(S.cmd(W, 0, 'move', 'abc'), 'Not possible now'); assert.equal(S.cmd(W, 99, 'age', []), 'Not possible now');
  const theirs = W.armies.find(a => a.o === 1); assert.equal(S.cmd(W, 0, 'move', [theirs.id, 3]), 'That force is gone');
  assert.equal(JSON.stringify(W.civs[1].q) + W.civs[1].age, other);
  for (const c of W.civs) for (const k in c.r) assert(Number.isFinite(c.r[k]) && c.r[k] >= 0, k);
}
{ // War: an army takes a rival's land, but not while at peace.
  const W = world(), c = W.civs[0], s = W.sys[c.home], i = S.sphere(13).nb[c.cap][0], a = W.armies.find(x => x.o === 0);
  Object.assign(s.tiles[i], { o: 1, l: 1, g: 5 }); a.u = S.force(60);
  assert(S.cmd(W, 0, 'move', [a.id, i])); assert.equal(S.cmd(W, 0, 'war', [1]), null); assert.equal(S.cmd(W, 0, 'move', [a.id, i]), null);
  run(W, 12); assert.equal(s.tiles[i].o, 0); assert.equal(c.conq, 1);
}
{ // Space: ship an army to another world and take it; capital loss ends a civilisation.
  const W = world(), c = W.civs[0], d = W.civs[9]; c.age = d.age = 9; rich(c); S.recalc(W, c); S.setWar(W, 0, 9);
  W.sys[d.home].tiles.forEach((t, i) => { if (t.o === 9 && i !== d.cap) t.o = -1; }); W.armies = W.armies.filter(a => a.o !== 9);
  W.fleets = [{ id: 9001, o: 0, at: c.home, path: [], g: 0, s: [0, 40, 40, 0, 0, 0], c: S.force() }]; const a = W.armies.find(x => x.o === 0); a.u = S.force(90);
  S.census(W); assert.equal(S.cmd(W, 0, 'load', [9001, a.id]), null); assert.equal(S.cmd(W, 0, 'fleet', [9001, d.home]), null);
  for (let k = 0; k < 400 && W.fleets[0].at !== d.home; k++) { W.civs.slice(1).forEach(x => { x.think = 99; x.q = []; }); run(W, 1); }
  W.fleets = W.fleets.filter(f => f.o === 0); W.civs[9].s.b.battery = 0; run(W, .5); W.fleets = W.fleets.filter(f => f.o === 0); // pirates may have wandered in
  assert.equal(S.cmd(W, 0, 'land', [9001, d.cap]), null); for (let k = 0; k < 90 && !d.dead; k++) { d.think = 99; run(W, 1); } assert(d.dead);
}
{ // Progress: ages need discoveries and gates, and the Loom ends the game.
  const W = world(), c = W.civs[0]; assert.equal(S.cmd(W, 0, 'age', []), 'Not ready');
  c.age = 8; c.tech = Object.keys(D.TECH).filter(t => D.TECH[t].age <= 8); rich(c); assert.equal(S.cmd(W, 0, 'age', []), 'Not ready'); c.won.push(8); assert.equal(S.cmd(W, 0, 'age', []), null);
  W.civs.forEach(x => { x.think = 1e9; }); c.age = 10; assert.equal(S.cmd(W, 0, 'wonder', [10]), null); for (let k = 0; k < 1600 && !W.over; k++) { rich(c); run(W, 1); } assert.equal(W.over.c, 0); assert.equal(W.over.k, 'loom');
}
{ // Statecraft: what a government costs, what a policy needs, and that labour always adds up.
  const W = world(), c = W.civs[0]; assert.equal(S.cmd(W, 0, 'govern', [3]), 'Needs the Iron Age'); c.age = 3; assert.equal(S.cmd(W, 0, 'govern', [3]), 'Not enough influence'); c.r.inf = 200; assert.equal(S.cmd(W, 0, 'govern', [3]), null); assert.equal(c.r.inf, 200 - S.ip(c, 60));
  assert(S.cmd(W, 0, 'policy', [0, 3])); assert.equal(S.cmd(W, 0, 'labour', [[5, 5, 5, 5, 5]]), 'Share out all ten parts'); assert.equal(S.cmd(W, 0, 'labour', [[4, 3, 1, 1, 1]]), null); assert(c.m.fo > 0);
  assert(S.cmd(W, 0, 'design', [0, 'Huge', S.force(40)])); assert.equal(S.cmd(W, 0, 'design', [0, 'Line <b>', S.force(4, 1, 1)]), null); assert.equal(c.tp[0].n, 'Line b');
}
{ // Supply and organisation: a cut-off army starves, and a beaten army falls back instead of vanishing.
  const W = world(), c = W.civs[0], s = W.sys[c.home], nb = S.sphere(13).nb; W.civs.forEach(x => { x.think = 1e9; }); s.tiles.forEach((t, i) => { if (i !== c.cap) { t.o = 1; t.g = 0; t.l = 1; } });
  const far = s.tiles.map((_, i) => i).filter(i => i !== c.cap && !nb[c.cap].includes(i) && !nb[c.cap].some(j => nb[j].includes(i)))[0]; W.st[0][1] = W.st[1][0] = S.WAR; W.armies = [{ id: 1, o: 0, p: c.home, at: far, path: [], g: 0, u: S.force(50), or: 1, su: 1, xp: 0 }]; run(W, 40); assert(!W.armies.length || W.armies[0].su < .5);
  const V = world(), d = V.civs[0], q = V.sys[d.home], i = nb[d.cap][0]; V.civs.forEach(x => { x.think = 1e9; }); q.tiles[i].o = 0; V.st[0][1] = V.st[1][0] = S.WAR; V.armies = [{ id: 1, o: 0, p: d.home, at: i, path: [], g: 0, u: S.force(20), or: 1, su: 1, xp: 0 }, { id: 2, o: 1, p: d.home, at: i, path: [], g: 0, u: S.force(60), or: 1, su: 1, xp: 0 }];
  run(V, 14); const a = V.armies.find(a => a.o === 0); assert(a && a.at !== i, 'retreated'); assert(S.sum(a.u) > 3);
}
{ // War plans march by themselves, capitulation leads to a conference, and terms cost what they say.
  const W = world(), c = W.civs[0], d = W.civs[1], s = W.sys[c.home]; W.civs.forEach(x => { x.think = 1e9; }); s.tiles.forEach((t, i) => { const p = S.sphere(13).pts, near = p[i].reduce((x, v, k) => x + v * p[d.cap][k], 0) > .975; Object.assign(t, { o: near || i === d.cap ? 1 : 0, l: 1, g: 3 }); }); s.tiles[c.cap].o = 0; c.age = 2; S.census(W); S.setWar(W, 0, 1);
  W.armies = [{ id: 1, o: 0, p: c.home, at: c.cap, path: [], g: 0, u: S.force(80), or: 1, su: 1, xp: 0 }, { id: 2, o: 0, p: c.home, at: S.sphere(13).nb[c.cap][0], path: [], g: 0, u: S.force(80), or: 1, su: 1, xp: 0 }]; assert.equal(S.cmd(W, 0, 'plan', [c.home, 'push']), null);
  for (let k = 0; k < 900 && !W.conf.length && !d.dead; k++) run(W, 1); assert(W.conf.length, 'capitulated'); W.conf[0].pts = 80; assert.equal(S.cmd(W, 0, 'terms', [1, ['vassal', 'annex2', 'repar', 'secrets']]) , null); assert.equal(d.lord, 0); assert.equal(d.dead, false); assert.equal(S.cmd(W, 0, 'war', [1]), 'They are your vassal'); assert.equal(S.cmd(W, 1, 'war', [2]), 'A vassal cannot declare war');
}
{ // The home world looks like a planet: a third of it land, in a few continents, with every shared capital on solid ground and apart.
  for (let k = 0; k < 6; k++) { const W = world(), s = W.sys[W.civs[0].home], land = s.tiles.filter(t => t.t).length / s.tiles.length; assert(land > .2 && land < .55, 'land ' + land); const l = S.regions(s); assert(l.length >= 1 && l.length < 40); const caps = W.civs.filter(c => c.home === W.civs[0].home); assert.equal(caps.length, 8); for (const a of caps) for (const b of caps) if (a !== b) assert(!S.sphere(13).nb[a.cap].includes(b.cap)); assert.equal(new Set(W.civs.map(c => c.c)).size, 16); }
}
{ // Fog: a people starts out seeing its own valley and no more, and remembers what it saw.
  const W = world(), c = W.civs[0]; run(W, 2); const n = W.sys[c.home].tiles.filter((_, i) => S.seenTile(c, c.home, i)).length; assert(n > 6 && n < 200, 'seen ' + n); assert(!S.seenTile(c, W.civs[9].home, W.civs[9].cap)); assert.equal(S.cmd(W, 0, 'cast', ['rain', W.civs[9].home, W.civs[9].cap]), 'Needs 2 Altar discoveries');
}
{ // Hands differ, choices close paths for good, and nothing from a closed path is ever dealt again.
  const W = world(), a = W.civs[0], b = W.civs[1]; assert.equal(a.deck[0].length, 7); assert(S.cmd(W, 0, 'research', [Object.keys(D.TECH).find(t => !a.deck[0].some(h => h[0] === t))])); a.xr = { i: 0, till: 1e9 }; assert.equal(S.cmd(W, 0, 'cross', [0]), null); assert.deepEqual(a.shut, D.CROSS[0].o[0][4]);
  a.age = 5; for (let g = 1; g < 6; g++) { a.age = g; S.recalc(W, a); } a.tech = a.deck[0].slice(0, 4).map(x => x[0]); a.age = 0; rich(a); assert.equal(S.cmd(W, 0, 'age', []), null); assert.equal(a.deck[1].length, 7); assert(a.deck[1].every(x => !a.shut.includes(D.TECH[x[0]].p))); assert.notEqual(JSON.stringify(a.deck[0]), JSON.stringify(b.deck[0]));
  a.bp = ['land', 'arms', 'mind']; assert.equal(S.cmd(W, 0, 'branch', [1]), null); assert(a.br.includes('arms') && a.bar.includes('land')); assert.equal(S.cmd(W, 0, 'focus', ['roots']), 'Not available yet'); assert.equal(S.cmd(W, 0, 'focus', ['drill']), null);
}
{ // Elements: rain puts out fire, fire on water is steam, storms spread fire, and every pair has an answer.
  const W = world(), s = W.sys[W.civs[0].home], i = s.tiles.findIndex(t => t.t === 1 && t.o < 0), o = s.tiles.findIndex(t => !t.t), t = s.tiles[i]; S.touch(W, W.civs[0].home, i, 'fire'); assert.equal(t.e, 'fire'); S.touch(W, W.civs[0].home, i, 'rain'); assert.equal(t.e, undefined); S.touch(W, W.civs[0].home, o, 'fire'); assert.equal(s.tiles[o].e, 'rain');
  for (const a in D.ELEM) for (const b in D.ELEM) if (a !== b) assert(D.REACT[a][b] !== undefined, a + b);
}
{ // Every power can be cast without breaking the world, and each costs what it says.
  for (const k in D.POWERS) {
    const W = world(), c = W.civs[0], P = D.POWERS[k], s = W.sys[c.home]; c.gain = Object.fromEntries(D.PATHS.map((_, p) => [p, 20])); c.r.ae = 500; S.recalc(W, c); W.civs.forEach(x => { x.think = 1e9; }); S.setWar(W, 0, 1); const nb = S.sphere(13).nb[c.cap]; Object.assign(s.tiles[nb[0]], { o: 1, l: 1, g: 9, ly: 1 }); Object.assign(s.tiles[nb[1]], { o: 0, l: 1, g: 9 }); s.dd = 50; S.census(W); run(W, 1); c.pr[c.res = c.deck[0][0][0]] = 1; const ae = c.r.ae;
    const e = S.cmd(W, 0, 'cast', [k, c.home, P.tg === 'foe' ? nb[0] : P.tg === 'ley' ? nb[0] : nb[1]]); assert.equal(e, null, k + ' ' + e); assert(c.r.ae <= ae - P.ae + 60); assert(S.cmd(W, 0, 'cast', [k, c.home, nb[1]])); run(W, 3); assert(W.armies.every(a => a.u.every(Number.isFinite)), k);
  }
}
{ // Quests: every step of every tale can be reached and finished, and always says how it ends.
  for (let i = 0; i < D.QUESTS.length; i++) for (let pickAt = 0; pickAt < 3; pickAt++) {
    const W = world(), c = W.civs[0], q = { i, st: 0, p: c.home, at: S.sphere(13).nb[c.cap][0], w: 0, b: 0, t: 0 }; c.qs = [q]; W.sys[c.home].tiles[q.at].o = 0;
    for (let n = 0; n < 9 && c.qs.length; n++) { rich(c); const s = D.QUESTS[i].s[q.st]; q.w = 999; q.b = -999; Object.assign(c.s, { tiles: 99, worlds: 9, army: 99, fleet: 999, forest: 9, ley: 9, work: 9 }); c.s.b.temple = c.s.b.school = c.s.b.shop = 9; c.s.el = { bloom: 9, rain: 9 }; c.net = { 1: 99 }; c.sb = 99; assert.equal(S.cmd(W, 0, 'quest', [i, Math.min(pickAt, s.o.length - 1)]), null, D.QUESTS[i].n); } assert(c.qd.includes(i), D.QUESTS[i].n);
  }
}
{ // Online: a mirror fed only with changes ends up with the same world.
  const W = world(), M = new N.Mirror(), sent = new Map(); let bytes = 0; for (let k = 0; k < 25; k++) { for (const [a, b] of N.changes(W, sent)) { M.put(a, b); if (k > 2) bytes += b.length; } run(W, 1); } for (const [a, b] of N.changes(W, sent)) M.put(a, b);
  assert(M.ready); assert.deepEqual([...N.chunks(M.W)].sort(), [...N.chunks(W)].sort()); console.log('online traffic', Math.round(bytes / 22 / 1024), 'KB a second');
}
{ // A saved world carries on exactly as valid as before.
  let W = world(); run(W, 60); W = JSON.parse(JSON.stringify(W)); run(W, 60); assert(W.t >= 120);
}
const war = (W, l) => { const c = W.civs[0], d = W.civs[1], i = S.sphere(13).nb[d.cap][0]; W.civs.forEach(x => { x.think = 1e9; }); W.mn = []; W.st[0][1] = W.st[1][0] = S.WAR; W.sys[c.home].tiles[i].o = 1; W.sys[c.home].tiles[i].g = 1; W.armies = l.map((a, k) => ({ id: k + 1, p: c.home, at: i, path: [], g: 0, or: 1, su: 1, xp: 0, ...a })); enlistWorld(W); return [c, d, i]; };
{ // Tactics: a countered army loses more, and one cannot be chosen that the army is unable to fight.
  const gap = (x, y) => { let g = 0; for (let k = 0; k < 8; k++) { const W = world(); war(W, [{ o: 0, u: S.force(60) }, { o: 1, u: S.force(60) }]); W.armies[0].s = x; W.armies[1].s = y; run(W, 9); const n = o => S.sum(W.armies.filter(a => a.o === o).map(a => S.sum(a.u))); g += n(0) - n(1); } return g; };
  let tried = 0; TACTICS.forEach((T, x) => T.beats.slice(0, 1).forEach(y => { const W = world(), [c] = war(W, [{ o: 0, u: S.force(60) }, { o: 1, u: S.force(60) }]), t = W.sys[c.home].tiles[W.armies[0].at]; if (cannot(W, W.armies[0], x, t) || cannot(W, W.armies[1], y, t)) return; tried++; assert(gap(x, y) > gap(y, x) - 4, T.n + ' against ' + TACTICS[y].n); })); assert(tried > 1, 'tactics tried ' + tried);
  for (const T of TACTICS) assert(T.beats.every(b => b >= 0 && b < TACTICS.length));
}
{ // A battle fought in person is written back to the war, whoever wins, and only once.
  for (const n of [[90, 20], [15, 90]]) { const W = world(), [c, d, i] = war(W, [{ o: 0, u: S.force(n[0], 6, 6) }, { o: 1, u: S.force(n[1], 2, 2) }]); assert.equal(pitched(W, c.home, i, 5), null); run(W, .5); const f = pitched(W, c.home, i, 0); assert(f); f.sides.forEach(s => { s.path = 0; }); const x = B.createField(f.sides, f.ground); while (!x.over) { B.autoAbilities(x, 0); B.autoAbilities(x, 1); B.stepBattle(x, .1, true); }
    const before = W.armies.map(a => S.sum(a.u)), lost = settleField(W, c.home, i, 0, x, false); assert.equal(x.won, n[0] > n[1] ? 0 : 1); assert(lost.every(v => Number.isFinite(v) && v >= 0)); W.armies.forEach((a, k) => assert(S.sum(a.u) <= before[k] && a.u.every(v => v >= 0))); run(W, 25); assert.equal(W.sys[c.home].tiles[i].o, n[0] > n[1] ? 0 : 1); }
}
{ // Deals: the table refuses what is not yours to give, nobody is robbed, and what is signed is delivered and can be torn up.
  const W = world(), c = W.civs[0], d = W.civs[1]; W.civs.forEach(x => { x.think = 1e9; }); c.met = d.met; enlistWorld(W); if (Array.isArray(c.met)) { for (const x of [0, 1]) if (!W.civs[1 - x].met.includes(x)) W.civs[1 - x].met.push(x); } c.r.cr = 500; d.r.cr = 500; W.op[1][0] = 60;
  assert.equal(typeof S.cmd(W, 0, 'deal', [1, [['res', 'cr', 1e6]], []]), 'string'); assert.equal(typeof S.cmd(W, 0, 'deal', [1, [['res', 'cr', -50]], []]), 'string'); assert.equal(typeof S.cmd(W, 0, 'deal', [1, [], [['res', 'cr', 400]]]), 'string'); assert.equal(d.r.cr, 500); run(W, 60); c.r.cr = d.r.cr = 500; W.op[1][0] = 60;
  assert.equal(S.cmd(W, 0, 'deal', [1, [['res', 'cr', 200], ['treaty', 'trade']], []]), null); assert.equal(c.r.cr, 300); assert.equal(d.r.cr, 700); const x = W.tr.find(x => x.k === 'trade'); assert(x); assert.equal(typeof S.cmd(W, 5, 'tear', [x.id]), 'string'); const bad = c.bad; assert.equal(S.cmd(W, 0, 'tear', [x.id]), null); assert(!W.tr.length && c.bad >= bad);
}
{ // Warheads: none without a programme and a silo; then everyone near dies, the ground stays poisoned, and the world minds.
  const W = world(), [c, d, i] = war(W, [{ o: 1, u: S.force(50) }]), s = W.sys[c.home]; assert.equal(typeof S.cmd(W, 0, 'launch', [0, c.home, i]), 'string'); c.age = 6; rich(c); assert.equal(S.cmd(W, 0, 'atom', []), null); c.atom = 100; c.nu = [1, 0, 0, 0]; assert.equal(typeof S.cmd(W, 0, 'launch', [0, c.home, i]), 'string');
  s.tiles[c.cap].b = 'silo'; S.recalc(W, c); assert.equal(typeof S.cmd(W, 0, 'launch', [0, c.home, c.cap]), 'string'); assert.equal(S.cmd(W, 0, 'launch', [0, c.home, i]), null); assert.equal(c.nu[0], 0); assert(W.strikes.length); run(W, 14); assert(S.sum(W.armies.filter(a => a.o === 1).map(a => S.sum(a.u))) < 12); assert(s.tiles[i].ra > 0); assert(c.bad > 10);
}
{ // Rivals: a beaten commander comes back changed or ends up in a cell, and prisoners go home, for a price or for nothing.
  const W = world(), [c, d, i] = war(W, [{ o: 0, u: S.force(90) }, { o: 1, u: S.force(9) }]); let free = 0, held = 0; for (let k = 0; k < 40; k++) { const m = { id: 9000 + k, n: 'Test Foe', lv: 1, xp: 0, tr: [], at: ['p', c.home], vs: {} }; d.cm = [m]; clash(W, 1, 0, c.home, i, k % 2); if (d.cm.includes(m) && (m.sc?.length || m.vs[0])) free++; }
  held = c.cell.length; assert(free + held > 0, 'nothing happened'); if (held) { const id = c.cell[0].m.id; assert.equal(S.cmd(W, 0, 'captive', [id, 'free']), null); assert(!c.cell.some(x => x.m.id === id)); }
}
{ // A world saved before any of this existed still loads.
  const W = world(); for (const k of ['tr', 'lg', 'wint', 'grave']) delete W[k]; for (const c of W.civs) { for (const k of ['gr', 'cp', 'cell', 'atom', 'nu', 'nb']) delete c[k]; c.tp.forEach(t => { t.u = t.u.slice(0, 8); }); c.q.forEach(q => { if (q.u) q.u = q.u.slice(0, 8); }); } W.armies.forEach(a => { a.u = a.u.slice(0, 8); }); enlistWorld(W); run(W, 30); assert(W.armies.every(a => a.u.length === UNITS.length && a.u.every(Number.isFinite)));
}
// Battle balance at equal cost: each class beats its prey.
const side = (o, s) => ({ o, s, st: 0, dmg: 1, hp: 1, speed: 1 });
const fight = (a, b) => { const x = B.createBattle([side(0, a), side(1, b)]); while (!x.over) { B.autoAbilities(x, 0); B.autoAbilities(x, 1); B.stepBattle(x, 1 / 15, true); } return S.fleetValue(x.over[0].slice(0, 6)) - S.fleetValue(x.over[1].slice(0, 6)); };
const rate = (a, b, n = 16) => { let w = 0; for (let i = 0; i < n; i++) w += i % 2 ? fight(a, b) > 0 : fight(b, a) < 0; return w / n; };
const I = [30, 0, 0, 0, 0, 0], F = [0, 12, 0, 0, 0, 0], C = [0, 0, 5, 0, 0, 0], DN = [0, 0, 0, 0, 2, 0];
const r = { 'I>C': rate(I, C), 'C>F': rate(C, F), 'F>I': rate(F, I), 'D/I': rate(DN, I), 'D/F': rate(DN, F), 'D/C': rate(DN, C), 'Carrier/F': rate([0, 0, 0, 10, 0, 0], [0, 36, 0, 0, 0, 0]), 'Titan/C': rate([0, 0, 0, 0, 0, 3], [0, 0, 25, 0, 0, 0]) };
console.log('battles', r); if (!process.argv.includes('-t')) for (const k of ['I>C', 'C>F', 'F>I']) assert(r[k] > .75, k + ' ' + r[k]);
// Land: each arm beats its prey on the field, and numbers tell.
{ const land = (a, b, era) => { let w = 0; for (let i = 0; i < 12; i++) { const s = (o, l) => ({ o, era, s: [...l, 0, 0, 0, 0, 0, 0, 0, 0, 0].slice(0, 9), dmg: 1, hp: 1, nerve: 1, l: [] }), x = B.createField([s(0, a), s(1, b)], { t: 1, def: 1, seed: i * 77 + 1 }); while (!x.over) { B.autoAbilities(x, 0); B.autoAbilities(x, 1); B.stepBattle(x, .1, true); } w += x.won === 0; } return w / 12; };
  for (let e = 0; e < 4; e++) { const q = { 'riders>guns': land([0, 12], [0, 0, 12], e), 'guns>foot': land([0, 0, 12], [12], e), 'pikes>riders': land([0, 0, 0, 0, 12], [0, 12], e), 'two to one': land([12, 6, 6], [6, 3, 3], e) }; console.log('land, era', e, q); for (const k in q) assert(q[k] > .55, k); } }
{ const t = Date.now(), x = fight([200, 60, 40, 10, 10, 1], [220, 70, 30, 12, 8, 1]); console.log('huge battle', Date.now() - t, 'ms', x | 0); }

}
// Whole games between AIs: always finite, always legal, always finished.
if (GAMES) for (let n = 0; n < 1; n++) {
  const W = S.newWorld({ seats: [], size: 60, pace: 1 });
  while (!W.over && W.t < 6 * 3600) {
    run(W, 60);
    for (const c of W.civs) for (const k in c.r) assert(Number.isFinite(c.r[k]) && c.r[k] >= 0, c.n + k);
    for (const a of W.armies) assert(a.at >= 0 && a.or >= 0 && a.su >= 0 && a.u.every(x => x >= 0 && Number.isFinite(x)) && !W.civs[a.o].dead);
    for (const f of W.fleets) assert(f.s.every(x => x >= 0 && Number.isFinite(x)));
  }
  console.log('game', n, W.over, Math.round(W.t / 60) + ' min', W.civs.map(c => c.dead ? '-' : c.age + ':' + c.s.tiles).join(' ')); assert(W.over);
}
// A hosted room that loses messages: the guest still ends up with the host's world.
(async () => {
  Object.assign(globalThis, S); const peers = []; let drop = 0;
  const lobby = { join: async () => { const me = { id: 'p' + peers.length, on: {}, seen: {}, left: [] }; peers.push(me); const view = () => peers.map(p => ({ peer: p.id, presence: p.seen, sameTab: p === me })); return { peers: view, presence: async d => { me.seen = d; }, on: (k, f) => { me.on[k] = f; }, onPeers: f => { me.left.push(f); }, leave: async () => {}, emit: async (k, d) => { const j = JSON.stringify(d); assert(j.length < 4000, 'message too big'); if (k === 'st' && ++drop === 3) return; setTimeout(() => peers.forEach(p => p.on[k]?.({ peer: me.id, data: JSON.parse(j), sameTab: p === me })), 2); } }; } };
  const W = S.newWorld({ seats: [{ n: 'Ada', f: 1 }], size: 60, pace: 1 }), host = await N.hostRoom(lobby, W), beat = setInterval(() => S.tick(W), 250); let G = null;
  const guest = await N.joinRoom(lobby, { code: host.code, name: 'Bo' }, { world(w) { G = w; } }); for (let i = 0; i < 200 && !G; i++) await new Promise(r => setTimeout(r, 100));
  assert(G, 'the world arrived'); assert.equal(await guest.send('origin', [0]), null); for (let i = 0; i < 50 && G.civs[guest.me].or === null; i++) await new Promise(r => setTimeout(r, 100));
  assert.equal(G.civs[guest.me].or, W.civs[guest.me].or); assert.equal(G.civs[guest.me].who, 'Bo'); clearInterval(beat); guest.close(); host.close(); console.log('ok');
})().catch(e => { console.error(e); process.exit(1); });

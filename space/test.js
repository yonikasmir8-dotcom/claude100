// Run: node space/test.js for rules, hostile input and battle balance; node space/test.js games for whole AI games.
const assert = require('assert'), D = require('./data.js'), S = require('./sim.js'), B = require('./battle.js');
const GAMES = process.argv.includes('games');
const run = (W, s) => { for (const end = W.t + s; W.t < end && !W.over;) S.tick(W); };
const world = o => S.newWorld({ seats: [{ n: 'Tester', f: 0 }], ...o });
const rich = c => { for (const k in c.r) c.r[k] = 1e9; };

if (!GAMES) {
{ // Hex spheres: right tile count, symmetric neighbours, twelve pentagons.
  for (const f of [2, 3, 4]) { const s = S.sphere(f); assert.equal(s.pts.length, 10 * f * f + 2); assert.equal(s.nb.filter(n => n.length === 5).length, 12); s.nb.forEach((n, i) => { assert.equal(new Set(n).size, n.length); n.forEach(j => assert(s.nb[j].includes(i))); assert.equal(s.corners[i].length, n.length); }); }
}
{ // Every system can be reached.
  const W = world(), seen = new Set([0]); for (const i of seen) W.sys[i].links.forEach(j => seen.add(j)); assert.equal(seen.size, W.sys.length);
}
{ // Farming: build, claim, and the costs are paid once.
  const W = world(), c = W.civs[0], i = c.cap, before = c.r.ma;
  assert.equal(S.cmd(W, 0, 'build', [c.home, i, 'work']), null); assert(c.r.ma < before);
  assert.equal(S.cmd(W, 0, 'build', [c.home, i, 'work']), 'All builders are busy');
  run(W, 8); assert.equal(W.sys[c.home].tiles[i].b, 'work');
  const n = S.sphere(4).nb[i][0]; assert.equal(S.cmd(W, 0, 'claim', [c.home, n]), null); run(W, 7); assert.equal(W.sys[c.home].tiles[n].o, 0);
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
  const W = world(), c = W.civs[0], s = W.sys[c.home], i = S.sphere(4).nb[c.cap][0], a = W.armies.find(x => x.o === 0);
  Object.assign(s.tiles[i], { o: 1, l: 1, g: 5 }); a.u = S.force(60);
  assert(S.cmd(W, 0, 'move', [a.id, i])); assert.equal(S.cmd(W, 0, 'war', [1]), null); assert.equal(S.cmd(W, 0, 'move', [a.id, i]), null);
  run(W, 12); assert.equal(s.tiles[i].o, 0); assert.equal(c.conq, 1);
}
{ // Space: ship an army to another world and take it; capital loss ends a civilisation.
  const W = world(), c = W.civs[0], d = W.civs[4]; c.age = d.age = 9; rich(c); S.recalc(W, c); S.setWar(W, 0, 4);
  W.sys[d.home].tiles.forEach((t, i) => { if (t.o === 4 && i !== d.cap) t.o = -1; }); W.armies = W.armies.filter(a => a.o !== 4);
  W.fleets = [{ id: 9001, o: 0, at: c.home, path: [], g: 0, s: [0, 40, 40, 0, 0, 0], c: S.force() }]; const a = W.armies.find(x => x.o === 0); a.u = S.force(90);
  S.census(W); assert.equal(S.cmd(W, 0, 'load', [9001, a.id]), null); assert.equal(S.cmd(W, 0, 'fleet', [9001, d.home]), null);
  for (let k = 0; k < 400 && W.fleets[0].at !== d.home; k++) { W.civs.slice(1).forEach(x => { x.think = 99; x.q = []; }); run(W, 1); }
  assert.equal(S.cmd(W, 0, 'land', [9001, d.cap]), null); for (let k = 0; k < 90 && !d.dead; k++) { d.think = 99; run(W, 1); } assert(d.dead);
}
{ // Progress: ages need discoveries and gates, and the Loom ends the game.
  const W = world(), c = W.civs[0]; assert.equal(S.cmd(W, 0, 'age', []), 'Not ready');
  c.age = 8; c.tech = Object.keys(D.TECH).filter(t => D.TECH[t].age <= 8); rich(c); assert.equal(S.cmd(W, 0, 'age', []), 'Not ready'); c.won.push(8); assert.equal(S.cmd(W, 0, 'age', []), null);
  W.civs.forEach(x => { x.think = 1e9; }); c.age = 10; assert.equal(S.cmd(W, 0, 'wonder', [10]), null); for (let k = 0; k < 1600 && !W.over; k++) { rich(c); run(W, 1); } assert.deepEqual(W.over, { c: 0, k: 'loom' });
}
{ // Statecraft: what a government costs, what a policy needs, and that labour always adds up.
  const W = world(), c = W.civs[0]; assert.equal(S.cmd(W, 0, 'govern', [3]), 'Needs the Iron Age'); c.age = 3; assert.equal(S.cmd(W, 0, 'govern', [3]), 'Not enough influence'); c.r.inf = 200; assert.equal(S.cmd(W, 0, 'govern', [3]), null); assert.equal(c.r.inf, 200 - S.ip(c, 60));
  assert(S.cmd(W, 0, 'policy', [0, 3])); assert.equal(S.cmd(W, 0, 'labour', [[5, 5, 5, 5, 5]]), 'Share out all ten parts'); assert.equal(S.cmd(W, 0, 'labour', [[4, 3, 1, 1, 1]]), null); assert(c.m.fo > 0);
  assert(S.cmd(W, 0, 'design', [0, 'Huge', S.force(40)])); assert.equal(S.cmd(W, 0, 'design', [0, 'Line <b>', S.force(4, 1, 1)]), null); assert.equal(c.tp[0].n, 'Line b');
}
{ // Supply and organisation: a cut-off army starves, and a beaten army falls back instead of vanishing.
  const W = world(), c = W.civs[0], s = W.sys[c.home], nb = S.sphere(4).nb; W.civs.forEach(x => { x.think = 1e9; }); s.tiles.forEach((t, i) => { if (i !== c.cap) { t.o = 1; t.g = 0; t.l = 1; } });
  const far = s.tiles.map((_, i) => i).filter(i => i !== c.cap && !nb[c.cap].includes(i) && !nb[c.cap].some(j => nb[j].includes(i)))[0]; W.st[0][1] = W.st[1][0] = S.WAR; W.armies = [{ id: 1, o: 0, p: c.home, at: far, path: [], g: 0, u: S.force(50), or: 1, su: 1, xp: 0 }]; run(W, 40); assert(!W.armies.length || W.armies[0].su < .5);
  const V = world(), d = V.civs[0], q = V.sys[d.home], i = nb[d.cap][0]; V.civs.forEach(x => { x.think = 1e9; }); q.tiles[i].o = 0; V.st[0][1] = V.st[1][0] = S.WAR; V.armies = [{ id: 1, o: 0, p: d.home, at: i, path: [], g: 0, u: S.force(20), or: 1, su: 1, xp: 0 }, { id: 2, o: 1, p: d.home, at: i, path: [], g: 0, u: S.force(60), or: 1, su: 1, xp: 0 }];
  run(V, 14); const a = V.armies.find(a => a.o === 0); assert(a && a.at !== i, 'retreated'); assert(S.sum(a.u) > 3);
}
{ // War plans march by themselves, capitulation leads to a conference, and terms cost what they say.
  const W = world(), c = W.civs[0], d = W.civs[1], s = W.sys[c.home]; W.civs.forEach(x => { x.think = 1e9; }); s.tiles.forEach((t, i) => { const p = S.sphere(4).pts, near = p[i].reduce((x, v, k) => x + v * p[d.cap][k], 0) > .75; Object.assign(t, { o: near || i === d.cap ? 1 : 0, l: 1, g: 3 }); }); s.tiles[c.cap].o = 0; S.census(W); S.setWar(W, 0, 1);
  W.armies = [{ id: 1, o: 0, p: c.home, at: c.cap, path: [], g: 0, u: S.force(80), or: 1, su: 1, xp: 0 }, { id: 2, o: 0, p: c.home, at: S.sphere(4).nb[c.cap][0], path: [], g: 0, u: S.force(80), or: 1, su: 1, xp: 0 }]; assert.equal(S.cmd(W, 0, 'plan', [c.home, 'push']), null);
  for (let k = 0; k < 900 && !W.conf.length && !d.dead; k++) run(W, 1); assert(W.conf.length, 'capitulated'); W.conf[0].pts = 80; assert.equal(S.cmd(W, 0, 'terms', [1, ['vassal', 'annex2', 'repar', 'secrets']]) , null); assert.equal(d.lord, 0); assert.equal(d.dead, false); assert.equal(S.cmd(W, 0, 'war', [1]), 'They are your vassal'); assert.equal(S.cmd(W, 1, 'war', [2]), 'A vassal cannot declare war');
}
{ // A saved world carries on exactly as valid as before.
  let W = world(); run(W, 60); W = JSON.parse(JSON.stringify(W)); run(W, 60); assert(W.t >= 120);
}
// Battle balance at equal cost: each class beats its prey.
const side = (o, s) => ({ o, s, st: 0, dmg: 1, hp: 1, speed: 1 });
const fight = (a, b) => { const x = B.createBattle([side(0, a), side(1, b)]); while (!x.over) { B.autoAbilities(x, 0); B.autoAbilities(x, 1); B.stepBattle(x, 1 / 15, true); } return S.fleetValue(x.over[0].slice(0, 6)) - S.fleetValue(x.over[1].slice(0, 6)); };
const rate = (a, b, n = 16) => { let w = 0; for (let i = 0; i < n; i++) w += i % 2 ? fight(a, b) > 0 : fight(b, a) < 0; return w / n; };
const I = [30, 0, 0, 0, 0, 0], F = [0, 12, 0, 0, 0, 0], C = [0, 0, 5, 0, 0, 0], DN = [0, 0, 0, 0, 2, 0];
const r = { 'I>C': rate(I, C), 'C>F': rate(C, F), 'F>I': rate(F, I), 'D/I': rate(DN, I), 'D/F': rate(DN, F), 'D/C': rate(DN, C), 'Carrier/F': rate([0, 0, 0, 10, 0, 0], [0, 36, 0, 0, 0, 0]), 'Titan/C': rate([0, 0, 0, 0, 0, 3], [0, 0, 25, 0, 0, 0]) };
console.log('battles', r); if (!process.argv.includes('-t')) for (const k of ['I>C', 'C>F', 'F>I']) assert(r[k] > .75, k + ' ' + r[k]);
{ const t = Date.now(), x = fight([200, 60, 40, 10, 10, 1], [220, 70, 30, 12, 8, 1]); console.log('huge battle', Date.now() - t, 'ms', x | 0); }

}
// Whole games between AIs: always finite, always legal, always finished.
if (GAMES) for (let n = 0; n < 1; n++) {
  const W = S.newWorld({ seats: [], size: 40 });
  while (!W.over && W.t < 6 * 3600) {
    run(W, 60);
    for (const c of W.civs) for (const k in c.r) assert(Number.isFinite(c.r[k]) && c.r[k] >= 0, c.n + k);
    for (const a of W.armies) assert(a.at >= 0 && a.or >= 0 && a.su >= 0 && a.u.every(x => x >= 0 && Number.isFinite(x)) && !W.civs[a.o].dead);
    for (const f of W.fleets) assert(f.s.every(x => x >= 0 && Number.isFinite(x)));
  }
  console.log('game', n, W.over, Math.round(W.t / 60) + ' min', W.civs.map(c => c.dead ? '-' : c.age + ':' + c.s.tiles).join(' ')); assert(W.over);
}
console.log('ok');

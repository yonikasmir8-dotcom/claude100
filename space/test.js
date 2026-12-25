// Run: node space/test.js runs three parts side by side: rules (with hostile input), battles (balance) and rooms (online and the worker). Name one to run it alone.
// node space/test.js games plays whole games between AIs instead.
const PART = process.argv[2]; if (!PART) { Promise.all(['rules', 'battles', 'rooms'].map(p => new Promise(ok => require('child_process').spawn(process.execPath, [__filename, p], { stdio: 'inherit' }).on('exit', ok)))).then(l => { console.log(l.some(x => x) ? 'FAILED' : 'all ok'); process.exit(l.some(x => x) ? 1 : 0); }); } else {
const assert = require('assert'), D = Object.assign({}, require('./data.js'), require('./paths.js'), require('./more.js'), require('./tales.js'), require('./saga.js')), S = require('./sim.js'), B = require('./battle.js'), N = require('./net.js');
Object.assign(globalThis, require('./war.js'));
const GAMES = PART === 'games'; globalThis.STRICT = true;
const run = (W, s) => { for (const end = W.t + s; W.t < end && !W.over;) S.tick(W); };
const world = o => S.newWorld({ seats: [{ n: 'Tester', f: 0 }], pace: 1, size: 60, ...o });
const rich = c => { for (const k in c.r) c.r[k] = 1e9; };

// The offline list of pictures in sw.js: 'art' writes it, 'rules' says when it is behind.
{ const fs = require('fs'), path = require('path'), file = path.join(__dirname, 'sw.js'), root = path.join(__dirname, 'art'), l = fs.existsSync(root) ? fs.readdirSync(root, { recursive: true }).map(f => f.replaceAll('\\', '/')).filter(f => f.endsWith('.webp')).map(f => f.slice(0, -5)).sort() : [], text = fs.readFileSync(file, 'utf8'), want = text.replace(/const ART = \[.*?\];/s, `const ART = [${l.map(f => `'${f}'`).join(', ')}];`);
  if (PART === 'art') { fs.writeFileSync(file, want); console.log(l.length, 'pictures listed in sw.js'); } else if (PART === 'rules' && want !== text) console.log('sw.js does not list every picture. Run: node space/test.js art'); }
if (PART === 'rules') {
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
  const back = () => V.armies.find(a => a.o === 0 && a.at !== i); for (let k = 0; k < 60 && !back(); k++) run(V, .5); const a = back(); assert(a, 'retreated'); assert(S.sum(a.u) > 3);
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
    for (let n = 0; n < 9 && c.qs.length; n++) { rich(c); const s = D.QUESTS[i].s[q.st]; q.w = 999; q.b = -999; Object.assign(c.s, { tiles: 99, worlds: 9, army: 99, fleet: 999, forest: 9, ley: 9, work: 9 }); c.s.b.temple = c.s.b.school = c.s.b.shop = 9; c.s.el = { bloom: 9, rain: 9 }; c.net = { 1: 99 }; c.sb = 99; c.cell = [{}]; c.fav[0] = 99; Object.assign(c.s.b, { dock: 9, fort: 9 }); assert.equal(S.cmd(W, 0, 'quest', [i, Math.min(pickAt, s.o.length - 1)]), null, D.QUESTS[i].n); } assert(c.qd.includes(i), D.QUESTS[i].n);
  }
}
{ // Tales: every happening can be told and answered three ways, what is chosen is remembered, and nothing is told out of turn.
  let W_; EVENTS.forEach((E, i) => E.o.forEach((_, k) => { if (!k && i % 8 === 0) W_ = world({ size: 20 }); const W = W_, c = W.civs[0]; W.over = null; c.dead = false; W.civs.forEach(x => { x.think = 1e9; }); c.pat = 0; c.age = E.a[0]; const e = { i, v: 1, m: 'Nobody' }; assert(!/[{}]|undefined/.test(told(W, c, E.t, e))); c.ev = { ...e, till: 1e9 }; boons(W, c, E.o[k][3], e); assert.equal(S.cmd(W, 0, 'event', [k]), null, E.n); run(W, 2); if (E.k) assert.equal(c.ch[E.k][0], k); assert(Object.values(c.m).every(Number.isFinite), E.n); }));
  const W = world(), c = W.civs[0], at = k => EVENTS.findIndex(e => e.k === k), all = () => { const l = new Set(); for (let n = 0; n < 400; n++) { const e = nextTale(W, c); if (e) l.add(e.i); } return l; };
  c.age = 4; W.t = 5000; assert(!all().has(at('promise2'))); c.ch = { promise: [0, 100, -1] }; assert(all().has(at('promise2'))); c.ch = { promise: [1, 100, -1] }; assert(!all().has(at('promise2')));
  for (let i = 0; i < CRISES.length; i++) {
    const W = world(), r = Math.random; let n = 0; W.civs.forEach(x => { x.think = 1e9; }); W.civs[2].age = 9; Math.random = () => [.001, (i + .5) / CRISES.length][n++] ?? r(); crisis(W); Math.random = r; assert.equal(W.cris.i, i); assert.equal(crisisNow(W).n, CRISES[i].n); assert.equal(W.fleets.some(f => f.cz), !CRISES[i].cure);
    run(W, 12); assert(W.civs.every(c => Object.values(c.m).every(Number.isFinite))); W.cris.t = -1e4; run(W, 6); assert(W.cris.over, CRISES[i].n); assert.equal(crisisNow(W), null);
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
{ // Faces: one each while the paintings last, for life; and a world saved before faces were kept looks the same when more paintings exist.
  const W = world(), near = staffOf(W).filter(([m, o]) => o < 8), l = near.map(([m]) => m.face); assert.equal(new Set(l).size, l.length); assert(l.every(k => PAINTED.some(p => p.k === k))); assert(near.every(([m]) => nameSuits(m.n, PAINTED.find(p => p.k === m.face).sex)));
  const m = W.civs[1].cm[0], f = m.face, c = W.civs[1], first = c.faces[0]; for (const age of [3, 5, 8]) { c.age = age; crownFace(W, c); } assert(c.faces[0] === first && Object.keys(c.faces).length === 4); W.civs[1].cm = []; W.civs[2].cell.push({ m, f: 1, t: 0 }); captive(W, W.civs[2], m.id, 'free'); assert.equal(m.face, f); assert(m.log.at(-1).k === 'freed');
  const old = JSON.parse(JSON.stringify(W)); delete old.art; delete old.mile; for (const c of old.civs) { delete c.faces; for (const m of c.cm) { delete m.face; delete m.log; } } const looks = W => JSON.stringify([staffOf(W).map(([m]) => m.face), W.civs.map(c => c.faces)]), a = looks(enlistWorld(JSON.parse(JSON.stringify(old))));
  const n = PAINTED.length; for (let i = 0; i < 9; i++) PAINTED.splice(i * 2, 0, { k: 'new' + i, e: [i % 4], cmd: i % 2, n: 4, x: .5, y: .5 }); try { assert.equal(looks(enlistWorld(JSON.parse(JSON.stringify(old)))), a, 'new paintings change nobody'); } finally { for (let i = PAINTED.length; i--;) if (PAINTED[i].k.startsWith('new')) PAINTED.splice(i, 1); } assert.equal(PAINTED.length, n);
}
{ // Natures: nobody new is two opposite things at once, and an old officer who is both is worth it only at the right moment.
  const W = world(), c = W.civs[0], m = c.cm[0]; m.tr = [0]; for (let k = 0; k < 60; k++) { m.lv = 1; m.xp = 9; m.pick = null; drillUp(W, c, m, 1); assert(m.pick.length === 2 && !m.pick.includes(1) && !m.pick.includes(8)); }
  const a = W.armies.find(a => a.o === 0); m.at = ['p', c.home]; const plain = S.strength(W, a); m.tr = [0, 1]; assert(traitNote(m) && S.strength(W, a) < plain); a.up = 1; assert(S.strength(W, a) > plain); m.tr = [1]; assert.equal(traitNote(m), '');
  m.tr = [0]; m.pick = [1, 3]; enlistWorld(W); assert(!m.pick.includes(1)); m.pick = null; c.xr = { i: 0, till: 1e9 }; for (const k of ['state', 'spies', 'war']) S.cmd(W, 0, 'delegate', [k, true]); run(W, 20); assert.equal(c.xr, null, 'a council answers the crossroads');
}
{ // The adviser: what it says can be done can be done, what it promises for stability is what the rules then head for, and a page that only sees the mirror hears the same.
  let acts = 0, calm = 0, kinds_ = new Set(), tried = {}; for (let g = 0; g < 2; g++) { const W = world({ seats: [], size: 30 }); run(W, 400 + g * 260); W.civs.forEach((c, i) => { c.ai = i > 7; if (i < 8) c.who = 'P' + i; if (i % 3 === 1) { c.sb = 40; c.ww = 60; c.min = [null, null, null]; c.r.inf = 900; } if (i % 3 === 2) { c.r.cr = 3; c.rate.cr = -2; c.pol[2] = 1; } if (i === 3) c.rd = { p: c.home, i: c.cap, g: 99, till: W.t + 40 }; if (i === 4) { c.res = null; c.fo = null; } S.recalc(W, c); }); W.n++;
    const M = new N.Mirror(); for (const [k, v] of N.chunks(W)) M.put(k, v);
    for (const c of W.civs.slice(0, 8)) { if (c.dead) continue; const l = S.outlook(W, c), up = S.nextUp(W, c); assert(up.length > 0 && up.length < 4 && up.every(x => x.x && x.why !== undefined)); assert.deepEqual(S.outlook(M.W, M.W.civs[c.i]).map(x => x.k + x.sev), l.map(x => x.k + x.sev));
      for (const o of l) { kinds_.add(o.k); assert(o.x && Number.isInteger(o.sev) && o.sev >= 0 && o.sev < 4 && (o.eta === null || o.eta >= 0) && o.why.every(w => w.length === 2 && Number.isFinite(w[1])), o.k); for (const f of o.fix) { assert(f.x && f.gain, o.k); if (!f.act || f.no || (tried[o.k + f.act[0]] = (tried[o.k + f.act[0]] || 0) + 1) > 4) continue; const V = JSON.parse(JSON.stringify(W)); S.census(V); const e = S.cmd(V, c.i, f.act[0], f.act.slice(1)); assert.equal(e, null, `${f.x}: ${e}`); acts++;
        const to = /^Heads for (\d+)%/.exec(f.gain); if (to && o.k !== 'weary' && /minister|policy|govern/.test(f.act[0])) { calm++; assert(Math.abs(Math.max(0, Math.min(100, S.sum(S.breakdown(V, V.civs[c.i], 'sb').map(x => x[1])))) - to[1]) < 1.01, f.x); } } }
      for (const x of up) if (x.act && (tried[x.act[0]] = (tried[x.act[0]] || 0) + 1) < 5) { const V = JSON.parse(JSON.stringify(W)); S.census(V); assert.equal(S.cmd(V, c.i, x.act[0], x.act.slice(1)), null, x.x); } } }
  assert(acts > 20 && calm > 2 && ['coup', 'raid', 'idle'].every(k => kinds_.has(k)) && (kinds_.has('desert') || kinds_.has('broke')), [acts, calm, ...kinds_].join());
  { const W = world(), c = W.civs[0]; W.civs.forEach(x => { x.think = 1e9; }); c.pol[2] = 1; c.sb = 60; c.ww = 0; W.t = 1; c.m.stab = -40; const o = S.outlook(W, c).find(o => o.k === 'coup'); assert(o && o.eta > 0); let t = 0; while (c.sb > 35 && t++ < 999) c.sb += (o.to - c.sb) * .015; assert(Math.abs(t - o.eta) < 3, `${t} and ${o.eta}`); }
}
{ // Milestones happen once, for the people they happen to; marching time is the time it takes; styles read from the numbers.
  const W = world(), c = W.civs[0]; W.civs.forEach(x => { x.think = 1e9; }); S.setWar(W, 0, 1); S.setPeace(W, 0, 1); S.setWar(W, 0, 1); S.setWar(W, 2, 3); assert.deepEqual(W.mile.map(m => m.k), ['start', 'war']); assert.equal(W.mile[1].f, 1); rich(c); c.tech = Object.keys(D.TECH).filter(t => D.TECH[t].age === 0); S.cmd(W, 0, 'age', []); assert(W.mile.some(m => m.k === 'age' && m.n === 1 && m.x));
  S.setPeace(W, 0, 1); const a = W.armies.find(a => a.o === 0), s = W.sys[c.home], to = around(s.f, c.cap, 3).find(i => S.landPath(W, a, i)?.length === 3 && s.tiles[i].o === -1); if (to !== undefined) { assert.equal(S.cmd(W, 0, 'move', [a.id, to]), null); const t = S.marchTime(W, a), t0 = W.t; for (let k = 0; k < 400 && a.path.length; k++) S.tick(W); assert(Math.abs(W.t - t0 - t) < 1.6, `${W.t - t0} and ${t}`); assert.equal(S.marchTime(W, a), null); }
  D.FACTIONS.forEach((F, f) => { const s = S.styleOf(f); assert(s.tags.length && s.line && ['easy', 'fair', 'hard'].includes(s.start) && ['war', 'wealth', 'faith', 'craft', 'reach'].every(k => s[k] >= 1 && s[k] <= 5)); }); assert(S.styleOf(1).war > S.styleOf(0).war && S.styleOf(0).wealth > S.styleOf(1).wealth);
}
{ // Memory: what was done is remembered, moves bargains, is spoken of by name and place, and comes back as a tale about the same people.
  const W = world(), c = W.civs[0], d = W.civs[1]; W.civs.forEach(x => { x.think = 1e9; }); W.t = 1000; c.age = d.age = 4; const m = d.cm[0]; S.setWar(W, 0, 1); d.cm = []; c.cell.push({ m, f: 1, t: 0 }); captive(W, c, m.id, 'free'); assert(d.mem.some(x => x.k === 'mercy' && x.f === 0 && x.x.includes(m.n))); S.setPeace(W, 0, 1); assert.equal(befits(W, c, { mem: 'mercy' }), null, 'not at once'); W.t += 300; assert(recollect(W, m, 0).includes('sent me home')); const e = befits(W, c, { mem: 'mercy' }); assert(e.v === 1 && e.m.includes(m.n)); assert(told(W, c, D.EVENTS[taleOf('mercy')].t, e).includes(m.n));
  const o = { f: 1, k: 'pact', till: W.t + 60 }; c.offers = [o]; assert(because(W, o).includes(m.n)); W.op[1][0] = 0; const was = S.regard(W, 1, 0, 'pact'), v = verdict(W, c, d, [['treaty', 'trade']], []); remind(W, d, 'nuked', 0); assert(S.regard(W, 1, 0, 'pact') < was && verdict(W, c, d, [['treaty', 'trade']], []) < v); W.t += 3000; assert.equal(feeling(W, d, 0), 0, 'it fades');
  W.tr = [{ id: 1, k: 'nap', a: 0, b: 1, t: 0 }]; S.cmd(W, 0, 'tear', [1]); assert(d.mem.at(-1).k === 'tore' && befits(W, c, { mem: 'tore', gap: 0 }).m === 'non-aggression'); for (const E of D.EVENTS) if (E.if?.mem) assert(Object.hasOwn(MEMO, E.if.mem), E.k); chron(W, m, 'win', { f: 0, p: c.home, i: c.cap }); W.t += 100; assert(recollect(W, m, 0).includes(D.FACTIONS[c.f].cap), recollect(W, m, 0));
}
{ // The first raid is announced, can be met with the first soldiers, and is kept as a memory; the opening says where you are.
  for (const stay of [1, 0]) { const W = world(), c = W.civs[0], s = W.sys[c.home]; W.civs.forEach(x => { x.think = 1e9; }); assert(W.mile[0].k === 'start' && W.mile[0].x.length > 60); const i = S.sphere(13).nb[c.cap].find(j => s.tiles[j].t); Object.assign(s.tiles[i], { o: 0, l: 1 }); const a = W.armies.find(a => a.o === 0); run(W, 95); assert(c.rd?.first && c.rd.i === i && s.tiles[i].o === 0); assert.equal(c.ev.i, taleOf('well')); if (stay) { const f = S.outlook(W, c).find(o => o.k === 'raid').fix.find(f => !f.no); assert(f); assert.equal(S.cmd(W, 0, ...[f.act[0], f.act.slice(1)]), null); } else a.u = S.force(.2); run(W, 60); assert.equal(c.ch.raid1[0], stay ? 0 : 1); assert(W.mile.some(m => m.k === (stay ? 'held' : 'burned'))); }
}
{ // The first colony asks for a charter, and the answer lasts; a surplus is put to work; a standing order keeps the army up; a wide realm keeps less of what it yields.
  const W = world(), c = W.civs[0]; W.civs.forEach(x => { x.think = 1e9; }); c.age = 7; c.r.inf = 0; const p = W.sys.findIndex((s, p) => p !== c.home && !s.home); S.discover(W, p); const i = W.sys[p].tiles.findIndex(t => t.t && t.o === -1); S.cmd(W, 0, 'survey', [p]); Object.assign(W.sys[p].tiles[i], { j: { k: 'claim', o: 0, p: 0, d: 1 } }); c.ev = null; run(W, 16); assert(W.mile.some(m => m.k === 'colony')); assert.equal(c.ev.i, taleOf('charter')); const ma = c.m.ma || 0; assert.equal(S.cmd(W, 0, 'event', [0]), null); run(W, 2); assert(c.m.ma > ma + .05); assert(S.breakdown(W, c, 'ma').some(x => x[0] === 'Crown colonies' || x[0] === 'Civilian economy' || x[1]));
  const V = world(), d = V.civs[0]; V.civs.forEach(x => { x.think = 1e9; }); for (const k in d.r) d.r[k] = 1e5; d.res = d.deck[0][0][0]; d.pr[d.res] = 0; const sci = d.rate.sci; run(V, 5); assert(d.spv > 0); d.sp = 1; const inf = d.r.inf; d.r.inf = 5; run(V, 3); assert(d.r.inf > 5); assert.equal(S.cmd(V, 0, 'standing', [8]), null); d.mp = 9; run(V, 90); assert(d.s.army > 3, 'standing ' + d.s.army);
  const a = { age: 0, s: { tiles: 14 } }, b = { age: 0, s: { tiles: 56 } }; assert(S.girth(a) < .2 && S.girth(b) > .5);
}
{ // A people that was conquered stands up again when its conqueror stumbles.
  const W = world(), c = W.civs[1], d = W.civs[2], s = W.sys[c.home]; W.civs.forEach(x => { x.think = 1e9; }); const l = around(13, d.cap, 1); for (const i of l) Object.assign(s.tiles[i], { o: 1, cu: 2, rs: .5, l: 1 }); W.armies = W.armies.filter(a => a.o !== 2); d.dead = true; S.census(W); for (let k = 0; k < 90 && d.dead; k++) { c.sb = 38; for (const i of l) if (s.tiles[i].o === 1) s.tiles[i].rs = .5; run(W, 10); } assert(!d.dead && d.s.tiles > 3 && W.st[2][1] === S.WAR); run(W, 30);
}
{ // Nothing grows without end: summoned soldiers stop coming, a vassal's oath runs out, a Loom begun brings a league, and a first defeat leaves a crown.
  const W = world(), c = W.civs[0], d = W.civs[1]; W.civs.forEach(x => { x.think = 1e9; }); for (let k = 0; k < 40; k++) { muster(W, c, [20, 0, 0]); } assert(c.s.army < S.limit(c) * 1.5 + 62, 'army ' + c.s.army); d.lord = 0; run(W, 2); assert(d.oath > W.t); d.oath = W.t; run(W, 2); assert(d.lord === null && W.truce[0][1] > W.t);
  W.t = 1000; for (const x of W.civs) x.age = 9; const e = W.civs[2]; e.wo = { k: 10, st: 1, p: 0, paid: 0 }; for (let k = 0; k < 900 && !W.lg; k++) { e.wo ||= { k: 10, st: 1, p: 0, paid: 0 }; run(W, 2); } assert.equal(W.lg?.v, 2);
  const V = world(), a = V.civs[0], b = V.civs[1]; V.civs.forEach(x => { x.think = 1e9; }); const l = around(13, b.cap, 2); for (const i of l) Object.assign(V.sys[b.home].tiles[i], { o: 1, l: 1, g: 3 }); S.census(V); S.setWar(V, 0, 1); b.base = 60; V.score[0][1] = 50; a.ai = true; a.who = null; run(V, 6); assert(b.fell === 1 && b.lord === null && !b.dead && b.mem.some(m => m.k === 'spared'));
}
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
  assert.equal(typeof S.cmd(W, 0, 'deal', [1, [['res', 'cr', 1e6]], []]), 'string'); assert.equal(typeof S.cmd(W, 0, 'deal', [1, [['res', 'cr', -50]], []]), 'string'); assert.equal(S.cmd(W, 0, 'deal', [1, [], [['res', 'cr', 400]]]), null); assert(/“/.test(c.msg.at(-1).x), 'they say no'); assert.equal(d.r.cr, 500); run(W, 60); c.r.cr = d.r.cr = 500; W.op[1][0] = 60;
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
{ // The works queue: chains of work run by themselves, in order, once, and never on what is not possible.
  const W = world(), c = W.civs[0], s = W.sys[c.home], nb = S.sphere(13).nb, q = (...a) => S.cmd(W, 0, 'queue', a), i = nb[c.cap][0], far = nb[i].find(j => !nb[c.cap].includes(j) && j !== c.cap); for (const j of [i, far]) { Object.assign(s.tiles[j], { o: -1, t: 1, l: 0, g: 0, b: null }); delete s.tiles[j].mi; delete s.tiles[j].lr; } W.civs.forEach(x => { x.think = 1e9; });
  assert.equal(q(c.home, far, 'claim'), 'Too far from your land'); assert.equal(q(c.home, i, 'work'), 'Not possible here'); assert.equal(q(c.home, i, 'claim'), null); assert.equal(q(c.home, i, 'work'), null); assert.equal(q(c.home, far, 'claim'), null); assert.equal(typeof q(c.home, far, 'claim'), 'string'); rich(c); const was = JSON.stringify(c.wq); assert.equal(S.cmd(W, 0, 'queueup', [99]), 'Bad value'); assert.equal(JSON.stringify(c.wq), was);
  run(W, 30); assert.equal(s.tiles[i].o, 0); assert.equal(s.tiles[i].b, 'work'); assert.equal(s.tiles[far].o, 0); assert.equal(c.wq.length, 0);
  for (const k in c.r) c.r[k] = 0; const at = i, w = 'up'; assert.equal(q(c.home, at, w), null); assert.equal(q(c.home, c.cap, 'school'), null); assert.equal(c.wq.length, 2); assert.equal(S.cmd(W, 0, 'queueup', [1]), null); assert.equal(c.wq[0].w, 'school'); assert.equal(S.cmd(W, 0, 'unqueue', [0]), null); s.tiles[at].o = 1; run(W, 2); assert.equal(c.wq.length, 0, 'dropped'); assert(c.msg.some(m => /works list/.test(m.x)));
  s.tiles[at].o = 0; for (let k = 0; k < 60; k++) { const o = s.tiles.findIndex((t, x) => t.o < 0 && t.t && !nb[x].includes(c.cap)); if (o < 0) break; Object.assign(s.tiles[o], { o: 0, b: null, l: 1, j: null }); delete s.tiles[o].mi; q(c.home, o, 'school'); } assert(c.wq.length <= S.QUEUE); assert.equal(q(c.home, c.cap, 'shop'), 'The works list is full');
}
{ // Where the numbers come from: every part adds up to what is shown, at any age and with anything going on.
  for (const age of [0, 3, 6, 9]) { const W = world(); run(W, 5); for (const c of W.civs) { c.age = age; c.gov = []; c.pol = c.pol.map((_, k) => k % 3); c.tech = Object.keys(D.TECH).filter(t => D.TECH[t].age <= age && Math.random() < .3); c.min = [3, 8, 16]; c.gv = age ? 1 : 0; c.ox = 7; c.lab = [1, 4, 1, 3, 1]; S.recalc(W, c); } W.wint = .2; S.census(W);
    for (const c of W.civs) for (const k of ['fo', 'ma', 'cr', 'en', 'ex', 'inf', 'sci', 'ae', 'pop', 'mp', 'army', 'sb', 'ws']) { const l = S.breakdown(W, c, k), want = k in c.rate ? c.rate[k] : { pop: c.s.cap, mp: S.limit(c), army: c.s.army }[k], got = S.sum(l.map(x => x[1])); assert(l.every(x => typeof x[0] === 'string' && Number.isFinite(x[1])), k); assert(!l.some(x => x[0] === 'Since the last count'), k); if (want === undefined) assert(got >= 0 && got <= 100); else assert(Math.abs(got - want) < 1e-6 * Math.max(1, Math.abs(want)), k + ' ' + got + ' ' + want); } } assert.deepEqual(S.breakdown(world(), world().civs[0], '__proto__'), []);
}
{ // Answers to letters: the forecast is what then happens, yes and no apart, and asking changes nothing.
  for (const o of [{ k: 'demand', g: [], w: [['res', 'cr', 40]] }, { k: 'demand', g: [], w: [['treaty', 'tribute']] }, { k: 'pact' }, { k: 'peace' }, { k: 'deal', g: [['res', 'fo', 30]], w: [['res', 'cr', 10]] }, { k: 'deal', g: [['treaty', 'trade']], w: [] }]) for (const yes of [true, false]) {
    const W = world(), c = W.civs[0]; W.civs.forEach(x => { x.think = 1e9; }); c.r.cr = 100; W.civs[1].r.fo = 100; if (o.k === 'peace') S.setWar(W, 0, 1); c.offers = [{ f: 1, till: 1e9, ...o }]; const all = JSON.stringify(W), x = consequences(W, c, c.offers[0], yes), op = W.op[1][0], r = { ...c.r }; assert(because(W, c.offers[0]).length > 9); assert.equal(JSON.stringify(W), all); assert.equal(x.no, null);
    assert.equal(S.cmd(W, 0, 'answer', [0, yes]), null); assert.equal(Math.round(W.op[1][0] - op), x.op, o.k + yes); for (const k in r) assert.equal(Math.round(c.r[k] - r[k]), x.res[k] || 0); assert.equal(x.risk === 'war', W.st[0][1] === S.WAR); if (!yes) assert(x.op < 0, 'refusing is noticed'); else if (o.k !== 'demand' || x.res.cr) assert(x.op > 0); assert.equal(c.offers.length, 0);
  } }
{ // A fleet battle fought by hand is written back: ships, stations and the way out.
  for (const fled of [false, true]) { const W = world(), c = W.civs[0], d = W.civs[1]; W.civs.forEach(x => { x.think = 1e9; x.age = 8; }); S.setWar(W, 0, 1); W.sys[c.home].tiles[d.cap].b = 'battery'; S.census(W); W.fleets = [{ id: 501, o: 0, at: c.home, path: [], g: 0, s: [0, 30, 10, 0, 0, 0], c: S.force() }, { id: 502, o: 1, at: c.home, path: [], g: 0, s: [6, 2, 0, 0, 0, 0], c: S.force() }];
    const b = B.createBattle([{ o: 0, s: [0, 30, 10, 0, 0, 0], st: 0, dmg: 1, hp: 1, speed: 1 }, { o: 1, s: [6, 2, 0, 0, 0, 0], st: 1, dmg: 1, hp: 1, speed: 1 }]); Object.assign(b, { p: c.home, mine: [W.fleets[0]], foes: [W.fleets[1]] }); for (let k = 0; !b.over && (!fled || k < 20); k++) B.stepBattle(b, .1, true); const r = JSON.parse(JSON.stringify(B.battleReport(b, fled))), x = settleBattle(W, 0, r);
    assert.equal(x.won, fled ? 0 : 1); assert(W.fleets.every(f => f.s.every(n => n >= 0 && Number.isFinite(n)))); if (fled) assert(W.fleets[0].path.length, 'withdraws'); else { assert(S.sum(W.fleets[1].s) < .2); assert.equal(W.sys[c.home].tiles[d.cap].b, null); assert(x.theirs >= 8); } } }
{ // Difficulty: honest words, rising stakes, and worlds saved with the old numbers.
  assert.equal(S.DIFFS.length, 5); const by = k => S.DIFFS.map(x => x[k]); for (const k of ['eco', 'hand', 'wit', 'bold', 'gang', 'rough']) assert(by(k).every((v, i, l) => !i || v >= l[i - 1]), k); assert.equal(S.DIFFS[1].eco, 1); assert.equal(S.DIFFS[2].eco, 1);
  for (const [a, b] of [[.7, 0], [1, 1], [1.35, 2], [4, 4], [9, 1], ['x', 1], [undefined, 1]]) assert.equal(world({ diff: a }).diff, b); const W = world(); W.diff = 1.35; assert.equal(enlistWorld(W).diff, 2);
  const get = d => { const W = world({ diff: d }); S.census(W); return S.breakdown(W, W.civs[1], 'ma').filter(x => x[0] === 'Difficulty').reduce((a, x) => a + x[1], 0); }; assert(get(0) < 0 && get(1) === 0 && get(4) > 0);
}
{ // Raiders burn an empty border and break on a held one.
  for (const held of [0, 1]) { const W = world(), c = W.civs[0], s = W.sys[c.home], i = S.sphere(13).nb[c.cap][0]; W.civs.forEach(x => { x.think = 1e9; }); Object.assign(s.tiles[i], { o: 0, l: 2, g: 3, b: 'work' }); S.census(W); c.rd = { p: c.home, i, g: 20, till: W.t + 1 }; if (held) W.armies.find(a => a.o === 0).at = i, W.armies.find(a => a.o === 0).u = S.force(30); run(W, 3); assert.equal(c.rd, null); assert.equal(s.tiles[i].b, held ? 'work' : null); }
}
{ // Every command there is does what it says at least once. A new command without a line here fails the test.
  const nb = S.sphere(13).nb, T = (W, i) => W.sys[W.civs[0].home].tiles[i], N0 = W => nb[W.civs[0].cap][0], own = (W, x = {}) => { const i = N0(W), t = T(W, i); delete t.mi; delete t.lr; Object.assign(t, { o: 0, l: 1, g: 5, b: null, j: null, t: 1, ...x }); S.census(W); return i; }, foeAt = (W, o = 1) => own(W, { o }), army = W => W.armies.find(a => a.o === 0), ship = (W, x = {}) => { const f = { id: 700, o: 0, at: W.civs[0].home, path: [], g: 0, s: [4, 4, 0, 0, 0, 0], c: S.force(), ...x }; W.fleets = [f]; S.census(W); return f; }, m = W => W.civs[0].cm[0];
  const fightHere = W => { const i = foeAt(W); S.setWar(W, 0, 1); const a = army(W); a.at = i; a.u = S.force(20, 12, 5); W.armies.push(enlist(W.civs[1], { id: 900, o: 1, p: a.p, at: i, path: [], g: 0, u: S.force(20), or: 1, su: 1, xp: 0 }, 'Foe')); W.civs[0].cp = 10; run(W, .5); return a; };
  // name: [state → arguments ('H' is the home world), (world, first civ, before) → what must now be true]
  const LIST = {
    claim: [W => { const i = N0(W); own(W, { o: -1 }); return ['H', i]; }, (W, c) => T(W, N0(W)).j.k === 'claim'], up: [W => ['H', own(W)], W => T(W, N0(W)).j.k === 'up'], build: [W => ['H', own(W), 'market'], W => T(W, N0(W)).j.b === 'market'], raze: [W => ['H', own(W, { b: 'fort' })], W => T(W, N0(W)).b === null],
    survey: [W => { const p = W.sys.findIndex(s => !s.tiles.length); W.civs[0].seen.push(p); return [p]; }, (W, c) => W.sys[c.seen.at(-1)].tiles.length > 0],
    queue: [W => { W.civs[0].s.jobs = 99; return ['H', own(W), 'school']; }, (W, c) => c.wq.length + !!T(W, N0(W)).j === 1], unqueue: [W => { W.civs[0].wq = [{ p: W.civs[0].home, i: 0, w: 'up' }]; return [0]; }, (W, c) => !c.wq.length], queueup: [W => { W.civs[0].wq = [{ p: W.civs[0].home, i: 0, w: 'up' }, { p: W.civs[0].home, i: 1, w: 'up' }]; return [1]; }, (W, c) => c.wq[0].i === 1],
    train: [W => ['u', 0, 2, 0], (W, c) => c.q[0].n === 2], cancel: [W => { S.cmd(W, 0, 'train', ['u', 0, 2, 0]); return [0]; }, (W, c) => !c.q.length], research: [W => [W.civs[0].deck[0][1][0]], (W, c) => c.res === c.deck[0][1][0]], auto: [W => [true], (W, c) => c.autoR && c.res], focus: [W => { W.civs[0].br = ['land']; return [Object.keys(FOCUS).find(f => S.canFocus(W.civs[0], f))]; }, (W, c) => c.fo],
    age: [W => { W.civs[0].tech = W.civs[0].deck[0].slice(0, 4).map(x => x[0]); return []; }, (W, c) => c.age === 1], wonder: [W => [0], (W, c) => c.wo.k === 0], move: [W => [army(W).id, own(W)], W => army(W).path.length === 1], split: [W => { own(W); army(W).u = S.force(10); return [army(W).id]; }, W => W.armies.filter(a => a.o === 0).length === 2],
    fleet: [W => { ship(W); return [700, W.sys[W.civs[0].home].links[0]]; }, W => W.fleets[0].path.length === 1], splitf: [W => { ship(W); return [700, [2, 1, 0, 0, 0, 0]]; }, W => W.fleets.length === 2], load: [W => { ship(W); return [700, army(W).id]; }, W => S.sum(W.fleets[0].c) > 1], land: [W => { ship(W, { c: S.force(5) }); return [700, own(W)]; }, W => W.armies.filter(a => a.o === 0).length === 2 && !S.sum(W.fleets[0].c)],
    strike: [W => { S.setWar(W, 0, 1); T(W, W.civs[0].cap).b = 'silo'; return ['H', foeAt(W)]; }, W => W.strikes.length === 1], trade: [W => ['fo', 'ma'], (W, c, b) => c.r.fo < b.r.fo && c.r.ma > b.r.ma], gift: [W => [1], (W, c, b) => W.op[1][0] >= 14 && c.r.cr < b.r.cr], war: [W => [1], W => W.st[0][1] === 1 && W.st[1][0] === 1], offer: [W => { W.op[1][0] = 90; return [1, 'pact']; }, W => W.st[0][1] === 2],
    answer: [W => { W.civs[0].offers = [{ f: 1, k: 'pact', till: 1e9 }]; return [0, true]; }, W => W.st[0][1] === 2], event: [W => { W.civs[0].ev = { i: 0, till: 1e9 }; return [0]; }, (W, c) => !c.ev], vote: [W => { W.civs[0].age = 5; W.vote = { i: 0, till: 1e9, v: {} }; return [true, 5]; }, (W, c, b) => W.vote.v[0][1] === 5 && c.r.inf === b.r.inf - 5],
    govern: [W => { W.civs[0].age = 2; return [3]; }, (W, c) => c.gv === 3 && c.m.sci >= .12], policy: [W => [2, 0], (W, c) => c.pol[2] === 0], minister: [W => [3], (W, c) => c.min[0] === 3], labour: [W => [[4, 2, 2, 1, 1]], (W, c) => c.lab[0] === 4], doctrine: [W => { W.civs[0].ax = 100; return [1]; }, (W, c) => c.doc === 1 && c.dl === 1 && c.ax < 100], design: [W => [0, 'Test', S.force(2, 1)], (W, c) => c.tp[0].u[1] === 1],
    refit: [W => { W.civs[0].age = 8; return [0, 0, 1]; }, (W, c) => c.sh[0][0] === 1], hire: [W => [], (W, c, b) => c.cm.length === b.cm.length + 1], post: [W => { m(W).at = null; return [m(W).id, 'p', W.civs[0].home]; }, W => m(W).at[0] === 'p'], learn: [W => { m(W).pick = [1, 2]; return [m(W).id, 0]; }, W => m(W).tr.includes(1) && !m(W).pick], dismiss: [W => [m(W).id], (W, c) => !c.cm.length],
    plan: [W => [W.civs[0].home, 'push'], (W, c) => c.plan[c.home].m === 'push' && army(W).pl === 1], assign: [W => { S.cmd(W, 0, 'plan', [W.civs[0].home, 'push']); return [army(W).id, false]; }, W => army(W).pl === 0], justify: [W => [1], (W, c) => c.jus.d === 1], decide: [W => [0], (W, c) => c.cd[0] > W.t], agents: [W => [1, 1], (W, c) => c.ag[1] === 1], mission: [W => { W.civs[0].net[1] = 100; return [1, 'unrest']; }, (W, c) => c.net[1] < 100],
    terms: [W => { W.conf = [{ w: 0, d: 1, pts: 90, till: 1e9 }]; return [1, ['vassal']]; }, W => W.civs[1].lord === 0 && !W.conf.length], secede: [W => { W.civs[0].lord = 1; return []; }, (W, c) => c.lord === null && W.st[0][1] === 1], delegate: [W => ['war', true], (W, c) => c.del.war], surplus: [W => [2], (W, c) => c.sp === 2], standing: [W => [20], (W, c) => c.std === 20], appeal: [W => { W.cris = { i: CRISES.findIndex(x => x.cure?.[0] === 'school'), t: W.t, b: 0, q: 9 }; W.op[1][0] = 50; const o = around(13, W.civs[1].cap, 1)[1]; Object.assign(T(W, o), { o: 1, l: 1, b: null }); run(W, 1); return []; }, (W, c, b) => W.sys[c.home].tiles.some(t => t.b === 'school' || t.j?.b === 'school') && c.apl > W.t], gov: [W => ['H', true], (W, c) => c.gov.includes(c.home)],
    origin: [W => [0], (W, c) => c.or !== null && !c.oo], branch: [W => { W.civs[0].bp = ['land', 'arms']; return [0]; }, (W, c) => c.br.includes('land')], cross: [W => { W.civs[0].xr = { i: 0, till: 1e9 }; return [0]; }, (W, c) => c.crd.length === 1 && !c.xr], quest: [W => { const c = W.civs[0]; c.qs = [{ i: 0, st: 0, p: c.home, at: c.cap, w: 999, b: -99, t: 0 }]; Object.assign(c.s, { tiles: 99, army: 99 }); return [0, 0]; }, (W, c, b) => JSON.stringify(c.qs) !== JSON.stringify(b.qs)], abandon: [W => { W.civs[0].qs = [{ i: 3, st: 0 }]; return [3]; }, (W, c) => !c.qs.length],
    cast: [W => { W.civs[0].gain = { 0: 20, 2: 20 }; S.recalc(W, W.civs[0]); run(W, 1); const k = S.powersOf(W.civs[0]).find(k => D.POWERS[k].tg === 'own'); return [k, W.civs[0].home, own(W)]; }, (W, c, b) => c.casts === 1 && c.r.ae < b.r.ae], court: [W => { run(W, 1); W.mn[0].p = W.civs[0].home; W.mn[0].at = W.civs[0].cap; return [0]; }, W => W.mn[0].by[0] === 1], patron: [W => [1], (W, c) => c.pat === 1 && c.fav[1] >= 10], worship: [W => [1], (W, c) => c.fav[1] >= 10],
    equip: [W => { W.civs[0].age = 2; return [0, 0, 1]; }, (W, c) => c.gr[0][0] === 1], tactic: [W => { const a = fightHere(W); a.lk = 0; return [a.id, 1]; }, W => army(W).ta === 1], staff: [W => [fightHere(W).id, 'fire'], (W, c) => c.cp < 10], disband: [W => [army(W).id], (W, c, b) => !army(W) && c.mp > b.mp], title: [W => [army(W).id, 'The <b>Old</b> Guard'], W => army(W).n === 'The bOldb Guard'], captive: [W => { W.civs[0].cell = [{ m: { id: 77, n: 'A B', lv: 1, tr: [], vs: {} }, f: 1, t: 0 }]; return [77, 'free']; }, (W, c) => !c.cell.length && W.civs[1].cm.some(m => m.id === 77)],
    deal: [W => { W.op[1][0] = 80; return [1, [['res', 'cr', 90]], [['treaty', 'trade']]]; }, W => W.tr.length === 1], demand: [W => { W.armies.push(enlist(W.civs[0], { id: 901, o: 0, p: W.civs[0].home, at: W.civs[0].cap, path: [], g: 0, u: S.force(900), or: 1, su: 1, xp: 0 }, 'Big')); S.census(W); W.civs[1].r.cr = 200; return [1, ['res', 'cr', 20]]; }, (W, c, b) => c.r.cr > b.r.cr && W.truce[0][1] > W.t], tear: [W => { W.tr = [{ id: 5, k: 'nap', a: 0, b: 1, t: 0 }]; return [5]; }, (W, c) => !W.tr.length && c.bad >= 12],
    embargo: [W => { S.recalc(W, W.civs[1]); W.was = W.civs[1].m.cr || 0; return [1]; }, W => W.tr[0].k === 'embargo' && W.civs[1].m.cr < W.was], denounce: [W => [1], W => W.op[1][0] <= -20 && W.civs[1].bad >= 4], atom: [W => { W.civs[0].age = 6; return []; }, (W, c) => c.atom === 1], warhead: [W => { Object.assign(W.civs[0], { age: 6, atom: 100 }); T(W, W.civs[0].cap).b = 'silo'; S.census(W); return [0]; }, (W, c) => c.nb.k === 0], launch: [W => { S.setWar(W, 0, 1); T(W, W.civs[0].cap).b = 'silo'; W.civs[0].nu = [1, 0, 0, 0]; return [0, W.civs[0].home, foeAt(W)]; }, (W, c) => !c.nu[0] && W.strikes.length === 1], scrap: [W => { W.civs[0].nu = [1, 0, 0, 0]; return [0]; }, (W, c) => !c.nu[0]],
  };
  assert.deepEqual(Object.keys(S.CMDS).filter(k => !LIST[k]), [], 'commands nobody tests');
  const bad = []; for (const n in LIST) { const W = world(), c = W.civs[0]; W.civs.forEach(x => { x.think = 1e9; }); rich(c); const l = LIST[n][0](W).map(x => x === 'H' ? c.home : x); c.r.ae = 100; const b = JSON.parse(JSON.stringify(c)), e = S.cmd(W, 0, n, l); if (e) bad.push(n + ': ' + e); else if (!LIST[n][1](W, c, b)) bad.push(n + ' did nothing'); run(W, 3); } assert.deepEqual(bad, []);
}
{ // Time is told the way people of the age would tell it, never in seconds of play
  const at = (age, s) => D.span({ age }, s); assert.deepEqual([at(0, 48), at(4, 48), at(6, 48), at(6, 1), at(6, 90), at(0, 1), at(6, 5)], ['12 years', '4 years', '11 months', '1 week', '21 months', '3 months', '5 weeks']);
  assert.equal(at(3, Infinity), 'an age'); assert.equal(D.inWorld({ age: 6 }, 'for 45 seconds.'), 'for 10 months.');
}
{ // One whole route through real commands, with only the stores and the clock helped along: land, work, study, letters, war, the ages, orbit, another world, and back from a save.
  let W = world({ size: 24 }), c = W.civs[0]; const h = c.home, s = () => W.sys[h], nb = S.sphere(13).nb, ok = (n, ...a) => assert.equal(S.cmd(W, 0, n, a), null, n), sec = (n, f) => { for (let k = 0; k < n && !(f && f()); k++) { rich(c); c.sb = c.ws = 80; if (c.res) c.pr[c.res] = 1e9; if (c.fo) c.fp = 1e9; if (c.ev) S.cmd(W, 0, 'event', [0]); c.rd = null; run(W, 1); } }; W.civs.forEach(x => { if (x.i) x.think = 1e9; });
  ok('origin', 0); const i = nb[c.cap].find(j => s().tiles[j].o === -1 && s().tiles[j].t); ok('claim', h, i); sec(8); assert.equal(s().tiles[i].o, 0); ok('queue', h, i, 'work'); ok('queue', h, i, 'up'); sec(30, () => s().tiles[i].l > 1); assert.equal(s().tiles[i].b, 'work'); assert.equal(s().tiles[i].l, 2);
  ok('train', 'u', 0, 1, h); sec(20, () => !c.q.length); assert(c.s.army > 2); ok('labour', [3, 2, 2, 2, 1]);
  const known = c.tech.length; ok('research', c.deck[0][0][0]); sec(3); assert.equal(c.tech.length, known + 1);
  W.op[1][0] = 90; ok('offer', 1, 'pact'); assert.equal(W.st[0][1], S.PACT ?? 2); c.offers.push({ f: 2, k: 'demand', g: [], w: [['res', 'cr', 50]], till: 1e9 }, { f: 3, k: 'demand', g: [], w: [['res', 'cr', 50]], till: 1e9 }); let cr = c.r.cr; ok('answer', 0, true); assert.equal(c.r.cr, cr - 50); cr = c.r.cr; ok('answer', 0, false); assert.equal(c.r.cr, cr); assert(W.civs[3].cb[0] > W.t && !(W.civs[2].cb[0] > W.t));
  const d = W.civs[4], j = nb[c.cap].find(x => x !== i && s().tiles[x].t); Object.assign(s().tiles[j], { o: 4, l: 1, g: 2 }); delete s().tiles[j].mi; const a = W.armies.find(a => a.o === 0); a.at = c.cap; ok('war', 4); assert.equal(W.st[0][4], S.WAR); ok('move', a.id, j); sec(25, () => s().tiles[j].o === 0); assert.equal(s().tiles[j].o, 0); assert.equal(c.conq, 1); W.op[4][0] = 100; d.warAt = -999; d.ws = 5; sec(9); ok('offer', 4, 'peace'); assert.equal(W.st[0][4], 0);
  for (let g = 0; g < 400 && c.age < 7; g++) { if (c.xr) for (let k = 0; k < 4 && c.xr; k++) S.cmd(W, 0, 'cross', [k]); if (c.bp) S.cmd(W, 0, 'branch', [0]); if (!c.res) S.cmd(W, 0, 'research', [c.deck[c.age].map(x => x[0]).find(t => !c.tech.includes(t))]); S.cmd(W, 0, 'age', []); sec(1); } assert.equal(c.age, 7, 'reached orbit');
  if (s().tiles[c.cap].b) ok('raze', h, c.cap); ok('build', h, c.cap, 'yard'); sec(20); for (const k of [0, 1, 1]) ok('train', 's', k, 3, h); sec(240, () => !c.q.length); assert(c.s.fleet > 100); W.fleets = W.fleets.filter(f => f.o === 0);
  const f = W.fleets.find(f => f.o === 0), to = s().links[0]; ok('fleet', f.id, to); sec(90, () => W.fleets.some(f => f.o === 0 && f.at === to && !f.path.length)); const w = W.sys[to], g = w.tiles.findIndex(t => t.o === -1 && t.t); assert(g >= 0); ok('claim', to, g); sec(20, () => w.tiles[g].o === 0); assert.equal(w.tiles[g].o, 0); run(W, 1); assert.equal(c.s.worlds, 2); ok('fleet', f.id, h); sec(90, () => f.at === h || !W.fleets.includes(f));
  const text = JSON.stringify(W); W = enlistWorld(JSON.parse(text)); assert.equal(JSON.stringify(W), text, 'a save read back is the same world'); c = W.civs[0]; run(W, 20); assert.equal(c.age, 7); assert.equal(W.sys[to].tiles[g].o, 0);
}
}
if (PART === 'battles') {
// Battle balance at equal cost: each class beats its prey.
const side = (o, s) => ({ o, s, st: 0, dmg: 1, hp: 1, speed: 1 });
const fight = (a, b) => { const x = B.createBattle([side(0, a), side(1, b)]); while (!x.over) { B.autoAbilities(x, 0); B.autoAbilities(x, 1); B.stepBattle(x, 1 / 15, true); } return S.fleetValue(x.over[0].slice(0, 6)) - S.fleetValue(x.over[1].slice(0, 6)); };
const rate = (a, b, n = 16) => { let w = 0; for (let i = 0; i < n; i++) w += i % 2 ? fight(a, b) > 0 : fight(b, a) < 0; return w / n; };
const I = [30, 0, 0, 0, 0, 0], F = [0, 12, 0, 0, 0, 0], C = [0, 0, 5, 0, 0, 0], DN = [0, 0, 0, 0, 2, 0];
const r = { 'I>C': rate(I, C), 'C>F': rate(C, F), 'F>I': rate(F, I), 'D/I': rate(DN, I), 'D/F': rate(DN, F), 'D/C': rate(DN, C), 'Carrier/F': rate([0, 0, 0, 10, 0, 0], [0, 36, 0, 0, 0, 0]), 'Titan/C': rate([0, 0, 0, 0, 0, 3], [0, 0, 25, 0, 0, 0]) };
console.log('battles', r); for (const k of ['I>C', 'C>F', 'F>I']) assert(r[k] > .75, k + ' ' + r[k]);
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
// The single player's worker, for real: the same world as without it, every command once, old saves welcome.
async function threads() {
  const { Worker } = require('worker_threads'), nap = ms => new Promise(r => setTimeout(r, ms)), SEED = "let q=7;Math.random=()=>(q=Math.imul(q^q>>>15,0x2c1b3c6d)+0x9e3779b9|0,(q^q>>>14)>>>0)/4294967296;";
  const open = async (start, on = {}) => { const w = new Worker(SEED + `require(${JSON.stringify(require.resolve('./simworker.js'))})`, { eval: true }), o = { postMessage: m => w.postMessage(m), terminate: () => w.terminate() }; w.on('message', m => o.onmessage?.({ data: m })); w.on('error', e => o.onerror?.(e)); await new Promise(r => { o.onmessage = e => { if (e.data.k === 'up') r(); }; }); return N.linkWorker(o, start, on); };
  const text = JSON.stringify(world()), log = [], L = await open({ W: JSON.parse(text) }); L.speed(8);
  for (let k = 0; k < 5; k++) { await nap(250); L.hold('dialog', true); L.speed([1, 3, 8, 0, 8][k]); const n = JSON.parse(await L.save()).n; for (const c of [['labour', [[4, 3, 1, 1, 1]]], ['trade', ['fo', 'ma']], ['train', ['u', 0, 1, 0]], ['queue', [0, 1e9, 'up']]]) log.push([n, ...c, await L.send(...c)]); if (k === 3) L.speed(8); L.hold('dialog', false); }
  for (let k = 0; k < 60 && L.W.n < 90; k++) await nap(100); L.hold('dialog', true); const got = await L.save(), end = JSON.parse(got).n; assert(end > 60, 'time passed ' + end); assert.deepEqual([...N.chunks(L.W)].filter(x => !/\.s$/.test(x[0])).sort(), [...N.chunks(JSON.parse(got))].filter(x => !/\.s$/.test(x[0])).sort(), 'the page shows what the worker holds'); L.close();
  const was = Math.random; (0, eval)(SEED); const W = enlistWorld(JSON.parse(text)); S.census(W); for (const [n, c, a, e] of log) { while (W.n < n) S.tick(W); assert.equal(S.cmd(W, 0, c, a), e, c); } while (W.n < end) S.tick(W); Math.random = was; assert.equal(JSON.stringify(W), got, 'the same world with or without a worker');
  // A hundred commands thrown at a running world while its speed changes: each is carried out exactly once.
  const V = world(); V.civs.forEach(x => { x.think = 1e9; }); V.civs[0].r.ex = 1e6; const each = Math.round(10 * S.COST(0)) * (V.civs[0].m.trade ? 2 : 3); let ups = 0; const K = await open({ W: V }, { world() { ups++; } }), all = []; for (let k = 0; k < 100; k++) { all.push(K.send('trade', ['ex', 'ma'])); if (k % 9 === 0) K.speed([0, 1, 3, 8][k % 4]); if (k % 13 === 0) { K.hold('battle', true); K.hold('battle', false); } if (k % 20 === 0) await nap(30); }
  const re = await Promise.all(all); assert(re.every(x => x === null)); K.speed(0); assert.equal(JSON.parse(await K.save()).civs[0].r.ex, 1e6 - 100 * each); assert.equal(K.W.civs[0].r.ex, 1e6 - 100 * each); assert(ups > 1); for (const bad of [['nope', []], ['claim', null], [null, 3]]) assert.equal(typeof await K.send(...bad), 'string'); const X = K.send('labour', [[2, 2, 2, 2, 2]]); K.close(); assert.equal(await X, null);
  // A world saved by the version before.
  const O = world(); O.diff = 1.35; for (const c of O.civs) for (const k of ['wq', 'ox', 'rd', 'gr', 'cell']) delete c[k]; delete O.tr; const P = await open({ W: O }); P.speed(8); for (let k = 0; k < 100 && P.W.t < 2; k++) await nap(100); assert(P.W.t >= 2); assert.equal(P.W.diff, 2); P.close(); await assert.rejects(open({ W: { sys: 3 } }, { error() {} }));
}
// A hosted room that loses messages: the guest still ends up with the host's world.
if (PART === 'rooms') (async () => {
  Object.assign(globalThis, S); const peers = []; let drop = 0;
  const lobby = { join: async () => { const me = { id: 'p' + peers.length, on: {}, seen: {}, left: [] }; peers.push(me); const view = () => peers.map(p => ({ peer: p.id, presence: p.seen, sameTab: p === me })); return { peers: view, presence: async d => { me.seen = d; }, on: (k, f) => { me.on[k] = f; }, onPeers: f => { me.left.push(f); }, leave: async () => {}, emit: async (k, d) => { const j = JSON.stringify(d); assert(j.length < 4000, 'message too big'); if (k === 'st' && ++drop === 3) return; setTimeout(() => peers.forEach(p => p.on[k]?.({ peer: me.id, data: JSON.parse(j), sameTab: p === me })), 2); } }; } };
  const W = S.newWorld({ seats: [{ n: 'Ada', f: 1 }], size: 60, pace: 1 }), host = await N.hostRoom(lobby, W), beat = setInterval(() => S.tick(W), 250); let G = null;
  const guest = await N.joinRoom(lobby, { code: host.code, name: 'Bo' }, { world(w) { G = w; } }); for (let i = 0; i < 200 && !G; i++) await new Promise(r => setTimeout(r, 100));
  assert(G, 'the world arrived'); assert.equal(await guest.send('origin', [0]), null); for (let i = 0; i < 50 && G.civs[guest.me].or === null; i++) await new Promise(r => setTimeout(r, 100));
  assert.equal(G.civs[guest.me].or, W.civs[guest.me].or); assert.equal(G.civs[guest.me].who, 'Bo'); clearInterval(beat); guest.close(); host.close(); await threads(); console.log('ok');
})().catch(e => { console.error(e); process.exit(1); });
}

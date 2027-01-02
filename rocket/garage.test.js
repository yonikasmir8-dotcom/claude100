// node rocket/garage.test.js : the catalogue, the fabricator and the fitting rules.
const assert = require('assert'), G = require('./garage.js'), T = G._test, MATS = eval('(' + require('fs').readFileSync(__dirname + '/sim.js', 'utf8').match(/const MATS = (\{.*?\});/)[1] + ')');
const save = o => ({ mats: {}, ch: 0, programs: [], garage: G.starter(), ...o }), rich = () => save({ ch: 16, mats: Object.fromEntries(Object.keys(MATS).map(k => [k, 999])) });
// catalogue: real materials, real slots, a cost for every gain, every slot has something to make
assert(T.PARTS.length >= 60, T.PARTS.length); assert.equal(new Set(T.PARTS.map(p => p.id)).size, T.PARTS.length);
for (const p of T.PARTS) { assert(T.SLOTS[p.cls][p.slot], p.id); for (const m in p.mats) assert(MATS[m], p.id + m); for (const k in p.fx) assert(T.KEYS.includes(k), p.id + k); assert(Object.values(p.fx).some(v => v > 1), p.id); assert.equal(!!p.mats.crystal, p.tier === 3, p.id + ' crystal marks the top tier'); }
for (const c in T.SLOTS) for (const s in T.SLOTS[c]) assert(T.PARTS.some(p => p.cls === c && p.slot === s), c + s);
for (const c of ['buggy', 'drone', 'bot']) assert(T.PARTS.filter(p => p.cls === c && p.tier === 1).every(p => Object.values(p.mats).reduce((t, n) => t + n, 0) <= 14), c + ' starters must be cheap');
for (const k of ['lift', 'speed', 'jump', 'melee', 'scan', 'battery', 'armour', 'heat', 'storm']) assert(T.PARTS.some(p => p.cls === 'bot' && p.fx[k] > 1), 'robot needs ' + k);
// stock is exactly 1, and each ship keeps its own fit
{ const s = rich(); for (const v in T.VEHICLES) assert(Object.values(G.stats(s, v)).every(x => x === 1)); T.fabricate(s, 'ship.hold.long', 2); assert(T.fit(s, 'swift', 'hold', 'ship.hold.long@2')); assert(G.stats(s, 'swift').hold > 1.6); assert.equal(G.stats(s, 'heron').hold, 1); }
// fabricating: gates, cost, curing, quality
{ const s = save({ mats: { scrap: 6, iron: 5 } }); assert.match(T.fabProblem(s, 'buggy.engine.turbine'), /locked/); assert.equal(T.fabricate(s, 'buggy.engine.turbine'), null); assert.equal(T.fabricate(s, 'buggy.engine.v8', 3), 'buggy.engine.v8@3'); assert.deepEqual(s.mats, { scrap: 0, iron: 0 }); assert.equal(s.garage.owned['buggy.engine.v8@3'], 1); assert.match(T.fabProblem(s, 'buggy.engine.v8'), /needed: 6 scrap, 5 iron/); assert.equal(T.fabricate(s, 'buggy.engine.v8'), null); }
{ const s = rich(); T.fabricate(s, 'buggy.engine.fusion', 2); assert.equal(s.garage.owned['buggy.engine.fusion@2'], undefined); assert.deepEqual(G.tick(s), []); assert.deepEqual(G.tick(s), ['buggy.engine.fusion@2']); assert.equal(s.garage.queue.length, 0); }
{ const s = rich(), v = n => { T.fabricate(s, 'buggy.engine.v8', n); T.fit(s, 'buggy', 'engine', 'buggy.engine.v8@' + n); return G.stats(s, 'buggy'); }, a = v(1), b = v(3); assert(b.speed > a.speed && b.cooling > a.cooling, 'quality helps both ways'); assert.equal(s.garage.owned['buggy.engine.v8@1'], 1, 'the old part goes back on the shelf'); }
{ const s = rich(); s.programs.push('fab'); assert.equal(T.fabricate(s, 'bot.arms.tool', 1), 'bot.arms.tool@2'); assert.equal(T.fabricate(s, 'bot.arms.tool', 3), 'bot.arms.tool@3'); }
// fitting only what you own, where it belongs
{ const s = rich(); assert(!T.fit(s, 'buggy', 'engine', 'buggy.engine.v8@1')); T.fabricate(s, 'buggy.engine.v8'); assert(!T.fit(s, 'drone', 'rotor', 'buggy.engine.v8@1')); assert(!T.fit(s, 'buggy', 'tyres', 'buggy.engine.v8@1')); assert(T.fit(s, 'buggy', 'engine', 'buggy.engine.v8@1')); assert(T.fit(s, 'buggy', 'engine', null)); assert.equal(s.garage.owned['buggy.engine.v8@1'], 1); }
// recycling never pays more than it cost
for (const p of T.PARTS) { const s = rich(), i = T.fabricate(s, p.id); G.tick(s); G.tick(s); assert(T.recycle(s, i)); assert.equal(T.recycle(s, i), null); for (const m in p.mats) assert(s.mats[m] < 999, p.id); }
// old and damaged saves
{ const s = { mats: {}, garage: { fitted: { buggy: { engine: 'gone.part@1' } }, owned: { 'nope@1': 2, 'buggy.engine.v8@1': 0 }, queue: [{ id: 'x', days: 1 }] } }; G.tick(s); assert.deepEqual([s.garage.fitted.buggy, s.garage.owned, s.garage.queue], [{}, {}, []]); assert(s.garage.look.bot.decal); delete s.garage; assert.equal(G.stats(s, 'drone').speed, 1); }
// the print: a steady hand earns three stars, no hands earn one
for (const t of [1, 2, 3]) { const run = f => { const m = T.newPrint(t); while (T.printStep(m, 1 / 60, f(m))); return T.printStars(m); }; assert.equal(run(m => m.heat < m.band), 3); assert.equal(run(() => false), 1); assert.equal(run(() => true), 1); }
console.log('ok:', T.PARTS.length, 'parts');

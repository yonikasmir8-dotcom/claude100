// node rocket/bench.test.js : circuit rules, routing, buying and repairs, without a browser.
const assert = require('assert'), B = require('./bench.js'), { K, take, fits, findSpot, blank, TEMPLATES } = B._test;
const has = (rig, type, re) => assert(B.stats(rig, type).faults.some(f => re.test(f)), `${re} not in ${B.stats(rig, type).faults}`), clone = o => JSON.parse(JSON.stringify(o));
const make = (type, level, slots, board) => { const r = { ...blank(), level, slots }; for (const id of board) { const b = findSpot(r, type, id); assert(b, 'no room for ' + id); r.board.push(b); } r.traces = B.autoRoute(r, type); return r; };
for (const t of Object.keys(B.RIGS)) { const s = B.stats(B.fromTemplate(t), t); assert(s.ok, t + ' template: ' + s.faults); }
const show = (n, { speed, lift, battery, armour, weapon, mass, watts }) => console.log(n, { speed, lift, battery, armour, weapon, mass, watts });
const st = B.starter(), r = st.rigs.drone, d = B.stats(r, 'drone'); show('starter drone', d);
assert(Math.abs(d.speed - 9) < 1 && d.lift === 6 && Math.abs(d.battery - 90) < 12 && d.armour === 30 && d.weapon === 4 && d.tools.arm && d.tools.laser === 1 && d.tools.scanner === 1); assert(JSON.stringify(st).length < 5000);
// each rule
let x = clone(r); x.traces = []; has(x, 'drone', /no power/); has(x, 'drone', /no signal line/); has(x, 'drone', /motor driver/); has(x, 'drone', /laser driver/);
x = clone(r); delete x.slots.pack; has(x, 'drone', /battery hardpoint/); x = clone(r); x.board = x.board.filter(b => b.id !== 'radio'); has(x, 'drone', /radio/); x = clone(r); x.slots.pack = 'lipo'; has(x, 'drone', /regulator in between/);
x = clone(r); { const p = B.analyze(x, 'drone').parts.find(p => p.c.id === 'sonar').pins; x.traces.push([p[0].x, p[0].y, p[1].x, p[1].y]); has(x, 'drone', /Short circuit/); }
{ const h = make('rover', 3, { pack: 'lion', motor: 'm3' }, ['reg5', 'mcu1', 'drv2', 'radio']); has(h, 'rover', /too hot/); h.board.push(findSpot(h, 'rover', 'sink')); h.traces = B.autoRoute(h, 'rover'); assert(B.stats(h, 'rover').ok, B.stats(h, 'rover').faults.join()); }
has(make('drone', 2, { pack: 'lipo', motor: 'm2', laser: 'las2' }, ['reg5', 'mcu1', 'drv2', 'radio', 'ldrv']), 'drone', /overloaded/);
// crossing copper on two sides stays apart; on one side it joins
x = { ...blank(), traces: [[5, 2, 9, 2, 0], [7, 0, 7, 4, 1]] }; { const { at, root } = B.analyze(x, 'drone').W; assert.notEqual(root(at(5, 2, 0)), root(at(7, 0, 1))); x.traces[1][4] = 0; const b = B.analyze(x, 'drone').W; assert.equal(b.root(b.at(5, 2, 0)), b.root(b.at(7, 0, 0))); }
// the router copes with the fullest builds
const top = make('drone', 3, { pack: 'fuelcell', motor: 'm3', arm: 'manip', laser: 'las2', weapon: 'gun2', tool: 'weld', cargo: 'rack', armour: 'ceram' }, ['mcu2', 'drv2', 'reg5', 'reg12', 'ldrv', 'radio', 'gyro', 'lidar', 'bank', 'jam']);
for (let i = 0; i < 4 && !B.stats(top, 'drone').ok; i++) { const b = findSpot(top, 'drone', 'sink'); assert(b, 'no room for a heat sink'); top.board.push(b); top.traces = B.autoRoute(top, 'drone'); }
const t = B.stats(top, 'drone'); show('best drone', t); assert(t.ok, t.faults.join()); assert(t.speed > 17 && t.lift >= 45 && t.battery > 300 && t.armour >= 140 && t.weapon > 70 && t.jammer);
show('basic exosuit', B.stats(B.fromTemplate('exo'), 'exo'));
const g = B.stats(make('guide', 2, { pack: 'lipo' }, ['reg5', 'reg12', 'mcu2', 'gyro', 'alt', 'fuse', 'relay', 'valve', 'can'].filter(i => i !== 'reg12')), 'guide'); assert(g.ok, g.faults.join()); assert(g.hold === .5 && g.autoChute && g.autoThrottle && g.autoBoost && g.peakReadout);
const price = type => B.RIGS[type].bodies[0].cost + [...Object.values(TEMPLATES[type].slots), ...TEMPLATES[type].board].reduce((s, id) => s + K[id].cost, 0);
console.log('prices', Object.keys(B.RIGS).map(k => k + ' $' + price(k)).join(', ')); assert(price('guide') <= 170 && Math.abs(price('exo') - 6e4) < 5e3);
// buying and repairs
const save = { cash: 10, mats: {}, comps: { m1: 1 }, rigs: clone(st.rigs) };
assert.equal(take(save, 'm1'), ''); assert.equal(save.cash, 10); assert.equal(take(save, 'claw'), ''); assert.equal(save.cash, 5); assert.match(take(save, 'lion'), /\$895, 4 copper/); assert.equal(save.cash, 5);
B.repair(save, 'drone', ['m1', 'radio', 'nonsense']); assert(!save.rigs.drone.slots.motor && !save.rigs.drone.board.some(b => b.id === 'radio')); assert.equal(B.stats(save.rigs.drone, 'drone').ok, false); B.repair(save, 'exo', ['m4']);
assert(!fits(r, 'drone', { id: 'mcu1', x: -1, y: 0, r: 0 }));
console.log('ok');

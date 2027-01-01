// node rocket/ship.test.js : docking, collision, shelter, hold and combat rules of the ship mode.
const assert = require('assert'), { dockCheck, load, raySphere, sheltered, bump, damage, absorb, leadTime, bossStage, LEVELS } = require('./ship.js')._test;
const at = (x, y, z) => ({ x, y, z }), good = { gap: 2, off: 1, speed: 3, angle: .1 };
assert.equal(dockCheck(good), '');
for (const [k, v, re] of [['gap', 20, /closer/], ['off', 4, /Line up/], ['angle', 1, /straight/], ['speed', 4.5, /fast/]]) assert.match(dockCheck({ ...good, [k]: v }), re);
const h = { carried: { iron: 15 }, mined: {} }; assert.equal(load(h, LEVELS[1].hold, 'ice', 3), 3); assert.equal(load(h, 20, 'iron', 9), 2); assert.equal(load(h, 20, 'ice', 1), 0); assert.deepEqual(h.mined, { ice: 3, iron: 2 });
assert.equal(raySphere(at(0, 0, 0), at(0, 0, 1), at(0, 0, 10), 2), 8); assert.equal(raySphere(at(0, 0, 0), at(0, 0, -1), at(0, 0, 10), 2), Infinity); assert.equal(raySphere(at(0, 0, 0), at(0, 0, 1), at(5, 0, 10), 2), Infinity);
const rock = { p: at(0, 0, 50), r: 20 }; assert(sheltered(at(0, 0, 0), at(0, 0, 1), [rock])); assert(!sheltered(at(0, 0, 0), at(0, 1, 0), [rock])); assert(!sheltered(at(0, 0, 0), at(0, 0, 1), [{ ...rock, dead: true }]));
const b = bump(at(0, 0, 11), at(0, 0, -20), 3, at(0, 0, 0), 10); assert.deepEqual([b.n.z, b.depth, b.hit], [1, 2, 20]); assert.equal(bump(at(0, 0, 14), at(0, 0, 0), 3, at(0, 0, 0), 10), null);
assert.equal(damage(4), 0); assert(damage(60) > 30 && damage(60) < LEVELS[1].hull);
assert.deepEqual(absorb(10, 4), { shield: 6, through: 0 }); assert.deepEqual(absorb(3, 8), { shield: 0, through: 5 });
// a led shot and its target are at the same place at the same time
{ const p = at(30, 5, 200), v = at(40, -10, 12), t = leadTime(at(0, 0, 0), p, v, 400), q = at(p.x + v.x * t, p.y + v.y * t, p.z + v.z * t); assert(t > 0 && Math.abs(Math.hypot(q.x, q.y, q.z) - 400 * t) < 1e-6); assert.equal(leadTime(at(0, 0, 0), at(0, 0, 100), at(0, 0, 500), 400), 0); }
assert.deepEqual([{ node: 2, gun: 3, core: 1 }, { node: 0, gun: 1, core: 1 }, { node: 0, gun: 0, core: 1 }, { node: 0, gun: 0, core: 0 }].map(bossStage), [1, 2, 3, 4]);
console.log('ship rules ok');

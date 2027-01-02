// node rocket/field.test.js : the ground game's rules, without three.js
const assert = require('assert'), F = require('./field.js')._test, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
for (const id of Object.keys(F.SITE)) {
  const L = F.makeLand(id), c = L.c, wet = L.water;
  for (let i = 0; i < 600; i++) { const x = (i * 377 % 3000) - 1500, z = (i * 711 % 3000) - 1500; assert(Number.isFinite(L.h(x, z))); }
  assert(L.h(0, 0) > wet + 1, id + ' base under water'); assert(Math.abs(L.h(9, 0) - L.h(0, 0)) < .3, id + ' base not flat'); assert.equal(L.sites.length, c.sites || 0, id + ' building sites');
  if (!c.earth) for (const m in c.ore) assert(L.nodes.filter(q => q.mat === m).length >= c.ore[m] - 1, `${id} ${m}`);
  for (const q of L.nodes) assert(L.h(q.x, q.z) > wet && Math.hypot(q.x, q.z) < L.edge, `${id} ${q.mat} out of reach`);
  const hard = L.flats.filter(f => !f.soft && f.r < 15); for (let i = 0; i < hard.length; i++) for (let j = 0; j < i; j++) assert(dist(hard[i], hard[j]) > hard[i].r + hard[j].r, id + ' things overlap');
  for (let s = 0; s < 12; s++) { const l = F.makeLoot(L, { pay: 10, parts: ['bottle'] }, F.rng(s)), a = l[0], d = Math.hypot(a.x, a.z); assert(a.wreck === undefined && d > F.BASE_R + 3 && d < (c.earth ? 112 : 31), `${id} first find at ${d}`); assert(L.h(a.x, a.z) > wet, id + ' first find under water'); for (const q of l) assert(q.wreck === undefined ? Number.isFinite(q.x) : L.wrecks[q.wreck], id + ' loot nowhere'); }
}
// Earth: every place is on the map, apart from the others, and joined to home by road
{ const L = F.makeLand('earth'), ids = new Set(L.places.map(p => p.id)); for (const id of ['home', 'scrap', 'suburb', 'airfield', 'complex', 'vault', 'canyon', 'arkone', 'camp1', 'camp2', 'mast1', 'mast2', 'mast3']) assert(ids.has(id), id);
  const on = new Set(['home']); for (let i = 0; i < 9; i++) for (const r of F.ROADS) if (r.some(q => on.has(q))) r.forEach(q => on.add(q)); for (const id of ids) assert(on.has(id), id + ' has no road');
  for (const p of L.places) { assert(Math.hypot(p.x, p.z) < L.edge - p.r, p.id); for (const q of L.places) if (p !== q) assert(dist(p, q) > 60, p.id + ' ' + q.id); if (p.wrecks) assert.equal(L.wrecks.filter(w => w.place === p.id).length, p.wrecks.length, p.id + ' wrecks'); }
  const speed = F.rigStats({ type: 'drone', speed: 9.8, battery: 93 }).speed, s = L.places.find(p => p.id === 'scrap'); assert((Math.hypot(s.x, s.z) - s.r) / speed < 10, 'scrapyard too far for a first trip');
  const post = L.places.filter(p => p.charge); for (const p of L.places) assert(Math.min(...post.map(q => dist(p, q))) < 440, p.id + ' is far from any charging post');
  for (const road of L.roads) for (let i = 1; i < road.length; i++) assert(Math.abs(road[i].y - road[i - 1].y) < 15, 'road too steep');
  const seen = new Set(['home']); assert(F.discover(L, seen, 'mast1').length > 2); assert.equal(F.discover(L, seen, 'mast1').length, 0); assert.equal(F.discover(L, seen, 'nowhere').length, 0); }
// country shares always add up, and every world has growth data. Oases are green, the rest is sand
{ const L = F.makeLand('earth'); for (let i = 0; i < 400; i++) { const b = L.biome(i * 97 % 2400 - 1200, i * 53 % 2400 - 1200), t = b.reduce((a, q) => a + q[1], 0); assert(Math.abs(t - 1) < .05); for (const q of b) assert(F.GROWTH[q[0]], q[0]); } for (const [x, z] of F.OASES) assert.equal(L.biome(x, z)[0][0], 'oasis'); assert.equal(L.biome(0, 60)[0][0], 'sand'); for (const id in F.SITE) if (id !== 'earth') assert(F.GROWTH[id], id); assert(L.towers.length > 25 && L.poles.length > 40); let hi = 0; for (let i = 0; i < 4000; i++) hi = Math.max(hi, L.h(i * 97 % 2000 - 1000, i * 53 % 2000 - 1000)); assert(hi > 45, 'no mesas ' + hi); }
// twenty memory shards, each in its own reachable spot
{ const L = F.makeLand('earth'), s = F.shardsOf(L); assert.equal(s.length, 20); assert.equal(new Set(s.map(q => q.id)).size, 20); for (const a of s) { assert(Math.hypot(a.x, a.z) < L.edge, a.id); for (const b of s) assert(a === b || dist(a, b) > 8, a.id + ' ' + b.id); } assert.deepEqual(F.shardsOf(F.makeLand('moon')), []); }
// one terraformer from raw materials: 2 frames for the tower and 2 inside the core
const inv = { iron: 11, copper: 4, crystal: 1, ice: 3, sand: 2 }; for (const id of ['frame', 'frame', 'frame', 'frame', 'glass', 'heater', 'pump', 'algae', 'core']) assert(F.craft(inv, id), id); assert(!F.craft(inv, 'frame') && !F.craft(inv, 'nonsense')); for (const s of F.STAGES) assert(inv[s]-- > 0, 'missing ' + s); assert(Object.values(inv).every(v => v === 0), JSON.stringify(inv));
// saved building work, including damaged saves
const mars = F.makeLand('mars'); assert.deepEqual(F.readBuilt(mars, { v: 1, b: [6, 2, 99, -4, 'x'] }), [6, 2, 6, 0, 0, 0]); for (const bad of [null, {}, { v: 1 }, { v: 1, b: 'zz' }, 7]) assert.deepEqual(F.readBuilt(mars, bad), [0, 0, 0, 0, 0, 0]);
// a gentle loss saves more modules than a violent one, and never invents any
const mods = Array.from({ length: 200 }, (_, i) => 'm' + i), soft = F.survivors(mods, .15, F.rng(1)), hard = F.survivors(mods, 2, F.rng(1)); assert(soft.length > 150 && hard.length < 50 && hard.length > 0 && soft.every(m => mods.includes(m))); assert.deepEqual(F.survivors(undefined, .5, F.rng(1)), []);
assert.equal(F.rigStats(undefined, 'rover').type, 'rover'); assert(F.rigStats({ type: 'exo', speed: NaN }).speed > 0); assert.equal(F.rigStats({ type: 'drone', tools: { arm: 1 } }).laser, 0);
console.log('field ok');

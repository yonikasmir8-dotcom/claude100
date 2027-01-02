// node rocket/sim.test.js : rule checks, then an autopilot plays the whole story with real money.
const assert = require('assert'), S = require('./sim.js');
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, calm = () => .5;

// o: lean (rad) after 5% of the burn, peak: cut engines when the coast peak passes this, strip: drop everything but the nose once empty
function pilot(f, o = {}) {
  let n = 0;
  while (!f.end && n++ < 60 * 900) {
    const s = S.stageNow(f), up = f.v >= 0, aim = up && f.h > 40 && f.h < 8e4 ? o.lean || 0 : 0;
    if (o.peak && S.peakOf(f) > o.peak) f.throttle = 0; else if (f.throttle) f.throttle = f.stress > .7 ? .35 : 1;
    if (s.boosters.length && s.boosters.every(b => b.fuel <= 0)) S.dropBoosters(f);
    if (s.fuel <= 0 && f.i < f.stages.length - (o.strip ? 0 : 1) && (f.i < f.stages.length - 1 || f.v < 0)) S.dropStage(f);
    if (o.strip && f.v < 0 && f.i < f.stages.length && f.throttle === 0) S.dropStage(f);
    S.readScience(f);
    if (S.canOrbit(f)) { f.end = 'orbit'; break; }
    if (Math.abs(f.h / S.ROCK - 1) < .07) S.intercept(f);
    const b = S.canLand(f); if (b && o.land?.includes(b.id) && f.h > b.at * .9) { f.bodies.push(b.id); if (f.pod.id === 'ark') f.end = 'ark'; else f.cargo.push({ t: 'cash', v: b.pay }); }
    if (!up && f.h < (o.chuteAt || 3000) && Math.abs(f.v) < (o.chuteV || 130)) S.openChute(f);
    S.step(f, 1 / 60, Math.max(-1, Math.min(1, -(f.tilt - aim) * 4 - f.spin)), rnd);
  }
  if (f.site) f.cargo.push({ t: 'cash', v: f.site.pay });
  assert(f.end, 'flight never ended ' + f.stack); assert([f.max, f.x, f.v].every(Number.isFinite), 'bad number ' + f.stack);
  return f;
}
const fly = (stack, o, env) => { assert.equal(S.problem(stack), '', stack.join()); return pilot(S.newFlight(stack, env), o); };

// rules
assert.match(S.problem(['cap']), /tank/); assert.match(S.problem(['cap', 'bottle']), /engine/); assert.match(S.problem(['cap', 'mega', 'nozzle']), /heavy/); assert.match(S.problem(['cap', 'bottle', 'warp']), /ordinary/);
assert.equal(S.stagesOf(['cap', 'binbag', 'kit', 'bottle', 'nozzle', 'cardfins', 'bottle', 'nozzle', 'nozzle']).length, 2);
S.PARTS.reduce((a, p) => (assert(p.at >= a.at, 'out of order ' + p.id), assert(p.cost >= 0), p));
assert.equal(S.unlockCount(5, 50, 50), 5); assert.equal(S.unlockCount(5, 51, 50), 6);
{ const s = S.START(); s.cash = 0; s.stack = ['cap', 'bottle', 'nozzle', 'nozzle', 'nozzle']; assert.equal(S.startMission(s), null, 'cannot launch without money'); assert.equal(s.stock.nozzle, 2); }
{ const a = fly(['capsule', 'ring', 'ablate', 'orange', 'kero'], { strip: 1 }), b = fly(['capsule', 'ring', 'orange', 'kero'], { strip: 1, chuteV: 1e9, chuteAt: 9e4 }); assert.equal(a.end, 'land'); assert.equal(b.chute, 'ripped'); assert.equal(b.end, 'crash'); }

// wrecks give some parts back; the guidance computer flies what a passive rocket cannot
{ const f = S.newFlight(['cone', 'steel', 'alcohol']); while (!f.end) S.step(f, 1 / 60, 0, calm); assert.equal(f.end, 'crash'); assert(f.got.length < 3);
  const many = Array.from({ length: 40 }, () => { const g = S.newFlight(['cap', 'tube', 'tube', 'powder']); while (!g.end) S.step(g, 1 / 60, 0, rnd); return g.got.length; }); assert(many.some(n => n > 0) && many.some(n => n < 4));
  const g = S.newFlight(['capsule', 'ring', 'steel', 'alcohol'], { guide: { hold: .4, autoChute: true, autoThrottle: true } }); while (!g.end) S.step(g, 1 / 60, 0, calm); assert.equal(g.end, 'land'); assert.equal(g.chute, 'open'); }

// orders can come down short, and a missed threat costs lives
{ const s = S.START(); Object.assign(s, { ch: 5, done: [0, 1, 2, 3, 4], cash: 1e5, open: 30, record: 1, day: 9, stack: ['cone', 'steel', 'alcohol'] }); assert.equal(S.order(s, () => 0), 'alcohol'); assert.equal(s.stock.alcohol, undefined); assert.match(S.missionProblem(s), /wasteland/);
  S.bank(s, [{ t: 'part', id: 'alcohol', drop: true }]); assert.equal(S.missionProblem(s), ''); assert(S.startMission(s));
  S.threats(s, {}); assert.equal(s.threat.id, 'raiders'); for (let i = 0; i < 6; i++) S.threats(s, {}); assert.equal(s.people, 112); }

// missions open in any order their needs allow; side jobs pay and refill
{ const s = S.START(); assert.deepEqual(S.openMissions(s), [0, 1]); S.advance(s, { kind: 'drone', items: [1], mats: {} }); assert.deepEqual(s.done, [1]); assert.deepEqual(S.openMissions(s), [0]);
  S.fillJobs(s, rnd); assert.equal(s.jobs.length, 3); const j = s.jobs[0], c = s.cash, r = S.settleTrip(s, 'drone', { items: [], mats: {}, jobsDone: [j.id], people: 2 }, calm); assert(s.cash >= c + j.pay); assert.equal(s.people, 122); assert.equal(s.jobs.length, 2); assert(r.lines.length); }

// programs cost shards and need what comes before them; the whole tree can be finished
{ const s = S.START(); assert(!S.install(s, 'defence')); assert(S.install(s, 'nav')); assert.equal(s.shards, 0); assert(!S.install(s, 'nav')); S.bank(s, [{ t: 'shard' }]); assert.equal(s.shards, 1); s.shards = 99;
  for (let i = 0; i < 12; i++) for (const p of S.PROGRAMS) S.install(s, p.id); assert.equal(s.programs.length, S.PROGRAMS.length); assert(S.flows(s).food.make > S.flows(S.START()).food.make); }

// the dome: alone you can hold on for food and water, waking people costs, neglect kills
{ const s = S.START(), f = S.flows(s); assert.equal(f.food.make, f.food.use); assert.equal(f.water.make, f.water.use); assert(f.power.make < f.power.use + 3);
  assert(S.wake(s, 'botany')); assert(!S.wake(s, 'botany')); assert(S.wake(s, 'mech')); assert.match(S.canWake(s, 'pilot'), /bunk/); assert(S.flows(s).air.use === 3);
  assert(!S.upgrade(s, 'scrubber')); Object.assign(s, { cash: 1e4, mats: { scrap: 9, iron: 99, copper: 99 } }); assert(S.upgrade(s, 'scrubber')); assert.equal(S.flows(s).air.make, 1);
  assert(S.upgradeAI(s)); assert.equal(s.ai, 1); assert(!S.upgradeAI({ ...s, cash: 0 }));
  assert.equal(S.harvest(s, 0), 3); assert.equal(S.harvest(s, 0), 0); assert(S.plant(s, 0)); for (let i = 0; i < 4; i++) S.nextDay(s, calm); assert.equal(S.harvest(s, 0), 3);
  for (const e of S.EVENTS) for (const k of [0, 1]) { const c = JSON.parse(JSON.stringify(s)); assert(S.domeEvent(c, e, k).text); assert(c.days >= 0 && c.food >= 0 && c.power >= 0 && c.people > 100); }
  const c = S.START(); for (let i = 0; i < 20; i++) S.nextDay(c, calm); assert(c.people < 120 && c.people > 60, 'air ran out: ' + c.people); }

// the story: [stack, autopilot options, crew]
const log = process.argv[2] ? console.log : () => {};
const save = S.START();
const M = (stack, o = {}, crew = false) => {
  save.stack = stack; save.crew = crew; const ch = save.ch, cost = S.needs(save).cost, locked = S.needs(save).buy.filter(id => S.PARTS.indexOf(S.P[id]) >= save.open);
  assert(!locked.length,  `day ${save.day}: no blueprint for ${locked} (open ${save.open}, record ${S.fmtDist(save.record)})`); assert(cost <= save.cash, `day ${save.day}: needs ${S.fmtCash(cost)}, has ${S.fmtCash(save.cash)}`); assert.equal(S.problem(stack), '', stack.join());
  const f = pilot(S.startMission(save), o), r = S.settle(save, f, calm), won = S.advance(save, r), th = S.threats(save, r);
  assert(!th.lost, 'missed ' + th.lost?.id);
  log(`day ${save.day} ${S.fmtDist(f.max)} ${f.end}${f.hit ? ' ' + f.hit.toFixed(1) + 'm/s' : ''} x=${S.fmtDist(Math.abs(f.x))} ${f.t.toFixed(0)}s cost ${S.fmtCash(cost)} -> ${S.fmtCash(save.cash)} days ${save.days} open ${save.open} ${f.site?.id || ''} ${f.bodies} ${won.map(w => '* ' + w.goal)} ${th.now ? '! ' + th.now.name : ''}${th.won ? 'stopped ' + th.won.name : ''} ${th.twists}`);
  if (save.days < 5 && save.cash > S.filterCost(save) * 2) { save.cash -= S.filterCost(save); save.days += 5; }
  return save.ch > ch;
};
module.exports = { S, M, save, fly };
if (require.main === module) { require('./story.test.js'); }

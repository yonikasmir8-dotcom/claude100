// node rocket/sim.test.js : plays the whole game with a simple bot and checks it can be finished.
const assert = require('assert'), S = require('./sim.js');
let seed = 1; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const calm = () => .5;

function fly(stack, r = calm, pilot = true) {
  const f = S.newFlight(stack); let n = 0;
  while (!f.end && n++ < 60 * 400) S.step(f, 1 / 60, pilot ? Math.max(-1, Math.min(1, -f.tilt * 4 - f.spin)) : 0, r);
  assert(f.end, 'flight never ended: ' + stack); assert(Number.isFinite(f.max), 'bad height: ' + stack);
  return f;
}
// basics
assert.match(S.problem(['cap']), /tank/); assert.match(S.problem(['cap', 'bottle']), /engine/);
assert.match(S.problem(['cap', 'mega', 'nozzle']), /heavy/); assert.match(S.problem(['cap', 'bottle', 'warp']), /ordinary/);
assert.equal(S.problem(['cap', 'bottle', 'nozzle']), '');
assert.equal(S.stagesOf(['cap', 'bottle', 'nozzle', 'cardfins', 'bottle', 'nozzle', 'nozzle']).length, 2);
assert.equal(S.stagesOf(['cap', 'bottle', 'nozzle', 'cardfins', 'bottle', 'nozzle', 'nozzle'])[0].engines.length, 2);
assert.equal(S.unlockCount(3, 50, 50), 3); assert.equal(S.unlockCount(3, 51, 50), 4);
S.PARTS.reduce((a, p) => (assert(p.at >= a.at, 'parts out of order ' + p.id), p));
{ const f = S.newFlight(['cryo', 'exotic', 'anti', 'exotic', 'anti']); while (!f.end) { S.step(f, 1 / 60, 0, calm); assert(f.v <= S.C); } }

// bot: random edits to the best rocket so far, launch whenever one beats the record
let open = 3, record = 0, best = ['cap', 'bottle', 'nozzle'], launches = 0;
const goal = S.PLACES.at(-1)[0];
while (record < goal) {
  let found = null, tries = 0;
  while (!found) {
    assert(tries++ < 6000, `stuck at ${S.fmtDist(record)} with ${open} parts, best ${best}`);
    let s = [...best];
    const avail = S.PARTS.slice(0, open), pick = k => { const a = avail.filter(p => p.kind === k), i = Math.max(0, a.length - 1 - Math.floor(rnd() * 3)); return a[i]?.id; };
    if (rnd() < .3) { s = [pick('pod')]; for (let n = 1 + Math.floor(rnd() * 4); n--;) { const t = pick('tank'); for (let k = 1 + Math.floor(rnd() * 3); k--;) s.push(t); const e = pick('engine'); for (let k = 1 + Math.floor(rnd() * 2); k--;) s.push(e); } }
    else for (let n = 1 + Math.floor(rnd() * 3); n--;) { const i = 1 + Math.floor(rnd() * s.length), k = ['pod', 'tank', 'engine', 'fins', 'boost'][Math.floor(rnd() * 5)], id = pick(k); if (k === 'pod') s[0] = id; else if (id) rnd() < .4 ? s.splice(i, 1) : rnd() < .5 ? s.splice(i, 1, id) : s.splice(i, 0, id); }
    if (s.length > S.MAX_PARTS || S.problem(s)) continue;
    const f = fly(s); if (f.max > record * 1.02) found = [s, f];
  }
  const [s, f] = found, was = open; open = S.unlockCount(open, f.max, record); record = f.max; best = s; launches++;
  if (process.argv[2]) console.log(launches, S.fmtDist(record), f.t.toFixed(0) + 's', f.end, s.join(' '), '=>', S.PARTS.slice(was, open).map(p => p.id).join(' '));
}
assert(launches >= 12, 'too short: ' + launches);
// steering and fins must matter for an early motor
const avg = (s, pilot) => Array.from({ length: 30 }, () => fly(s, rnd, pilot).max).reduce((a, b) => a + b) / 30;
const bare = ['cap', 'tube', 'tube', 'powder', 'powder'], finned = [...bare, 'cardfins'];
console.log('no fins hands off %d, no fins steered %d, fins hands off %d', avg(bare, false), avg(bare, true), avg(finned, false));
assert(avg(bare, true) > avg(bare, false)); assert(avg(finned, false) > avg(bare, false));
// wind and a hands-off pilot must not break anything
for (const s of [['cap', 'bottle', 'nozzle'], best]) console.log('hands off:', S.fmtDist(fly(s, rnd, false).max), ' piloted:', S.fmtDist(fly(s, rnd).max));
console.log('ok, finished in', launches, 'record launches');

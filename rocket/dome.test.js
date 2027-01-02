// node rocket/dome.test.js : the pod's wiring puzzle and the dome floor, without three.js.
const assert = require('assert'), D = require('./dome.js')._test;
let seed = 3; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
for (let k = 0; k < 40; k++) {
  const p = D.puzzle(rnd); assert.deepEqual([...p.slot].sort(), [0, 1, 2]);
  for (let i = 0; i < 3; i++) { const own = D.SLOTS[p.slot[i]]; if (i < 2) assert.equal(D.touch(p, i + 1, D.SLOTS[p.slot[i + 1]]), 'wait'); for (let j = 0; j < 3; j++) if (j !== p.slot[i]) assert.equal(D.touch(p, i, D.SLOTS[j]), 'short'); assert.equal(D.touch(p, i, [D.BAR.u, .05]), 'short'); assert.equal(D.touch(p, i, [-.05, .05]), ''); assert.equal(D.touch(p, i, own), 'join'); D.join(p); assert(Math.hypot(own[0] - D.WIRES[i].from[0], own[1] - D.WIRES[i].from[1]) < .292, 'wire too short'); }
  assert.equal(p.stage, 'splice'); let n = 0; while (!D.splice(p, 1 / 60, true)) assert(n++ < 200); assert.equal(D.lever(p, .5), false); assert(D.lever(p, .96)); assert.equal(p.stage, 'done');
}
{ const p = D.puzzle(rnd); let faints = 0; for (let i = 0; i < 60 * 900; i++) { if (D.breathe(p, 1 / 60)) faints++; assert(p.air > 0); } assert(faints > 3); const a = p.air; D.short(p); assert(p.air < a || p.air === 20); p.next = 2; for (let i = 0; i < 60 * 300; i++) D.breathe(p, 1 / 60); assert.equal(p.air, 360); }
{ const w = D.WIRES[0], n = Array.from({ length: 15 }, (_, i) => [w.from[0] + i * .006, w.from[1], .02]), old = n.map(q => [...q]); for (let i = 0; i < 900; i++) D.rope(n, old, .292, w.from, w.home, i > 300 && i < 600 ? [Math.sin(i * .2) * .1, Math.cos(i * .13) * .08, .03] : i >= 600 ? [.1, 0, .02] : null, 1 / 60); let l = 0; for (let i = 0; i < 14; i++) l += Math.hypot(...[0, 1, 2].map(k => n[i + 1][k] - n[i][k])); assert(l > .27 && l < .33, 'wire stretched to ' + l); assert.deepEqual(n[14], [.1, 0, .02]); }
for (let i = 0; i < 3000; i++) { const [x, z] = D.collide(...D.collide((rnd() - .5) * 50, (rnd() - .5) * 50)), r = Math.hypot(x, z); assert(r < 16.2 && r > 4.5, 'walked out of the dome at ' + r); }
assert.equal(new Set(Array.from({ length: 121 }, (_, i) => { const p = D.podAt(i); return p.deg.toFixed(2) + p.tier; })).size, 121);

// every emergency can be finished, every spot can be reached, and doing nothing costs more than doing it well
const sim = require('fs').readFileSync(__dirname + '/sim.js', 'utf8'), { START, domeEvent } = new Function('module', sim + ';return { START, domeEvent }')({ exports: {} });
const run = (id, right = true) => { const ev = D.begin(id, rnd); let n = 0; while (!ev.over && n++ < 60) { const t = D.todo(ev), s = ev.steps[ev.step]; assert(t.length, id + ' has nothing to do'); D.carry(ev, s.one ? t.find(x => !!x.right === right) || t[0] : t[0]); if (ev.errors > 2) right = true; } return ev; };
for (const id of Object.keys(D.EMERGENCY)) for (let i = 0; i < 20; i++) {
  const ev = run(id); assert(ev.over, id + ' cannot be finished'); assert.equal(D.doneShare(ev), 1);
  for (const s of ev.steps) for (const t of s.all || s.one) { const [x, y, z] = t.pos, l = Math.hypot(x, z); let best = 9; for (let a = -30; a <= 30; a += 3) for (let r = 5; r < 16; r += .5) { const q = Math.atan2(z, x) + a * Math.PI / 180, p = D.collide(...D.collide(Math.cos(q) * r, Math.sin(q) * r)); best = Math.min(best, Math.hypot(p[0] - x, p[1] - z, 1.72 - y)); } assert(best < 2.7, `${id}: "${t.label}" is ${best.toFixed(2)} m out of reach`); }
  const good = START(), r = D.settleEvent(good, ev, { domeEvent }); assert.equal(typeof r.text, 'string'); if (id === 'knock') continue; assert(r.fixed > .9);
  const bad = START(), ig = D.begin(id, rnd); ig.left = 0; D.settleEvent(bad, ig, { domeEvent }); const worth = s => s.days + s.food + s.water + s.power / 10 + s.people - Object.keys(s.broken).length * 3 + s.beds.filter(Boolean).length; assert(worth(good) >= worth(bad), id + ' rewards doing nothing');
}
{ const ev = run('pump', false); assert(ev.errors > 0); assert(D.score(.5, ev.errors, 1) < D.score(.5, 0, 1)); } assert.equal(D.score(0, 9, 1), .3); assert.equal(D.score(1, 0, 0), 0);
for (let i = 0; i < 300; i++) { const g = D.gap(rnd, i); assert(g >= 70 && g <= 160); const s = START(); assert(D.EMERGENCY[D.pick(s, rnd, 'fire')]); assert.notEqual(D.pick(s, rnd, 'fire'), 'fire'); s.beds = [null]; assert.notEqual(D.pick(s, rnd), 'blight'); }
console.log('ok: pod and dome rules');

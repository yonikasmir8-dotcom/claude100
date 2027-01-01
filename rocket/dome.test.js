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
for (let i = 0; i < 2000; i++) { const [x, z] = D.collide((rnd() - .5) * 50, (rnd() - .5) * 50), r = Math.hypot(x, z); assert(r < 16.2 && r > 4.9); }
console.log('ok: pod rules');

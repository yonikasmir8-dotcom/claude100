// War and words: the wider army roster, equipment, battle tactics, staff orders, named rivals, treaties, deals and the bomb.
// Like fate.js it is called by sim.js and uses its helpers.
if (typeof module !== 'undefined') Object.assign(globalThis, require('./fate.js'), { PAINTED: require('./people.js').PAINTED }); // of people.js only the list of paintings is wanted here

// ---- The roster beyond the first eight. line: fights in the line. g: 0 on foot, 1 mounted, 2 guns ----
UNITS.forEach((U, k) => { if (k < LINE) { U.line = 1; U.g = k; } });
UNITS.push(...[
  [['Skirmishers', 'Rangers', 'Light infantry', 'Shadow troopers'], 1, { fo: 8, cr: 6 }, 3, 6, 2, 0, 'At home in hills and woods, quick on the road. Beat ranged units.'],
  [['Shield bearers', 'Pikemen', 'Anti-tank crews', 'Lancebreakers'], 1, { fo: 10, ma: 8 }, 4, 9, 1, 0, 'Stop a charge dead and lose fewer men on your own soil. Beat riders and armour.'],
  [['Champions', 'Household guard', 'Shock troops', 'Void guard'], 2, { fo: 20, ma: 14, cr: 24 }, 9, 20, 0, 0, 'The best you have. Dear, slow to raise, at most three to a division. Beat infantry.'],
  [['', '', 'Flak guns', 'Sky shields'], 6, { ma: 16, cr: 8 }, 4, 10, -1, 2, 'Take away the enemy’s command of the air over a battle.'],
].map(([n, age, c, v, s, beats, g, t]) => ({ n: AGES.map((_, a) => n[a < 3 ? 0 : a < 5 ? 1 : a < 8 ? 2 : 3]), v, s, c, beats, t, age, g, line: 1 })), ...[
  [['Ditchers', 'Trench crews', 'Pioneers', 'Terraformers'], 2, { ma: 8, cr: 4 }, 'Dig in up to two and a half times as fast.'],
  [['Raftsmen', 'Bridge builders', 'Pontoon engineers', 'Grav bridges'], 2, { ma: 8, fo: 4 }, 'Rivers, beaches and broken ground stop costing you strength.'],
].map(([n, age, c, t]) => ({ n: AGES.map((_, a) => n[a < 3 ? 0 : a < 5 ? 1 : a < 8 ? 2 : 3]), v: 1, s: 6, c, beats: -1, t, age })));
const DIGGERS = 12, BRIDGES = 13, CHAMP0 = 14;
// One company of legends for each path. Needs three discoveries of it. One for every five line units gives the full effect.
const CHAMP = [
  { n: 'Walking anvils', t: 'Iron giants at the front: 15% fewer losses, +50% against walls.', fx: { take: .15, wall: .5 } }, { n: 'Battle circle', t: 'Mages drawn up in rows: +22% attack.', fx: { give: .22 } },
  { n: 'War beasts', t: 'What the forest lends you: +10% attack, and wounds close by themselves.', fx: { give: .1, heal: .012 } }, { n: 'Dread choir', t: 'Enemies lose heart 60% faster.', fx: { sap: .6 } },
  { n: 'Living saint', t: 'Nobody runs while she is watching: half the loss of organisation.', fx: { org: .5 } }, { n: 'Night host', t: 'A sixth of the enemy dead change sides.', fx: { raise: .16 } },
  { n: 'Oracle engine', t: 'Reads the enemy’s tactics and picks the answer far more often.', fx: { wit: .45 } }, { n: 'Titan frames', t: 'Rebuilt soldiers: +12% attack, 8% fewer losses.', fx: { give: .12, take: .08 } },
  { n: 'Reef lords', t: 'Landings cost nothing, and +10% attack.', fx: { sea: 1, give: .1 } }, { n: 'Sky riders', t: 'A quarter faster, and nobody gets behind them.', fx: { speed: .25, eyes: 1 } },
  { n: 'Free company', t: 'Every enemy that falls pays into your treasury.', fx: { loot: 1, give: .06 } }, { n: 'Second dawn', t: 'The first time the army breaks, it turns out it did not.', fx: { again: 1 } },
];
UNITS.push(...CHAMP.map((x, p) => ({ n: AGES.map(() => x.n), v: 3, s: 24, c: { fo: 14, ma: 14, cr: 22 }, beats: -1, t: x.t, age: 2, path: p })));

// ---- Equipment: one choice per slot for foot, mounted and guns. Numbers multiply. ----
const GEAR = [
  { n: 'Arms', o: [{ n: 'Standard issue', t: 'It works. Mostly.' }, { n: 'Heavy hitters', t: '+15% attack, slower', give: 1.15, speed: .94, cost: 1.12, age: 1 }, { n: 'Wall breakers', t: '+45% against walls', wall: 1.45, give: .97, age: 2 }, { n: 'Rapid arms', t: '+10% attack, +10% organisation', give: 1.1, org: 1.1, cost: 1.15, age: 4 }, { n: 'Masterwork', t: '+28% attack, costly', give: 1.28, cost: 1.4, age: 6 }] },
  { n: 'Protection', o: [{ n: 'Light', t: 'You can run in it' }, { n: 'Heavy plate', t: '14% fewer losses, slower', take: .86, speed: .9, cost: 1.12, age: 1 }, { n: 'Layered', t: '10% fewer losses', take: .9, cost: 1.06, age: 3 }, { n: 'Sealed suits', t: '12% fewer losses, shrugs off fallout and foul weather', take: .88, seal: 2, cost: 1.15, age: 6 }, { n: 'Shield belts', t: '24% fewer losses, costly', take: .76, cost: 1.38, age: 8 }] },
  { n: 'Kit', o: [{ n: 'Field pack', t: 'Bedroll, pot, spoon' }, { n: 'Mountain gear', t: 'Hills and woods stop slowing you', rough: 2, age: 1 }, { n: 'Remounts and lorries', t: '+20% speed', speed: 1.2, cost: 1.08, age: 2 }, { n: 'Signal sets', t: '+20% organisation', org: 1.2, cost: 1.06, age: 5 }, { n: 'Night eyes', t: '+8% attack, reads the enemy better', give: 1.08, wit: 1.2, age: 7 }] },
];
const ARMS_N = ['On foot', 'Mounted', 'Guns'];
const kinds = u => [u[0] + u[8] + u[9] + u[10], u[1], u[2] + u[11]], share = (u, g) => kinds(u)[g] / Math.max(.01, line(u));
const geared = (c, u, key) => { const K = kinds(u), n = K[0] + K[1] + K[2]; return n ? K.reduce((x, m, g) => x + (m && c.gr[g].reduce((y, o, s) => y * (GEAR[s].o[o][key] || 1), m)), 0) / n : 1; };
const champ = (a, key) => { let x = 0; for (let p = 0; p < 12; p++) if (a.u[CHAMP0 + p] && CHAMP[p].fx[key]) x += backing(a, CHAMP0 + p) * CHAMP[p].fx[key]; return x; };
// Why a unit cannot join a design, or null.
const noUnit = (c, k) => UNITS[k].path !== undefined && c.cnt[UNITS[k].path] < 3 ? `Needs 3 ${PATHS[UNITS[k].path].n} discoveries` : c.age < (UNITS[k].age || 0) ? `Opens in the ${AGES[UNITS[k].age].n}` : null;
const mostOf = k => UNITS[k].line ? k === 10 ? 3 : 12 : 2;
// Ready-made divisions, shaped to whatever this people can field today. w: weight of each line unit. s: support wanted, dearest first.
const ROLES = [
  { n: 'Line', t: 'Holds and advances. The one to have most of.', w: { 0: 4, 8: 1, 9: 1, 2: 2 }, s: [4, 7, 6] }, { n: 'Shock', t: 'Breaks a front open. Do not leave it alone at night.', w: { 1: 4, 10: 2, 0: 2, 2: 1 }, s: [5, 7, 4] },
  { n: 'Siege', t: 'For walls and the people behind them.', w: { 2: 5, 0: 2, 9: 1 }, s: [3, 6, 5] }, { n: 'Wall', t: 'Digs in and stays.', w: { 9: 4, 0: 2, 11: 1, 2: 2 }, s: [12, 4, 7] },
  { n: 'Raiders', t: 'Fast, light, gone.', w: { 1: 3, 8: 4 }, s: [5, 6, 13] }, { n: 'Marines', t: 'Beaches, rivers, other people’s ports.', w: { 0: 3, 8: 2, 10: 1, 2: 1 }, s: [13, 5, 4] },
];
function shape(c, r, answer) {
  const R = ROLES[r], n = slots(c), u = force(), l = Object.entries(answer ? { ...R.w, ...answer } : R.w).filter(([k]) => !noUnit(c, +k)), tot = l.reduce((x, [, w]) => x + w, 0);
  if (!l.length) u[0] = n; else { for (const [k, w] of l) u[k] = Math.min(mostOf(+k), Math.floor(n * w / tot)); for (let i = 0; line(u) < n && i < 40; i++) { const k = +l[i % l.length][0]; if (u[k] < mostOf(k)) u[k]++; } }
  if (n > 3) { const top = Math.ceil(n / 5); for (const k of R.s.filter(k => !noUnit(c, k)).slice(0, 2)) u[k] = Math.min(2, top); if (c.main >= 0 && !noUnit(c, CHAMP0 + c.main)) u[CHAMP0 + c.main] = 1; }
  return u;
}

// The weights that answer what a neighbour fields, for shape(). Empty when they field a bit of everything.
function answerTo(W, d, r) {
  const k = [0, 0, 0]; for (const a of W.armies) if (a.o === d.i) kinds(a.u).forEach((n, g) => { k[g] += n; }); const n = k[0] + k[1] + k[2], w = { ...ROLES[r].w }, more = (u, x) => { w[u] = (w[u] || 0) + x; }; if (n < 2) return null;
  if (k[1] / n > .32) more(9, 4); if (k[0] / n > .6) { more(2, 2); more(10, 2); } if (k[2] / n > .32) { more(1, 3); more(8, 2); } if ((d.s.air[d.home] || 0) > 1) more(11, 1); return w;
}
// ---- Tactics. Every army in a battle is using one. beats: the tactics it takes apart. ----
// give and take scale damage dealt and suffered, org how fast it tires, wall how fast it brings walls down.
const TACTICS = [
  { n: 'Line battle', t: 'Stand, load, fire.', give: 1, take: 1, beats: [] },
  { n: 'Charge', t: 'Straight at them.', give: 1.3, take: 1.15, beats: [3, 8, 13], r: .2 },
  { n: 'Shield wall', t: 'Shoulder to shoulder.', give: .82, take: .72, beats: [1, 6, 11, 14] },
  { n: 'Bombardment', t: 'Guns first, everyone else later.', give: 1.15, take: .95, wall: 1.35, beats: [2, 5, 17], g: .25 },
  { n: 'Flank march', t: 'Half in front, half behind.', give: 1.26, take: 1, beats: [2, 3, 12], sides: 1, age: 1 },
  { n: 'Elastic defence', t: 'Bend, let them in, close the door.', give: .95, take: .76, org: .6, beats: [1, 4, 11, 14], home: 1, age: 3 },
  { n: 'Storm', t: 'Ladders, grapnels, breaching charges.', give: 1.2, take: 1.3, wall: 1.7, beats: [0, 7] },
  { n: 'Ambush', t: 'They were never supposed to see you.', give: 1.32, take: .9, beats: [1, 4, 0], rough: 1, age: 1 },
  { n: 'Probe', t: 'Small bites, eyes open.', give: .92, take: .84, beats: [7, 6, 15] },
  { n: 'Fighting withdrawal', t: 'Leave slowly, and make it expensive.', give: .55, take: .5, org: .5, beats: [6, 14], flee: 1 },
  { n: 'Last stand', t: 'Nobody is going home.', give: 1.28, take: 1.12, org: 0, beats: [6, 9], home: 1 },
  { n: 'Lightning strike', t: 'Through the gap before they know it is one.', give: 1.36, take: 1.05, beats: [0, 2, 3, 12], r: .25, doc: 0 },
  { n: 'Rolling barrage', t: 'Walk behind the shells.', give: 1.3, take: .92, wall: 1.45, beats: [2, 5, 10], g: .25, doc: 1 },
  { n: 'Set piece', t: 'Every minute of it was rehearsed.', give: 1.24, take: .84, beats: [0, 4, 8], doc: 2 },
  { n: 'Human wave', t: 'More of us than they have bullets.', give: 1.3, take: 1.2, org: .5, beats: [0, 3, 8], doc: 3 },
  { n: 'Infiltration', t: 'They are already inside.', give: 1.25, take: .85, beats: [2, 5, 3, 10], doc: 4 },
  { n: 'Undermining', t: 'Dig under, light fuse, stand back.', give: 1, take: .88, wall: 2.1, beats: [2, 10], doc: 5 },
  { n: 'Volley by ranks', t: 'Never a second without fire.', give: 1.14, take: .74, beats: [1, 11, 14, 6], doc: 6 },
  { n: 'Hammer and anvil', t: 'Foot holds, guns pin, riders finish.', give: 1.34, take: .92, beats: [0, 2, 9], mix: 1, doc: 7 },
];
DOCTRINE.push(
  { n: 'Shadow war', t: 'The best battle is the one they hear about later.', l: [['Night drills', { gdmg: .06 }], ['False orders', { spy: .3 }], ['Safe houses', { sup: .25, guard: .2 }], ['Turned officers', { gdmg: .1 }], ['War without a front', { gdmg: .12, speed: .15 }]] },
  { n: 'Siegecraft', t: 'Everything is a wall, and every wall comes down.', l: [['Sapper schools', { siege: .15 }], ['Standard calibres', { fac: .08 }], ['Star forts', { gdef: .15 }], ['Heavy trains', { siege: .2, gdmg: .06 }], ['No stone on stone', { siege: .3, gdmg: .1 }]] },
  { n: 'Iron discipline', t: 'Step. Step. Step.', l: [['Drill square', { org: .15 }], ['Sergeants', { xp: .2 }], ['Fire by ranks', { gdmg: .08, gdef: .08 }], ['No step back', { org: .2 }], ['The machine of men', { gdef: .15, gdmg: .12 }]] },
  { n: 'Combined arms', t: 'Nobody goes alone.', l: [['Shared maps', { gdmg: .06 }], ['Liaison officers', { air: .2, org: .08 }], ['Mixed brigades', { gdmg: .1 }], ['One staff', { sup: .2, speed: .08 }], ['The orchestra', { gdmg: .14, air: .3, org: .1 }]] },
);
const cannot = (W, a, k, t) => {
  const T = TACTICS[k], c = W.civs[a.o];
  return c.age < (T.age || 0) ? `Opens in the ${AGES[T.age].n}` : T.doc !== undefined && !(c.doc === T.doc && c.dl >= 2) ? `Two lessons of ${DOCTRINE[T.doc].n.toLowerCase()}` : T.r && share(a.u, 1) < T.r ? `Needs ${Math.round(T.r * 100)}% mounted` : T.g && share(a.u, 2) < T.g ? `Needs ${Math.round(T.g * 100)}% guns`
    : T.sides && !(a.sd > 1) && share(a.u, 1) < .3 ? 'Attack from two sides, or bring riders' : T.home && t.o !== a.o ? 'Only on your own land' : T.rough && t.t !== 2 && t.t !== 6 && !(t.e === 'shade' || t.e === 'storm') ? 'Needs hills, woods, dark or storm' : T.mix && kinds(a.u).some(n => n < .5) ? 'Needs foot, riders and guns' : null;
};
// An army keeps the tactic it was ordered to use while it can. Otherwise its officers choose, and good ones choose well.
function tactics(W, a, foes, t, dt) {
  if (a.ta !== undefined && a.lk > W.t) return; a.tw = (a.tw || 0) - dt;
  if (a.s >= 0 && !cannot(W, a, a.s, t)) { a.ta = a.s; a.tw = 0; }
  else if (a.ta === undefined || a.tw <= 0) {
    a.tw = 6; const c = W.civs[a.o], m = leader(c, 'p', a.p), P = c.plan[a.p], home = t.o === a.o, foe = foes[0], l = TACTICS.map((_, k) => k).filter(k => k !== 9 && (k !== 10 || a.or < .3) && !cannot(W, a, k, t));
    const wit = .12 + (m ? m.lv * .07 : 0) + .2 * backing(a, 5) + champ(a, 'wit') + (geared(c, a.u, 'wit') - 1), worth = k => { const T = TACTICS[k]; return T.give / T.take + (foes.length ? 0 : ((T.wall || 1) - 1) * 2) + (home ? .5 / T.take : T.give * .3) + (P && P.m === 'depth' && k === 5 ? 1 : 0) + (P && P.m === 'bleed' && (k === 3 || k === 12) ? 1 : 0) + Math.random() * .7; };
    const sharp = foe && foe.ta !== undefined && Math.random() < wit ? l.filter(k => TACTICS[k].beats.includes(foe.ta)) : [];
    a.ta = (sharp.length ? sharp : l).sort((x, y) => worth(y) - worth(x))[0];
  }
  if (a.tb === undefined) { a.tb = W.t; a.b0 = (a.b0 || 0) + 1; greet(W, a, foes[0]); }
}
// 1 when this army is out-thought, −1 when it is doing the out-thinking.
const outwit = (a, foes) => (foes.some(b => b.ta !== undefined && TACTICS[b.ta].beats.includes(a.ta)) ? 1 : 0) - (foes.some(b => a.ta !== undefined && TACTICS[a.ta].beats.includes(b.ta)) ? 1 : 0);

// ---- What an army remembers ----
const HONOURS = [['Never moved', { take: .06 }, 'held their own land'], ['First over the wall', { wall: .15 }, 'took a walled place'], ['The closing door', { give: .05 }, 'struck from two sides'], ['Against the odds', { org: .15 }, 'won when outnumbered'], ['Children of the hill', { take: .05 }, 'won on broken ground'], ['Salt in their boots', { give: .05 }, 'won off the boats']];
const honour = (a, k) => (a.h || []).reduce((x, h) => x + (HONOURS[h][1][k] || 0), 0);
const RANKS = ['Green', 'Tried', 'Hardened', 'Veteran', 'Legendary'], rankOf = a => RANKS[Math.min(4, Math.floor(a.xp * 4 + (a.h ? a.h.length * .4 : 0)))];
const ordinal = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
function enlist(c, a, name) { c.dn = (c.dn || 0) + 1; a.n = `${ordinal(c.dn)} ${name}`.slice(0, 26); a.full = [...a.u]; return a; }
function won(W, a, foes, t) {
  if (foes.length) mile(W, W.civs[a.o], 'battle', `${a.n || 'Your army'} wins ${placeName(W, a.p, a.at)}`, { p: a.p, i: a.at });
  a.w = (a.w || 0) + 1; if (![2, 5, 9].includes(a.w)) return; const has_ = a.h || [], c = W.civs[a.o];
  const h = [a.sea ? 5 : -1, a.sd > 1 ? 2 : -1, t.t === 2 || t.t === 6 ? 4 : -1, foes.length && armyPower(W, a) < sum(foes.map(b => armyPower(W, b))) ? 3 : -1, t.o === a.o ? 0 : 1].find(x => x >= 0 && !has_.includes(x)); if (h === undefined) return;
  a.h = [...has_, h]; msg(W, c, `${a.n || 'An army'} ${HONOURS[h][2]} and is named “${HONOURS[h][0]}”.`, 'good', { p: a.p, i: a.at });
}

// ---- Staff orders: acts of will in the middle of a battle, paid with command points ----
const ORDERS = [
  { k: 'rally', n: 'Rally', cp: 2, t: 'Organisation up by a third' }, { k: 'fire', n: 'Everything at once', cp: 3, t: 'Every gun fires: 9% enemy losses, more with guns' }, { k: 'reserve', n: 'Commit reserves', cp: 3, t: 'Up to a fifth of the army back, from manpower' },
  { k: 'feint', n: 'False orders', cp: 2, t: 'Enemies here fall back to line battle for 12 seconds' }, { k: 'dash', n: 'Forced march', cp: 1, t: 'Double speed for 30 seconds' }, { k: 'dig', n: 'Dig in now', cp: 2, t: 'Fully dug in at once', home: 1 },
  { k: 'smoke', n: 'Slip away', cp: 2, t: 'Leave the battle in good order' }, { k: 'duel', n: 'Challenge their commander', cp: 4, t: 'One fight, two reputations' }, { k: 'air', n: 'Air strike', cp: 3, t: 'Bases on this world hit the enemy here', age: 6 },
];
const enemiesAt = (W, a) => W.armies.filter(b => b.p === a.p && b.at === a.at && hostile(W, a.o, b.o));
function noOrder(W, a, O) {
  const c = W.civs[a.o], f = ['fire', 'feint', 'smoke', 'duel', 'air'].includes(O.k); if (c.age < (O.age || 0)) return `Opens in the ${AGES[O.age].n}`; if ((c.cp || 0) < O.cp) return `Needs ${O.cp} command points`; if (f && !a.f) return 'Only in battle'; if (O.home && W.sys[a.p].tiles[a.at].o !== a.o) return 'Only on your own land';
  if (['fire', 'feint', 'duel', 'air'].includes(O.k) && !enemiesAt(W, a).length) return 'No enemy army here'; if (O.k === 'duel' && (!leader(c, 'p', a.p) || !enemiesAt(W, a).some(b => leader(W.civs[b.o], 'p', a.p)))) return 'Needs a commander on each side'; if (O.k === 'air' && !(c.s.air[a.p] > 0)) return 'Needs an air base on this world'; return null;
}
function staff(W, c, a, k) {
  const O = ORDERS.find(o => o.k === k) || fail('Bad value'), no = noOrder(W, a, O); if (no) fail(no); c.cp -= O.cp; const foes = enemiesAt(W, a);
  if (k === 'rally') a.or = Math.min(1, a.or + .34); if (k === 'dash') a.da = W.t + 30; if (k === 'dig') a.en = 1;
  if (k === 'fire') for (const b of foes) { hurt(b.u, 1, .09 + .1 * share(a.u, 2)); b.or = Math.max(0, b.or - .12); }
  if (k === 'air') for (const b of foes) hurt(b.u, 1, .14 * (1 - Math.min(.8, share(b.u, 2) * 2 * (b.u[11] ? 1 : 0))));
  if (k === 'feint') for (const b of foes) { b.ta = 0; b.lk = W.t + 12; }
  if (k === 'reserve') { const n = Math.min(c.mp, line(a.u) * .2), l = line(a.u); c.mp -= n; a.u = a.u.map((x, i) => UNITS[i].line ? x * (1 + n / l) : x); a.or = Math.min(1, a.or + .1); }
  if (k === 'smoke') { const to = sphere(W.sys[a.p].f).nb[a.at].find(j => W.sys[a.p].tiles[j].o === a.o && !W.armies.some(b => b.p === a.p && b.at === j && hostile(W, b.o, a.o))); if (to === undefined) { c.cp += O.cp; fail('There is nowhere to go'); } a.path = [to]; a.g = .4; a.ret = 1; }
  if (k === 'duel') { const b = foes.find(b => leader(W.civs[b.o], 'p', a.p)), m = leader(c, 'p', a.p), n = leader(W.civs[b.o], 'p', a.p), up = Math.random() * (m.lv + 1.5) > Math.random() * (n.lv + 1.5), [x, y, X, Y] = up ? [m, n, a, b] : [n, m, b, a]; tell(W, `${named(x)} beat ${named(y)} in single combat before both armies.`, 'info', { p: a.p, i: a.at }); X.or = Math.min(1, X.or + .3); for (const q of W.armies) if (q.p === a.p && q.at === a.at && q.o === Y.o) q.or *= .55; drillUp(W, W.civs[X.o], x, 1.2); chron(W, x, 'win', { p: a.p, i: a.at, f: Y.o, x: named(y) }); chron(W, y, 'wound', { x: scar(y), p: a.p, i: a.at, f: X.o }); grudge(y, X.o); }
}

// ---- Faces: m.face is the key of a painting (PAINTED in people.js), given once and kept for life, whoever they serve ----
const WOMEN = 'Dara Edda Gwen Inez Kira Mina Orla Petra Tove Ursa Yara'.split(' '), MEN = 'Bram Cato Faro Hiro Leif Nils Rafe Zane'.split(' '), nameSuits = (n, sex) => !sex || !(sex === 'f' ? MEN : WOMEN).includes(n.split(' ')[0]);
const staffOf = W => [...W.civs.flatMap(c => c.dead ? [] : c.cm.map(m => [m, c.i])), ...W.civs.flatMap(c => c.cell.map(x => [x.m, c.i])), ...W.grave.map(g => [g.m, g.o])];
// How much a painting is already seen by people who can meet c. A shared face is worse than one of another era.
const ageGap = (p, e) => Math.min(...p.e.map(k => Math.abs(k - e)));
function seenFaces(W, c) { const n = {}, add = (k, o) => { if (k) n[k] = (n[k] || 0) + (o === c.i ? 900 : W.civs[o].who ? 400 : W.civs[o].home === c.home || c.age > 7 ? 100 : 8); }; for (const [m, o] of staffOf(W)) add(m.face, o); for (const d of W.civs) if (!d.dead && d.faces) add(d.faces[era(d.age)], d.i); return n; }
function newFace(W, c, name) {
  if (typeof PAINTED === 'undefined') return undefined; const n = seenFaces(W, c), e = era(c.age), cost = p => (n[p.k] || 0) + [0, 5, 20, 60][ageGap(p, e)] + (p.cmd ? 0 : 3) + Math.random();
  return PAINTED.filter(p => p.p === undefined && (!name || nameSuits(name, p.sex))).map(p => [cost(p), p]).sort((a, b) => a[0] - b[0])[0]?.[1];
}
// Heads of state: c.faces = { era: key }, chosen when a people enters that era. Their own portrait first, then a ruler nobody else is using.
function crownFace(W, c) {
  const e = era(c.age); if (typeof PAINTED === 'undefined' || (c.faces ||= {})[e]) return; const n = seenFaces(W, c), taken = p => p.p !== undefined && W.civs.some(x => x.f === p.p), cost = p => (n[p.k] || 0) + [0, 30, 90, 200][ageGap(p, e)] + Math.random();
  c.faces[e] = (PAINTED.find(p => p.p === c.f && p.e.includes(e) && (p.n || 1) <= W.art) || PAINTED.filter(p => !p.cmd && !taken(p)).map(p => [cost(p), p]).sort((a, b) => a[0] - b[0])[0][1]).k;
}
// Paintings come in sets (p.n, 1 when missing). Worlds saved before faces were kept go on looking exactly as they did: the choice people.js made in that release, over its set.
const artSet = () => typeof PAINTED === 'undefined' ? 1 : Math.max(...PAINTED.map(p => p.n || 1));
function oldFaces(W) {
  if (typeof PAINTED === 'undefined') return null; const FIRST = PAINTED.filter(p => (p.n || 1) === 1), hash = s => { let h = 2166136261; for (const x of s) h = Math.imul(h ^ x.codePointAt(0), 16777619); h = Math.imul(h ^ h >>> 15, 2246822507); return (h ^ h >>> 13) >>> 0; }, gap = (p, e) => Math.min(...p.e.map(k => Math.abs(k - e)));
  const world = W.sys[0].n + W.sys.length, mine = W.civs.findIndex(c => c.who), boss = new Map(), taken = p => p.p !== undefined && W.civs.some(c => c.f === p.p);
  for (const d of [...W.civs].sort((a, b) => (b.i === mine) - (a.i === mine) || a.i - b.i)) { const e = era(d.age), used = p => [...boss.values()].filter(x => x === p).length; boss.set(d.i, FIRST.find(p => p.p === d.f && p.e.includes(e)) || FIRST.filter(p => !p.cmd && !taken(p)).sort((a, b) => used(a) - used(b) || gap(a, e) - gap(b, e) || hash(world + a.k) - hash(world + b.k))[0]); }
  return { boss, of(m, c) { const near = g => FIRST.filter(p => p.p === undefined && gap(p, era(c.age)) <= g).sort((a, b) => !!b.cmd - !!a.cmd), b = boss.get(c.i), l = [near(0), near(1)].map(l => l.filter(p => nameSuits(m.n, p.sex))).find(l => l.some(p => p !== b)) || near(0), s = m.no ?? hash(m.n + m.id), p = l[s % l.length]; return (p === b ? l[(s + 1) % l.length] : p).k; } };
}
// What a commander has lived through, oldest first: k is win, lose, wound (x: place in SCARS), taken, back, title (x), turned, freed, meet, take (x: the capital). f: the other people. x of win and lose: their commander.
const LOG = 12;
function chron(W, m, k, d = {}) { const l = m.log ||= []; l.push({ t: Math.round(W.t), k, ...d }); if (l.length > LOG) l.splice(l.findIndex(x => !['title', 'take'].includes(x.k)), 1); }

// Two opposite traits in one person: when the attack bonus of the hot one counts, and when it does not. See WAYS in data.js.
const bent = m => m && m.tr.includes(0) ? [1, 8].find(k => m.tr.includes(k)) : undefined, traitNote = m => WAYS[bent(m)] || '';
const zeal = (W, a, m) => { const k = bent(m); return k === undefined ? 0 : (k === 1 ? a.up : a.pl && (W.civs[a.o].plan[a.p]?.pr || 0) >= .1) ? .1 : -.1; };

// ---- What one people remembers of another: d.mem = [{ t, k, f, x }], at most 14. It fades over forty minutes, moves every bargain, and is brought up again ----
// n: what it is worth in a bargain while fresh. t: how they put it, x being the treaty, name or place.
const MEMO = {
  tore: { n: -22, t: x => `They have kept the pieces of the treaty you tore up: ${x}.` }, betrayed: { n: -30, t: () => 'You were bound to them when you marched on them. They bring it up every time.' }, kept: { n: 12, t: x => `The two of you have kept your word for a long time: ${x}.` },
  mercy: { n: 16, t: x => `You sent ${x} home unharmed, and they have not forgotten.` }, cruel: { n: -24, t: x => `You had ${x} put to death. There is a day of mourning for it now.` }, sacked: { n: -20, t: x => `You took ${x} from them. Their maps still show it as theirs.` },
  nuked: { n: -40, t: () => 'You burned a city of theirs in one morning.' }, helped: { n: 20, t: x => `You came when they were attacked by ${x}.` }, gift: { n: 6, t: () => 'You sent gifts when you did not have to.' }, spies: { n: -8, t: () => 'They have caught your people in their archives.' },
  yielded: { n: 0, t: () => 'You gave way to them once before.' }, defied: { n: -4, t: () => 'You said no to them once, and nothing came of it.' }, squeezed: { n: -14, t: () => 'You made them pay to be left alone.' }, spared: { n: 14, t: () => 'You beat them, and let them keep their crown.' }, beaten: { n: -10, t: () => 'You beat them, and wrote the peace yourself.' },
};
function remind(W, d, k, f, x) { if (f < 0 || f === d.i) return; const l = d.mem ||= [], old = l.find(m => m.k === k && m.f === f && m.x === x); if (old) old.t = Math.round(W.t); else l.push({ t: Math.round(W.t), k, f, ...(x && { x }) }); if (l.length > 14) l.shift(); }
const fresh = (W, m) => Math.max(0, 1 - (W.t - m.t) / 2400), feeling = (W, d, f) => sum((d.mem || []).map(m => m.f === f ? MEMO[m.k].n * fresh(W, m) : 0));
// The one thing d would bring up in talks with c, or ''. good: only friendly or only bitter ones.
function memoOf(W, d, c, good) { const l = (d.mem || []).filter(m => m.f === c.i && fresh(W, m) > .1 && (good === undefined || (good ? MEMO[m.k].n > 0 : MEMO[m.k].n <= 0))).sort((a, b) => Math.abs(MEMO[b.k].n) * fresh(W, b) - Math.abs(MEMO[a.k].n) * fresh(W, a)); return l.length ? MEMO[l[0].k].t(l[0].x) : ''; }

// ---- Milestones: W.mile = [{ k, t, c, x, n? }], each once for a player's people, and once for the world where the whole world hears of it ----
// Of one people: start (how it begins), held or burned (the first raid), age (n: which), war, battle, ground (first land taken by force), colony, wonder, contact (n: 0 neighbours, 1 another star), capital, league. Of the world: atom, nuke, crisis, saved or lost (how a crisis ended), loom (n: stage).
const HEARD = ['atom', 'nuke', 'crisis', 'saved', 'lost', 'loom'];
function mile(W, c, k, x, d = {}) { if (!HEARD.includes(k) && !c?.who) return; const o = c ? c.i : -1; if (W.mile.some(m => m.k === k && m.n === d.n && (HEARD.includes(k) || m.c === o))) return; W.mile.push({ k, t: Math.round(W.t * 4) / 4, c: o, x, ...d }); }

// ---- Rivals. Commanders remember who beat them, and come back changed ----
const SCARS = ['one eye', 'a jaw of iron', 'half a hand', 'a burned face', 'a limp', 'a voice like gravel', 'a missing ear', 'a scar from brow to chin'];
const TITLES = ['the Butcher of %', 'the Hammer of %', 'the Wolf of %', 'the Ghost of %', 'the Widowmaker', 'the Unkillable', 'the Red Hand', 'the Patient', 'Twice Buried', 'the Crow of %', 'the Oathbreaker', 'the Laughing Knife'];
const SAY = {
  meet: ['You again. Good. I kept your banner; it makes a fine blanket.', 'I asked for this posting. I asked for you.', 'Tell your people to dig. Tell them how deep.', 'I still count the ones you took. I will be done by nightfall.', 'My soldiers have a song about you. It is short.', 'We both know how this ends. We disagree on who.'],
  win: ['Run. It is what I would remember you for.', 'That was for the last time. The next one is for me.', 'Write my name down. Spell it properly.', 'I had expected more. I always do.'],
  lose: ['This is not over. Ask anyone I have buried.', 'Keep the ground. I am keeping the grudge.', 'You have taken an army from me. You have not taken me.', 'I will learn from this. You will hate what I learn.'],
  back: ['They told you I was dead. They told me too.', 'The grave was cold and the company poor.', 'Did you check? You should have checked.'],
};
const named = m => m.n + (m.ti ? ` “${m.ti}”` : ''), scar = m => { const l = SCARS.map((_, i) => i).filter(i => !(m.sc || []).includes(i)); if (l.length) m.sc = [...(m.sc || []), pick(l)]; return m.sc?.at(-1); }, grudge = (m, o, n = 1) => { m.vs = { ...m.vs, [o]: Math.max(0, (m.vs?.[o] || 0) + n) }; };
const hates = (m, o) => m && m.vs ? Math.min(3, m.vs[o] || 0) : 0;
// Somebody who has met you before speaks of that day rather than in general.
function recollect(W, m, to) {
  const e = [...(m.log || [])].reverse().find(e => e.f === to && ['win', 'lose', 'wound', 'taken', 'freed', 'turned', 'take'].includes(e.k) && W.t - e.t > 60); if (!e) return ''; const at = e.p === undefined ? 'that field' : placeName(W, e.p, e.i);
  return { win: pick([`Your dead are still lying at ${at}. I will make room beside them.`, `I named a horse after ${at}. It also runs from nothing.`, `You left your drums at ${at}. We have learned to play them.`]), lose: pick([`I have thought about ${at} every night since. You should have thought about it too.`, `At ${at} you had the better day. I have been saving mine.`, `They still ask me about ${at}. After today they will ask you.`]), wound: `You left me with ${SCARS[e.x]} at ${at}. I have come to discuss the price.`, taken: `I know your prisons. I have told my soldiers what the bread is like, and they will not be taken.`, freed: e.x ? 'My people paid good money to have me back. I mean to be worth it.' : 'You sent me home once. I have told my guns to aim high, today only.', turned: 'I know your colours. I used to wear them.', take: `Ask them at ${e.x} how this ends.` }[e.k];
}
const say = (W, m, from, to, k, at) => msg(W, W.civs[to], `${named(m)}: “${(k === 'meet' && recollect(W, m, to)) || pick(SAY[k])}”`, 'foe', { ...at, m: m.id, f: from });
function greet(W, a, b) { if (!b) return; const n = leader(W.civs[b.o], 'p', a.p); if (n && hates(n, a.o) && !(n.sp > W.t)) { n.sp = W.t + 150; if (!(n.log || []).slice(-3).some(x => x.k === 'meet' && x.f === a.o)) chron(W, n, 'meet', { p: a.p, i: a.at, f: a.o }); say(W, n, b.o, a.o, 'meet', { p: a.p, i: a.at }); } }
// One side has just lost an army, or seen it run.
function clash(W, loser, winner, p, i, dead) {
  const L = W.civs[loser], V = W.civs[winner], ml = leader(L, 'p', p), mw = leader(V, 'p', p); if (!V || !L || V.dead || L.dead) return;
  if (mw && !(mw.ct > W.t)) {
    mw.ct = W.t + 25; mw.w = (mw.w || 0) + 1; grudge(mw, loser); chron(W, mw, 'win', { p, i, f: loser, ...(ml && { x: named(ml) }) }); drillUp(W, V, mw, dead ? .8 : .3); if (Math.random() < .5) say(W, mw, winner, loser, 'win', { p, i });
    if (mw.vs[loser] >= 2 && !mw.ti) { mw.ti = pick(TITLES).replace('%', FACTIONS[L.f].cap); chron(W, mw, 'title', { p, i, f: loser, x: mw.ti }); tell(W, `${mw.n} of ${V.n} is now called ${mw.ti}.`, 'info', { p, i }); }
  }
  if (!ml || ml.dt > W.t) return; ml.dt = W.t + 25; ml.l = (ml.l || 0) + 1; grudge(ml, winner); chron(W, ml, 'lose', { p, i, f: winner, ...(mw && { x: named(mw) }) }); if (!dead) return;
  const x = Math.random();
  if (x < .3) { L.cm = L.cm.filter(m => m !== ml); ml.at = null; V.cell.push({ m: ml, f: loser, t: W.t }); chron(W, ml, 'taken', { p, i, f: winner }); tell(W, `${named(ml)} of ${L.n} has been taken alive by ${V.n}.`, 'info', { p, i }); }
  else if (x < .45) { L.cm = L.cm.filter(m => m !== ml); ml.at = null; tell(W, `${named(ml)} of ${L.n} fell with the army.`, 'info', { p, i }); if (ml.ti || ml.lv > 2) W.grave.push({ m: ml, o: loser, t: W.t + 150 + rnd(300) }); }
  else { chron(W, ml, 'wound', { x: scar(ml), p, i, f: winner }); ml.xp += 1; say(W, ml, loser, winner, 'lose', { p, i }); }
}
function rivals(W) {
  for (const g of W.grave) if (g.t <= W.t) { const c = W.civs[g.o]; g.gone = 1; if (c.dead || c.cm.length >= 7 || Math.random() < .35) continue; const m = g.m; m.ti = 'Twice Buried'; m.lv = Math.min(6, m.lv + 1); scar(m); chron(W, m, 'back'); c.cm.push(m); tell(W, `${m.n} has been seen alive in ${c.n}.`, 'bad'); for (const o in m.vs) if (m.vs[o] > 0) say(W, m, g.o, +o, 'back'); }
  if (W.grave.some(g => g.gone)) W.grave = W.grave.filter(g => !g.gone);
  for (const c of W.civs) if (c.cell.length && (c.ai || c.dead)) { const x = c.cell[0]; if (c.dead) c.cell = []; else if (W.t - x.t > 60) try { captive(W, c, x.m.id, pick(warlike(c) > 1.2 ? ['kill', 'turn', 'ransom'] : ['ransom', 'free', 'turn'])); } catch { captive(W, c, x.m.id, 'free'); } }
}
const ransom = (c, m) => Math.round((40 + 30 * m.lv) * COST(c.age));
function captive(W, c, id, what) {
  const x = c.cell.find(x => x.m.id === id) || fail('Nobody by that name is here'), m = x.m, d = W.civs[x.f], home = () => { if (!d.dead && d.cm.length < 7) { m.at = null; d.cm.push(m); } };
  if (!['free', 'ransom', 'turn', 'kill'].includes(what)) fail('Bad value');
  if (what === 'ransom') { const n = ransom(d, m); if (d.dead || d.r.cr < n) fail('They cannot pay'); if (!d.ai) { if (d.offers.some(o => o.id === id)) fail('They are thinking about it'); return void d.offers.push({ f: c.i, k: 'deal', g: [['free', id]], w: [['res', 'cr', n]], till: W.t + 90, id }); } d.r.cr -= n; c.r.cr += n; chron(W, m, 'freed', { f: c.i, x: 'ransom' }); home(); msg(W, c, `${d.n} pays ${n} wealth for ${m.n}.`, 'good'); }
  if (what === 'turn') { if (c.cm.length >= 6) fail('Your staff is full'); if (Math.random() < .35 + (d.sb < 40 ? .25 : 0) - hates(m, c.i) * .08) { m.at = null; m.vs = { [x.f]: 1 }; chron(W, m, 'turned', { f: x.f }); c.cm.push(m); tell(W, `${named(m)} now serves ${c.n}.`, 'info'); } else { grudge(m, c.i); home(); scar(m); msg(W, c, `${m.n} said yes, waited for dark, and left with two of your horses.`, 'bad'); } }
  if (what === 'free') { m.vs = { ...m.vs, [c.i]: 0 }; chron(W, m, 'freed', { f: c.i }); home(); remind(W, d, 'mercy', c.i, named(m)); W.op[x.f][c.i] += 18; tell(W, `${c.n} has sent ${named(m)} home unharmed.`, 'info'); }
  if (what === 'kill') { remind(W, d, 'cruel', c.i, named(m)); c.bad += 7; c.ws = Math.min(100, c.ws + 6); W.op[x.f][c.i] -= 20; tell(W, `${c.n} has executed ${named(m)}.`, 'bad'); if (!d.dead && d.cm.length < 7) { commander(W, d); const k = d.cm.at(-1); k.n = k.n.split(' ')[0] + ' ' + m.n.split(' ').at(-1); k.ti = 'the Heir'; k.lv = Math.max(1, m.lv - 1); grudge(k, c.i, 3); } }
  c.cell = c.cell.filter(y => y !== x);
}

// ---- Treaties ----
// w: how much a ruler wants one before liking you. fx: what both gain. one: only the second party is bound.
const TREATY = {
  trade: { n: 'Trade route', t: '+12% wealth for both', w: 6, fx: { cr: .12 } }, study: { n: 'Shared academies', t: '+10% knowledge for both', w: 2, fx: { sci: .1 }, age: 1 }, grain: { n: 'Grain accord', t: '+12% food for both', w: 6, fx: { fo: .12 } },
  arms: { n: 'Arms trade', t: '+10% production for both', w: -4, fx: { fac: .1 }, age: 2 }, rites: { n: 'Shared rites', t: '+12% influence and aether for both', w: 0, fx: { inf: .12, ae: .12 } }, maps: { n: 'Shared maps', t: 'You see what they have seen', w: 4 },
  pass: { n: 'Right of passage', t: 'Armies may cross each other’s land', w: -8 }, nap: { n: 'Non-aggression', t: 'No war between you until it is torn up', w: 4 }, guard: { n: 'Defensive pact', t: 'Whoever attacks one is at war with both', w: -22, age: 1 },
  wed: { n: 'Dynastic marriage', t: '+5 stability for both. If one house falls, the other has a claim', w: -10, fx: { stab: 5 }, age: 1 }, ban: { n: 'No first use', t: 'Neither may launch a warhead at the other', w: 12, age: 6 },
  tribute: { n: 'Tribute', t: 'The second party pays 8% of its income', w: 0, one: 1 }, embargo: { n: 'Embargo', t: 'The second party loses 8% wealth. Nobody asked them', w: 0, one: 1, fx2: { cr: -.08 }, force: 1 },
};
const treaty = (W, a, b, k) => W.tr.find(x => (k === undefined || x.k === k) && ((x.a === a && x.b === b) || (x.a === b && x.b === a))), mayPass = (W, a, b) => W.st[a][b] !== PEACE || !!treaty(W, a, b, 'pass');
const sign = (W, a, b, k) => { W.tr.push({ id: W.id++, k, a, b, t: Math.round(W.t) }); recalc(W, W.civs[a]); recalc(W, W.civs[b]); if (!TREATY[k].force) { W.op[a][b] += 6; W.op[b][a] += 6; } };
function tear(W, c, x) {
  if (x.b === c.i && TREATY[x.k].force) fail('It is not yours to end'); W.tr = W.tr.filter(y => y !== x); const d = W.civs[x.a === c.i ? x.b : x.a]; recalc(W, c); recalc(W, d); if (TREATY[x.k].force) return;
  const bad = { nap: 12, guard: 10, wed: 12, ban: 14, tribute: 6 }[x.k] || 3; c.bad += bad; if (bad > 5) remind(W, d, 'tore', c.i, TREATY[x.k].n.toLowerCase()); W.op[d.i][c.i] -= 10 + bad; msg(W, d, `${c.n} has torn up your treaty: ${TREATY[x.k].n.toLowerCase()}.`, 'bad'); if (x.k === 'nap') W.truce[c.i][d.i] = W.truce[d.i][c.i] = Math.max(W.truce[c.i][d.i], W.t + 45);
}

// ---- The bargaining table. An item is [kind, ...]. Every deal is two lists: what I give and what I want ----
const legal = (W, c, d, it, live) => {
  if (!Array.isArray(it) || it.length > 3) return 'Bad value'; const [k, x, y] = it;
  if (k === 'res') return !Object.hasOwn(RES, x) || !Number.isFinite(y) || y < 1 || y > 1e12 ? 'Bad value' : c.r[x] < y ? `${c.n} does not have that much` : null;
  if (k === 'tech') return !Object.hasOwn(TECH, x) || !c.tech.includes(x) ? 'Bad value' : d.tech.includes(x) ? 'Already known' : TECH[x].age > d.age || shutOut(d, TECH[x].p) ? 'They could not use it' : null;
  if (k === 'treaty') { const T = Object.hasOwn(TREATY, x) && !TREATY[x].force && TREATY[x]; return !T ? 'Bad value' : Math.min(c.age, d.age) < (T.age || 0) ? `Opens in the ${AGES[T.age].n}` : treaty(W, c.i, d.i, x) ? 'Already signed' : W.st[c.i][d.i] === WAR && !live ? 'Not while at war' : null; }
  if (k === 'war') return !W.civs[x] || x === c.i || x === d.i || !met(W, c.i, x) || !met(W, d.i, x) ? 'Not possible' : W.st[c.i][x] === WAR ? 'Already at war' : W.st[c.i][x] >= PACT || c.lord !== null || W.truce[c.i][x] > W.t || treaty(W, c.i, x, 'nap') ? 'They are bound by their word' : null;
  if (k === 'st') return ![0, 2, 3].includes(x) ? 'Bad value' : (x === 0) !== (W.st[c.i][d.i] === WAR) || (x === PACT && W.st[c.i][d.i] >= PACT) || (x === ALLY && W.st[c.i][d.i] === ALLY) ? 'Not possible' : c.lord === d.i || d.lord === c.i ? 'Not between lord and vassal' : null;
  if (k === 'land') { const t = W.sys[x]?.tiles[y]; return !t || t.o !== c.i || (x === c.home && y === c.cap) ? 'Not theirs to give' : W.armies.some(a => a.p === x && a.at === y && hostile(W, a.o, c.i)) ? 'Under attack' : null; }
  if (k === 'free') return !c.cell.some(z => z.m.id === x && z.f === d.i) ? 'Nobody by that name is held' : null;
  if (k === 'bomb') return ![0, 1, 2, 3].includes(x) || !(c.nu[x] > 0) ? 'None to spare' : d.age < 5 ? 'They could not use it' : null;
  return 'Bad value';
};
// What an item is worth to c, who gets it (or gives it) in a deal with d. A fair price for a discovery is about sixty.
function worth(W, c, d, it, get) {
  const [k, x, y] = it, A = COST(c.age), op = W.op[c.i][d.i], ratio = might(d) / (might(c) + 1), F = warlike(c);
  if (k === 'res') return y / A * ({ inf: 2.5, ex: 3, ae: 1.6 }[x] || 1) * (x === 'inf' || x === 'ae' ? A : 1) * (get ? .9 : -1.15) * .8;
  if (k === 'tech') return get ? 45 + TECH[x].age * 12 : -(60 + TECH[x].age * 15) * (op < 0 ? 1.5 : 1) * (W.st[c.i][d.i] === ALLY ? .6 : 1);
  if (k === 'treaty') return x === 'tribute' ? (get ? 110 : -170 + Math.max(0, ratio - 1) * 70) : TREATY[x].w + op * .5 - 6 * F - (x === 'guard' ? (ratio < .7 ? 14 : -10) : 0) - (x === 'study' && c.tech.length > d.tech.length + 4 ? 12 : 0);
  if (k === 'war') return get ? 35 - W.op[c.i][x] * .5 : -70 - W.op[c.i][x] * .9 + (might(c) / (might(W.civs[x]) + 1) - 1) * 45 * F - (atWar(W, c) ? 40 : 0);
  if (k === 'st') return regard(W, c.i, d.i, ['peace', '', 'pact', 'ally'][x]);
  if (k === 'land') { const t = W.sys[x].tiles[y]; return (get ? 1 : -2.2) * (24 + t.l * 16 + (t.b ? 14 : 0) + (t.ly ? 12 : 0)) * (get ? 1 : t.cu !== c.i || t.rs > .3 ? .5 : 1); }
  if (k === 'free') return get ? 40 + 22 * c.cell.length + 25 : -30; if (k === 'bomb') return (get ? 130 : -260 - (op < 40 ? 200 : 0)) * (1 + x * .4); return 0;
}
// Above zero, d would sign. give: from c to d. want: from d to c. A treaty or a state of peace binds both, so it counts once.
const verdict = (W, c, d, give, want) => d.lord !== null && d.lord !== c.i ? -999 : W.op[d.i][c.i] * .12 + feeling(W, d, c.i) * .4 - c.bad * .15 - (W.st[c.i][d.i] === WAR && ![...give, ...want].some(i => i[0] === 'st' && i[1] === 0) ? 200 : 0) + sum(give.map(i => worth(W, d, c, i, true))) + sum(want.map(i => worth(W, d, c, i, false)));
const barred = (W, c, d, give, want) => { const live = [...give, ...want].some(i => i?.[0] === 'st'); for (const i of give) { const e = legal(W, c, d, i, live); if (e) return e; } for (const i of want) { const e = legal(W, d, c, i, live); if (e) return e; } for (const [q, l] of [[c, give], [d, want]]) { const n = {}; for (const i of l) if (i[0] === 'res') n[i[1]] = (n[i[1]] || 0) + i[2]; for (const r in n) if (q.r[r] < n[r]) return `${q.n} does not have that much`; } return null; };
function carry(W, c, d, it) {
  const [k, x, y] = it; if (k !== 'st' && legal(W, c, d, it, 1)) return;
  if (k === 'res') { c.r[x] -= y; d.r[x] += y; } if (k === 'tech') learn(W, d, x); if (k === 'treaty') x === 'tribute' ? sign(W, d.i, c.i, x) : sign(W, c.i, d.i, x); if (k === 'war') setWar(W, c.i, x); if (k === 'st' && W.st[c.i][d.i] !== x) setPeace(W, c.i, d.i, x); if (k === 'bomb') { c.nu[x]--; d.nu[x]++; c.bad += 6; }
  if (k === 'land') { const s = W.sys[x], t = s.tiles[y]; Object.assign(t, { o: d.i, j: null, cp: 0, rs: t.cu === d.i ? 0 : .4 }); W.armies.forEach(a => { if (a.p === x && a.at === y && a.o === c.i) { const j = s.tiles.findIndex(u => u.o === c.i); if (j >= 0) { a.at = j; a.path = []; } } }); boom(W, 'flip', { p: x, i: y, o: d.i }); }
  if (k === 'free') { const z = c.cell.find(z => z.m.id === x); c.cell = c.cell.filter(q => q !== z); if (d.cm.length < 7) { z.m.at = null; d.cm.push(z.m); } }
}
function strike_(W, c, d, give, want) { for (const i of [...give, ...want].filter(i => i[0] === 'st')) carry(W, c, d, i); for (const i of give) if (i[0] !== 'st') carry(W, c, d, i); for (const i of want) if (i[0] !== 'st') carry(W, d, c, i); W.op[d.i][c.i] += 3; W.op[c.i][d.i] += 3; }
const LINES = { yes: ['Done. Fetch the wax.', 'My clerks will complain. Sign it anyway.', 'Agreed, and quickly, before I think.'], no: ['You are asking me to be stupid in writing.', 'No. Come back with something real.', 'My grandmother drove a harder bargain, and she was fond of you.'] };
function bargain(W, c, d, give, want) {
  for (const l of [give, want]) if (!Array.isArray(l) || l.length > 6) fail('Bad value'); if (!give.length && !want.length) fail('The table is empty'); const no = barred(W, c, d, give, want); if (no) fail(no); if ((c.lastOffer ?? -99) > W.t - 3) fail('Give the envoys a moment'); c.lastOffer = W.t;
  if (!d.ai) { if (d.offers.filter(o => o.f === c.i).length > 2) fail('They have your letters already'); return void d.offers.push({ f: c.i, k: 'deal', g: give, w: want, till: W.t + 90 }); }
  if (verdict(W, c, d, give, want) >= 0) { strike_(W, c, d, give, want); msg(W, c, `${d.n}: “${pick(LINES.yes)}”`, 'good'); } else msg(W, c, `${d.n}: “${pick(LINES.no)}”`, 'bad');
}
// An ultimatum: this, or else. Refusing hands the sender a just cause for war.
function demand(W, c, d, it) {
  const no = legal(W, d, c, it) || (['war', 'st', 'bomb'].includes(it[0]) ? 'You cannot demand that' : W.st[c.i][d.i] !== PEACE ? 'Only at peace' : (c.ult || 0) > W.t ? `Your envoys return in ${Math.ceil(c.ult - W.t)} s` : null); if (no) fail(no); c.ult = W.t + 60; c.bad += 3; W.op[d.i][c.i] -= 12;
  if (!d.ai) return void d.offers.push({ f: c.i, k: 'demand', g: [], w: [it], till: W.t + 60 });
  const fear = (might(c) / (might(d) + 1) - 1.3) * 60 - warlike(d) * 14 + (atWar(W, d) ? 20 : 0) + worth(W, d, c, it, false) * .35;
  if (fear > 0) yieldTo(W, d, c, it); else refuse(W, d, c);
}
// Giving way buys goodwill with the sender and costs the giver standing at home. d: who gives way.
function yieldTo(W, d, c, it) { carry(W, d, c, it); remind(W, c, 'yielded', d.i); remind(W, d, 'squeezed', c.i); W.truce[c.i][d.i] = W.truce[d.i][c.i] = Math.max(W.truce[c.i][d.i], W.t + 120); W.op[c.i][d.i] += 10; W.op[d.i][c.i] -= 8; d.sb = Math.max(0, d.sb - 4); d.ws = Math.max(0, d.ws - 6); msg(W, c, `${d.n} gives way.`, 'good'); }
function snub(W, c, f, n) { W.op[f.i][c.i] -= n; msg(W, f, `${c.n} declines your offer.`, 'info'); }
function refuse(W, d, c) { remind(W, c, 'defied', d.i); c.cb[d.i] = W.t + 180; W.op[c.i][d.i] -= 15; d.ws = Math.min(100, d.ws + 8); msg(W, c, `${d.n} refuses your ultimatum. You have a just cause for war.`, 'info'); msg(W, d, `You have refused ${c.n}. They may march.`, 'bad'); }
// ---- What an answer really does. The answer is carried out on a copy and the two worlds are compared, so this can never say anything but the truth ----
const RISKS = ['none', 'low', 'high', 'war'], REL = { 0: 'at peace', 1: 'at war', 2: 'bound by a pact', 3: 'allies' };
const danger = (W, c, f) => { if (W.st[f.i][c.i] === 1) return 3; const x = covets(W, f, c); return x > 0 ? 2 : x > -.45 ? 1 : 0; };
function shadow(W, worlds) { const { sys, hist, tale, fx, mn, ...rest } = W; return { ...structuredClone(rest), hist, mn, tale: [], fx: [], sys: sys.map((s, p) => worlds.includes(p) ? structuredClone(s) : s) }; }
// offer: an entry of c.offers. → { res: { cr: −200, … }, op: change in what they think of you, risk: 'none' | 'low' | 'high' | 'war', was: the risk today, no: why it cannot be done, lines: [sentence, …] }
function consequences(W, c, offer, yes) {
  const like = o => o === offer || (o.f === offer.f && o.k === offer.k && o.till === offer.till), V = shadow(W, [...(offer.g || []), ...(offer.w || [])].filter(i => i[0] === 'land').map(i => i[1])), d = V.civs[c.i], f = W.civs[offer.f], g = V.civs[offer.f];
  let x = d.offers.findIndex(o => o.f === offer.f && o.k === offer.k && o.till === offer.till); if (x < 0) x = d.offers.push(structuredClone(offer)) - 1;
  const seen = d.msg.at(-1)?.id || 0, no = cmd(V, c.i, 'answer', [x, yes === true]), was = RISKS[danger(W, c, f)], res = {}, lines = []; if (no) return { res, op: 0, risk: was, was, no, lines: [no + '.'] };
  for (const k in c.r) { const n = Math.round(d.r[k] - c.r[k]); if (n) { res[k] = n; lines.push(`${n > 0 ? 'You gain' : 'You pay'} ${Math.abs(n)} ${(RES[k] || k).toLowerCase()}.`); } }
  for (const t of d.tech) if (!c.tech.includes(t)) lines.push(`You learn ${TECH[t].n}.`); for (const t of g.tech) if (!f.tech.includes(t)) lines.push(`They learn ${TECH[t].n}.`);
  for (const x of V.tr) if (!W.tr.some(y => y.id === x.id) && (x.a === c.i || x.b === c.i)) lines.push(x.k === 'tribute' ? (x.b === c.i ? 'You pay them 8% of your income from now on.' : 'They pay you 8% of their income from now on.') : `${TREATY[x.k].n}: ${TREATY[x.k].t[0].toLowerCase() + TREATY[x.k].t.slice(1)}.`);
  for (const [k, p, i] of [...(offer.g || []), ...(offer.w || [])]) if (k === 'land') { const a = W.sys[p].tiles[i].o, b = V.sys[p].tiles[i].o; if (a !== b) lines.push(b === c.i ? `You gain a territory on ${W.sys[p].n}.` : `You lose a territory on ${W.sys[p].n}.`); }
  if (d.cm.length !== c.cm.length) lines.push('Your commander comes home.'); if (d.cell.length !== c.cell.length) lines.push('A prisoner goes home.');
  for (const e of V.civs) if (e.i !== c.i && V.st[c.i][e.i] !== W.st[c.i][e.i]) lines.push(`You and ${e.n} are ${REL[V.st[c.i][e.i]]}.`); if (V.truce[c.i][f.i] > W.truce[c.i][f.i] && V.truce[c.i][f.i] > W.t) lines.push(`A truce holds for ${Math.round(V.truce[c.i][f.i] - W.t)} seconds.`);
  const op = Math.round(V.op[f.i][c.i] - W.op[f.i][c.i]), sb = Math.round(d.sb - c.sb), ws = Math.round(d.ws - c.ws), risk = RISKS[danger(V, d, g)]; if (op) lines.push(`Relations ${op > 0 ? '+' : '−'}${Math.abs(op)}.`); if (sb) lines.push(`Stability ${sb > 0 ? '+' : '−'}${Math.abs(sb)}.`); if (ws) lines.push(`War support ${ws > 0 ? '+' : '−'}${Math.abs(ws)}.`);
  if (g.cb[c.i] > W.t && !(f.cb[c.i] > W.t)) lines.push('They gain a just cause for war against you.'); if (risk !== was || risk === 'high') lines.push({ none: 'They have no wish to attack you.', low: 'War is unlikely, for now.', high: 'They are strong enough, and willing, to attack.', war: 'You are at war.' }[risk]);
  return { res, op, risk, was, no: null, lines: lines.length ? lines : ['Nothing changes.'] };
}
// Why they are asking, from the state of the world, and what lies between the two of you.
function because(W, offer) { const now = reason(W, offer), f = W.civs[offer.f], c = f && now && W.civs.find(d => d.offers.includes(offer)), old = c ? memoOf(W, f, c) : ''; return old ? `${now} ${old}` : now; }
function reason(W, offer) {
  const f = W.civs[offer.f], c = W.civs.find(d => d.offers.some(o => o === offer || (o.f === offer.f && o.k === offer.k && o.till === offer.till))); if (!f || !c) return '';
  const x = might(f) / (might(c) + 1), times = x >= 1.95 ? `${Math.round(x)} times` : x > 1.25 ? 'half again' : null, foes = W.civs.filter(d => !d.dead && d.i !== c.i && W.st[f.i][d.i] === 1), both = foes.find(d => W.st[c.i][d.i] === 1), op = W.op[f.i][c.i], first = (offer.g || [])[0], want = (offer.w || [])[0], poor = f.r.cr < c.r.cr;
  if (offer.k === 'demand') return times ? `They count ${times} your strength and expect you to know it.` : poor ? 'Their treasury is emptier than yours, and they would rather take than trade.' : 'They want to see whether you will bend.';
  if (offer.k === 'peace') return foes.length ? `They are also at war with ${foes[0].n} and cannot fight on two fronts.` : f.ww > 15 ? 'Their people are weary of this war.' : f.s.tiles < f.base ? 'They have lost ground and want to keep the rest.' : 'They see nothing more to win here.';
  if (offer.k === 'pact' || offer.k === 'ally') return both ? `You share an enemy: ${both.n}.` : foes.length ? `They are at war with ${foes[0].n} and want a quiet border.` : op > 40 ? 'They count you among their friends.' : x < .8 ? 'You are the stronger, and they would rather stand beside you.' : 'They want no trouble on your side of the border.';
  if ([first, want].some(i => i?.[0] === 'free')) return 'A prisoner is worth more at home than in a cell.';
  if (first?.[0] === 'treaty' && f.main >= 0 && f.main === c.main && ['study', 'rites'].includes(first[1])) return `You both walk the path of the ${PATHS[f.main].n}, and they would rather walk it together.`;
  if (first?.[0] === 'treaty' && feeling(W, f, c.i) > 10) return 'They trust you, for good reason.';
  if (first?.[0] === 'tech') return `They lack ${want?.[0] === 'tech' ? TECH[want[1]].n : 'what you have'} and know that you do not.`;
  if (first?.[0] === 'treaty') { const k = first[1]; return k === 'grain' && f.rate.fo < 0 ? 'Their people eat more than they grow.' : k === 'trade' && poor ? 'Their treasury is thin, and yours is not.' : k === 'study' && f.tech.length < c.tech.length ? 'You know more than they do.' : ['nap', 'guard', 'pass'].includes(k) && foes.length ? `They are at war with ${foes[0].n} and want your border quiet.` : op > 25 ? 'They like dealing with you.' : 'Both sides would gain, and they have done the sums.'; }
  return op > 25 ? 'They like dealing with you.' : 'They think this is a fair price.';
}
const infamy = b => b > 90 ? 'Monster' : b > 60 ? 'Hated' : b > 35 ? 'Feared' : b > 15 ? 'Distrusted' : b > 5 ? 'Watched' : 'Clean';

// ---- The bomb ----
const BOMBS = [
  { n: 'Atom bomb', t: 'One city and everything beside it', r: 1, age: 6, s: 40, c: { ma: 90, en: 80, cr: 60 }, cut: 2, ra: 160, wint: .03, bad: 26 },
  { n: 'Neutron bomb', t: 'Kills armies and garrisons. The buildings do not notice', r: 1, age: 7, s: 45, c: { ma: 80, en: 110, cr: 80 }, cut: 0, ra: 50, wint: .01, bad: 24 },
  { n: 'Hydrogen bomb', t: 'A region', r: 2, age: 8, s: 70, c: { ma: 160, en: 180, cr: 140, ex: 10 }, cut: 3, ra: 260, wint: .1, bad: 40 },
  { n: 'Sunlance', t: 'Turns a country to glass', r: 4, age: 10, s: 140, c: { ma: 320, en: 420, cr: 300, ex: 60 }, cut: 3, ra: 400, wint: .25, bad: 60, glass: 1 },
];
const ATOM = c => scale({ ma: 120, en: 90, cr: 120 }, COST(c.age)), bombCost = (c, k) => scale(BOMBS[k].c, COST(c.age) * .8), FLIGHT = 12;
const noLaunch = (W, c, k, p, i) => { const s = W.sys[p], t = s && s.tiles[i]; return !BOMBS[k] || !t ? 'Bad value' : !(c.nu[k] > 0) ? 'No warhead ready' : !s.tiles.some(u => u.o === c.i && u.b === 'silo') ? 'Needs a silo on this world' : t.o < 0 || !hostile(W, c.i, t.o) ? 'You are not at war' : null; };
function launch(W, c, k, p, i) {
  const no = noLaunch(W, c, k, p, i); if (no) fail(no); const d = W.sys[p].tiles[i].o; c.nu[k]--; W.strikes.push({ p, i, from: W.sys[p].tiles.findIndex(t => t.o === c.i && t.b === 'silo'), o: c.i, d, eta: FLIGHT, k, id: W.id++ });
  tell(W, `Launch detected. ${c.n} has fired ${k === 0 ? 'an' : 'a'} ${BOMBS[k].n.toLowerCase()} at ${W.civs[d].n}.`, 'nuke', { p, i });
  // Whoever is about to be hit, and their allies, may answer while it is still in the air.
  for (const v of W.civs) if (!v.dead && v.ai && v.i !== c.i && (v.i === d || W.st[v.i][d] === ALLY || treaty(W, v.i, d, 'guard')) && v.nu.some(n => n > 0) && Math.random() < .8) { if (W.st[v.i][c.i] !== WAR) setWar(W, v.i, c.i); aimed(W, v, c.i); }
}
// The best a ruler can do with what is in the silo: the enemy's richest place.
function aimed(W, c, foe) {
  const k = [3, 2, 0, 1].find(k => c.nu[k] > 0); if (k === undefined) return false; let best = null;
  W.sys.forEach((s, p) => { if (!s.tiles.some(t => t.o === c.i && t.b === 'silo')) return; s.tiles.forEach((t, i) => { if (t.o !== foe) return; const v = t.l * 3 + (t.b ? 2 : 0) + (p === W.civs[foe].home && i === W.civs[foe].cap ? 6 : 0) + Math.random() - (sphere(s.f).nb[i].some(j => s.tiles[j].o === c.i) ? 8 : 0); if (!best || v > best[0]) best = [v, p, i]; }); });
  if (!best) return false; try { launch(W, c, k, best[1], best[2]); return true; } catch { return false; }
}
function blast(W, s) {
  const B = BOMBS[s.k], y = W.sys[s.p], c = W.civs[s.o], hit = around(y.f, s.i, B.r), t = y.tiles[s.i], d = W.civs[t.o >= 0 ? t.o : s.d];
  const guard = around(y.f, s.i, 3).filter(j => y.tiles[j].b === 'aegis' && y.tiles[j].o >= 0 && hostile(W, y.tiles[j].o, s.o)).length;
  if (guard && Math.random() < 1 - .5 ** guard) { boom(W, 'catch', { p: s.p, i: s.i }); return tell(W, `The shield over ${d.n} held. The warhead burned up in the high air.`, 'good', { p: s.p, i: s.i }); }
  boom(W, 'nuke', { p: s.p, i: s.i, r: B.r + 1 }); mile(W, c, 'nuke', `${B.n} over ${d.n}`, { p: s.p, i: s.i }); let lost = 0;
  for (const j of hit) { const u = y.tiles[j], mid = j === s.i; u.g *= .05; u.ra = B.ra * (mid ? 1 : .7); if (!B.cut) continue; if (u.o >= 0) lost += Math.min(u.l - 1, B.cut) + 1; u.l = Math.max(1, u.l - B.cut); if (mid || Math.random() < .8) u.b = null; u.j = null; if (B.glass && u.t) { u.t = mid ? 4 : 7; delete u.e; } else if (Math.random() < .6) touch(W, s.p, j, 'fire', s.o); }
  for (const a of W.armies) if (a.p === s.p && hit.includes(a.at)) { hurt(a.u, 1, (a.at === s.i ? .92 : .6) * (geared(W.civs[a.o], a.u, 'seal') > 1.5 ? .7 : 1)); a.or *= .3; }
  W.wint = Math.min(.8, W.wint + B.wint); d.pop = Math.max(3, d.pop * (1 - Math.min(.45, lost * .025))); d.sb = Math.max(0, d.sb - 14); d.ws = Math.min(100, d.ws + 14); c.bad += B.bad; d.hit = (d.hit || 0) + 1; c.shot = (c.shot || 0) + 1; for (const v of W.civs) if (v.i !== c.i) W.op[v.i][c.i] -= v.i === d.i ? 70 : 22; deed(W, c, 'strike', 2);
  remind(W, d, 'nuked', c.i); if (treaty(W, c.i, d.i, 'ban')) { c.bad += 30; W.tr = W.tr.filter(x => x !== treaty(W, c.i, d.i, 'ban')); } tell(W, `${B.n} over ${d.n}. The sky has not gone dark again yet.`, 'bad', { p: s.p, i: s.i }); census(W);
}
// Programme, warheads, dirt and cold. Once a second.
function fallout(W, c) {
  if (c.atom > 0 && c.atom < 100 && c.stall <= 0) { c.atom += .55 + Math.min(1.1, c.s.b.school * .06 + c.s.b.shop * .04); if (c.atom >= 100) { c.atom = 100; tell(W, `A second sun rose over the desert. ${c.n} has the bomb.`, 'bad'); mile(W, c, 'atom', `${c.n} has the bomb`); for (const d of W.civs) if (d !== c && W.st[d.i][c.i] !== ALLY) W.op[d.i][c.i] -= 10; } }
  if (c.nb) { if (!c.nb.paid && pay(c, bombCost(c, c.nb.k))) c.nb.paid = 1; if (c.nb.paid && c.s.b.silo && c.stall <= 0 && (c.nb.p += 1 + mod(c, 'fac') * .5) >= BOMBS[c.nb.k].s) { c.nu[c.nb.k]++; msg(W, c, `${BOMBS[c.nb.k].n} ready.`, 'good'); c.nb = null; } }
}
Object.assign(BUILD, { aegis: { n: ['', '', 'Interceptor field', 'Sky wall'], t: 'Shoots down half of all warheads aimed within three territories', c: { ma: 50, en: 40, cr: 40 }, s: 20, age: 7 } });

// ---- Leagues: too much infamy, and the neighbours start writing to each other ----
// Somebody who holds far more of a shared world than anyone else on it frightens the others, however quiet the armies are. Vassals count with their lord.
function vast(W, G) { const n = c => c.s.tiles + sum(W.civs.filter(d => !d.dead && d.lord === c.i && d.home === c.home).map(d => d.s.tiles)), l = W.civs.filter(c => !c.dead && c.lord === null && c.home === W.civs[0].home).map(c => [n(c), c]).sort((a, b) => b[0] - a[0]); return l.length > 2 && l[0][0] > 60 && l[0][0] > l[1][0] * (2 - G * .4) ? l[0][1] : null; }
function league(W) {
  const L = W.lg; if (L) { const v = W.civs[L.v]; if (v.dead || L.done && !L.m.some(i => W.st[i][L.v] === WAR)) { W.lg = null; return; } if (!L.done && W.t >= L.t) { L.done = 1; tell(W, `The League marches against ${v.n}.`, 'bad'); for (const i of L.m) if (!W.civs[i].dead && W.st[i][L.v] !== WAR) { for (const x of W.tr.filter(x => x === treaty(W, i, L.v, x.k))) W.tr = W.tr.filter(y => y !== x); W.truce[i][L.v] = W.truce[L.v][i] = 0; W.civs[i].cb[L.v] = W.t + 9; setWar(W, i, L.v); } } return; }
  const G = DIFFS[W.diff].gang, big = W.top != null && W.t > 900 && G >= .35 ? W.civs[W.top] : null, l = W.civs.filter(c => !c.dead && c !== big && c.lord === null).map(might).sort((a, b) => b - a), tall = big && !big.dead && big.lord === null && might(big) > (l[0] || 0) * (2.4 - G * .6) ? big : W.t > 900 && G >= .35 ? vast(W, G) : null;
  const v = W.civs.filter(c => !c.dead && c.bad > 60 - G * 15 && c.lord === null).sort((a, b) => b.bad - a.bad)[0] || (G >= .35 && W.civs.find(c => !c.dead && c.lord === null && c.wo && c.wo.k === 10 && c.wo.st > 0)) || tall; if (!v || Math.random() > .04 || (W.lgAt || 0) > W.t) return;
  const m = W.civs.filter(d => d.ai && d.lord === null && met(W, d.i, v.i) && W.op[d.i][v.i] < (v.wo?.k === 10 ? 60 : v === tall ? 25 : 0) && (v.adj?.[d.i] || d.age > 7 || Math.random() < .3) && W.st[d.i][v.i] < PACT && W.st[d.i][v.i] !== WAR); if (m.length < 2) return;
  mile(W, v, 'league', `${m.length} peoples unite against you`); W.lgAt = W.t + 600; W.lg = { v: v.i, m: m.map(d => d.i), t: W.t + 75 }; for (const a of m) for (const b of m) if (a !== b && W.st[a.i][b.i] === PEACE) W.st[a.i][b.i] = PACT; tell(W, `A League forms against ${v.n}: ${m.map(d => d.n).join(', ')}. War in a little over a minute.`, 'bad');
}

// ---- Every second, for the world and for each people ----
function tides(W) {
  W.wint = Math.max(0, W.wint - .00035); if (W.n % 8 === 0) { league(W); rivals(W); }
  if (W.n % 80 === 0) for (const x of W.tr) if (x.k === 'maps') for (const [a, b] of [[x.a, x.b], [x.b, x.a]]) { const A = W.civs[a], B = W.civs[b]; if (!A.who) continue; for (const p in B.ex) { const o = A.ex[p] || '', n = B.ex[p]; let s = ''; for (let i = 0; i < Math.max(o.length, n.length); i++) s += String.fromCharCode(48 + (((o.charCodeAt(i) || 48) - 48) | ((n.charCodeAt(i) || 48) - 48))); A.ex[p] = s; } for (const p of B.seen) if (!A.seen.includes(p)) A.seen.push(p); }
  for (const x of W.tr) if (x.k === 'tribute') { const a = W.civs[x.a], b = W.civs[x.b]; for (const r of ['fo', 'ma', 'cr', 'en', 'ex']) if (b.rate[r] > 0 && b.r[r] > b.rate[r]) { const n = b.rate[r] * .08; b.r[r] -= n; a.r[r] += n; } }
  if (W.n % 80 === 0) for (const x of W.tr) if (!x.kept && W.t - x.t > 600 && !TREATY[x.k].one) { x.kept = 1; const a = W.civs[x.a], b = W.civs[x.b]; remind(W, a, 'kept', b.i, TREATY[x.k].n.toLowerCase()); remind(W, b, 'kept', a.i, TREATY[x.k].n.toLowerCase()); }
  if (W.tr.some(x => W.civs[x.a].dead || W.civs[x.b].dead)) W.tr = W.tr.filter(x => !W.civs[x.a].dead && !W.civs[x.b].dead);
}
function campaign(W, c) { c.cp = Math.min(10, (c.cp || 0) + .035 + .015 * Math.max(0, ...c.cm.map(m => m.lv)) + .02 * (c.s.b.barracks ? 1 : 0)); c.bad = Math.max(0, Math.min(100, c.bad) - (.03 + (atWar(W, c) ? 0 : .05))); fallout(W, c); }
// Off the line, close to home: replacements come up, wounds close, and spades come out.
function quarters(W, a, c, t) {
  if (a.f) return; if (a.ta !== undefined) { delete a.ta; delete a.ez; delete a.up; delete a.tw; delete a.tb; delete a.sd; delete a.lk; } delete a.by;
  const own = t.o === a.o || (t.o >= 0 && W.st[a.o][t.o] >= PACT); if (!a.path.length && own) a.en = Math.min(1, (a.en || 0) + .008 * (1 + 1.5 * backing(a, DIGGERS)) * (c.plan[a.p]?.m === 'depth' ? 1.6 : 1));
  const heal = champ(a, 'heal'); if (!a.full) a.full = [...a.u]; if (a.path.length || t.o !== a.o || a.su < .75) { if (heal) a.u = a.u.map((n, k) => Math.min(Math.max(n, a.full[k]), n + a.full[k] * heal * .5)); return; }
  const A = COST(c.age) * .8; let men = 0; for (let k = 0; k < a.u.length; k++) { const gap = a.full[k] - a.u[k]; if (gap <= .001) continue; const free = Math.min(gap, a.full[k] * heal), n = Math.min(gap - free, a.full[k] * .02, c.mp); a.u[k] += free; if (n <= 0) continue; let ok = 1; for (const r in UNITS[k].c) if (c.r[r] < UNITS[k].c[r] * n * A * 4) ok = 0; if (!ok) continue; for (const r in UNITS[k].c) c.r[r] -= UNITS[k].c[r] * n * A; a.u[k] += n; c.mp -= n; men += n; }
  if (men) a.xp = Math.max(0, a.xp * (1 - men / Math.max(1, line(a.u)) * .6)); a.ag = 0;
}

// ---- How the other peoples use all of this ----
function quartermaster(W, c, act) {
  if (c.age > 0 && Math.random() < .03) { const g = rnd(3), s = rnd(3), l = GEAR[s].o.map((o, i) => i).filter(i => (GEAR[s].o[i].age || 0) <= c.age); act('equip', g, s, l[Math.max(l.length - 2, 0) + rnd(Math.min(2, l.length))]); }
  const wit = c.ai ? DIFFS[W.diff].wit : .7;
  for (const a of W.armies) if (a.o === c.i && a.f && Math.random() < wit) { // officers who can read a battle answer the tactic they see
    const foes = enemiesAt(W, a), foe = foes[0], t = W.sys[a.p].tiles[a.at]; if (!foe || foe.ta === undefined) continue;
    if (a.ez < 0 && a.or < .8 && !(a.p === c.home && a.at === c.cap)) { const s = W.sys[a.p], to = sphere(s.f).nb[a.at].find(j => s.tiles[j].o === c.i && !W.armies.some(b => b.p === a.p && b.at === j && hostile(W, b.o, a.o))); if (to !== undefined && act('move', a.id, to) === null) continue; } // no point in dying here
    if (c.cp >= 2 && a.or < .45 && armyPower(W, a) < sum(foes.map(b => armyPower(W, b))) * .45 && !(a.p === c.home && a.at === c.cap) && act('staff', a.id, 'smoke') === null) continue;
    const l = TACTICS.map((_, k) => k).filter(k => TACTICS[k].beats.includes(foe.ta) && k !== 9 && !cannot(W, a, k, t)).sort((x, y) => TACTICS[y].give / TACTICS[y].take - TACTICS[x].give / TACTICS[x].take); if (l.length && a.ta !== l[0]) act('tactic', a.id, l[0]); else if (!l.length && a.s >= 0) act('tactic', a.id, null);
  }
  if (c.cp >= 4) for (const a of W.armies) if (a.o === c.i && a.f && Math.random() < .3 + wit * .4) { const b = enemiesAt(W, a)[0], k = a.or < .3 ? 'rally' : b ? pick(['fire', 'feint', 'reserve', 'air', 'duel']) : null; if (k) { act('staff', a.id, k); break; } }
  if (c.age < 6 || !c.s.b.silo) return;
  if (!c.atom && Math.random() < .008 * warlike(c)) act('atom'); const held = sum(c.nu); if (c.atom >= 100 && !c.nb && held < 2 + (c.age > 8 ? 1 : 0) && Math.random() < .02) { const l = BOMBS.map((_, k) => k).filter(k => BOMBS[k].age <= c.age); act('warhead', pick(l)); }
  if (held && Math.random() < .02) { const foe = W.civs.find(d => !d.dead && W.st[c.i][d.i] === WAR && !treaty(W, c.i, d.i, 'ban') && (broken(c) > .35 || d.shot > (c.shot || 0) || (warlike(c) > 1.35 && !d.nu.some(n => n > 0)))); if (foe) aimed(W, c, foe.i); }
}
const knows = (c, f, k) => (c.mem || []).some(m => m.f === f && m.k === k);
// Letters. One people now and then thinks of something it would like from another.
function letters(W, c) {
  if (c.lord !== null || Math.random() > .035) return; const d = pick(W.civs.filter(d => met(W, c.i, d.i) && d.lord === null && W.st[c.i][d.i] !== WAR)); if (!d || (d.who && (d.post || 0) > W.t)) return; // a ruler's desk is not a letter box
  if (W.st[c.i][d.i] === PEACE && might(c) > might(d) * 2 && warlike(c) > 1 && W.op[c.i][d.i] < 15 && Math.random() < .25 * (knows(c, d.i, 'yielded') ? 2.4 : 1) * (knows(c, d.i, 'defied') ? .4 : 1) && !(c.ult > W.t)) { const it = Math.random() < .5 ? ['treaty', 'tribute'] : ['res', 'cr', Math.floor(d.r.cr * .4)]; try { demand(W, c, d, it); } catch { } return; }
  const warm = feeling(W, c, d.i), k = warm > 10 && Math.random() < .6 ? pick(['guard', 'study', 'trade', 'wed'].filter(k => !treaty(W, c.i, d.i, k)).concat('maps')) : c.main >= 0 && c.main === d.main && Math.random() < .5 ? pick(['study', 'rites']) : pick(Object.keys(TREATY).filter(k => !TREATY[k].one)), give = [], want = [], put = Math.random() < .3 ? c.tech.filter(t => !legal(W, c, d, ['tech', t])) : [];
  if (put.length) { const mine_ = d.tech.filter(t => !legal(W, d, c, ['tech', t])); if (!mine_.length) return; give.push(['tech', pick(put)]); want.push(['tech', pick(mine_)]); } else give.push(['treaty', k]);
  if (barred(W, c, d, give, want) || worth(W, c, d, give[0], !!put.length ? false : true) + (want.length ? worth(W, c, d, want[0], true) : 0) < (want.length ? -25 : 0)) return;
  if (d.ai) { if (verdict(W, c, d, give, want) >= 0) strike_(W, c, d, give, want); } else if (!d.offers.some(o => o.f === c.i) && d.offers.length < 3) { d.offers.push({ f: c.i, k: 'deal', g: give, w: want, till: W.t + 90 }); d.post = W.t + 100 * Math.sqrt(W.pace); }
}

// ---- Taking the field in person: what stands on a contested territory, and what the fight does to it ----
const KIND_OF = [0, 1, 2, 8, 9, 10, 11]; // FIELD kinds 0-6 as unit numbers; 7 is the garrison, 8 the legends
function pitched(W, p, i, me) {
  const t = W.sys[p].tiles[i], here = W.armies.filter(a => a.p === p && a.at === i), mine_ = here.filter(a => a.o === me || (!hostile(W, a.o, me) && a.f)), foes = here.filter(a => hostile(W, a.o, me)), wall = t.o !== WILD && t.g > .5 && (t.o === me || !hostile(W, t.o, me) ? 0 : 1);
  if (!mine_.some(a => a.o === me)) return null; const O = foes[0] ? foes[0].o : wall === 1 ? t.o : null; if (O === null) return null;
  const make = (l, o, walls, foe) => {
    const s = Array(9).fill(0); let give = 0, mass = 0, v = 0; for (const a of l) { KIND_OF.forEach((k, x) => { s[x] += a.u[k]; v += a.u[k] * UNITS[k].v; }); for (let k = CHAMP0; k < UNITS.length; k++) { s[8] += a.u[k]; v += a.u[k] * 6; } give += strength(W, a, foe, t); mass += armyPower(W, a) / harm(W, a, t); }
    if (walls && t.g > .5) { const each = Math.max(3, mass && v ? mass / v * 3 : t.g / 6); s[7] = Math.min(12, Math.max(1, t.g / each)); give += t.g; mass += t.g * 1.3; v += s[7] * 3; }
    const c = o >= 0 ? W.civs[o] : null, m = c && leader(c, 'p', p), A = l[0]; return { o, c: c ? c.c : '#d8b48a', era: era(c ? c.age : Math.min(2, W.civs[me].age)), s, give: give / Math.max(.1, v), mass: mass / Math.max(.1, v), ta: A?.ta, en: walls || A ? Math.max(walls ? .4 : 0, A?.en || 0) : 0, lv: m ? m.lv : 0, who: m ? named(m) : null, nerve: (A ? .7 + .5 * A.or : .9) * (1 + (c ? mod(c, 'org') : 0) + (A ? champ(A, 'org') : 0)), sap: A ? champ(A, 'sap') : 0, speed: A ? 1 + champ(A, 'speed') : 1, l: l.map(a => a.id) };
  };
  const at = wall === 1 || (foes[0] && t.o === foes[0].o) ? 1 : 0, S = [make(mine_, me, !at && t.o !== WILD, O), make(foes, O, at === 1 && t.o !== WILD, me)];
  const n = Math.sqrt(S[0].give * S[1].give), q = Math.sqrt(S[0].mass * S[1].mass); for (const s of S) { s.dmg = Math.max(.35, Math.min(2.8, s.give / n)); s.hp = Math.max(.35, Math.min(2.8, s.mass / q)); }
  return { sides: S, ground: { t: t.t, e: t.e, def: at, seed: p * 977 + i * 31 + 7, sea: mine_.some(a => a.sea), b: t.b, l: t.l } };
}
// won: which side holds the field. left: the share of each kind still standing. fled: the player left early.
function settleField(W, p, i, me, B, fled) {
  const t = W.sys[p].tiles[i], res = [0, 0];
  B.sides.forEach((s, x) => { const left = B.over[x], tot = sum(s.s.slice(0, 7)) || 1, all = sum(s.s.slice(0, 7).map((n, k) => n * left[k])) / tot; for (const id of s.l) { const a = W.armies.find(a => a.id === id); if (!a) continue; const was = sum(a.u), foe = B.sides[1 - x].o; a.u = a.u.map((n, k) => { const f = KIND_OF.indexOf(k); return n * (f >= 0 ? left[f] : k >= CHAMP0 ? left[8] : all); }); const gone = was - sum(a.u), c = W.civs[a.o]; res[x] += gone; a.by = foe; a.xp = Math.min(1, a.xp + .06 + gone / Math.max(1, was) * .15); a.or = B.won === x && !fled ? Math.max(a.or * .7, .45) : .02; c.ww += gone * .25; c.dead_ = (c.dead_ || 0) + gone; if (foe >= 0 && c.i !== foe) W.score[foe][c.i] += gone * .5; const m = leader(c, 'p', p); if (m) drillUp(W, c, m, B.won === x ? .9 : .4); if (B.won === x) won(W, a, B.sides[1 - x].l.map(id => W.armies.find(b => b.id === id)).filter(Boolean), t); } if (s.s[7]) t.g *= left[7]; });
  if (B.won === 0 && !fled && B.ground.def === 1) t.g = Math.min(t.g, .01); W.civs[me].cp = Math.min(10, (W.civs[me].cp || 0) + (B.won === 0 && !fled ? 2 : 0)); return res;
}
// The same for any battle fought by hand, from a battleReport(). Returns { won: 1 yours, 0 lost, null neither, lost, theirs, fled }, in soldiers or ships.
function settleBattle(W, me, r) {
  const s = W.sys[r.p], c = W.civs[me];
  if (r.land) {
    const [mine_, theirs] = settleField(W, r.p, r.i, me, { sides: r.sides, over: r.over, won: r.won, ground: { def: r.def } }, r.fled);
    if (r.fled) for (const id of r.sides[0].l) { const a = W.armies.find(a => a.id === id && a.o === me), to = a && sphere(s.f).nb[a.at].find(j => s.tiles[j].o === me); if (to !== undefined) { a.path = [to]; a.g = .4; a.ret = 1; } }
    census(W); return { won: r.won === 0 && !r.fled ? 1 : 0, lost: Math.round(mine_ * 100), theirs: Math.round(theirs * 100), fled: r.fled };
  }
  const sides = [r.mine, r.foes].map((l, i) => W.fleets.filter(f => l.includes(f.id) && f.at === r.p)), count = l => sum(l.map(f => sum(f.s.map(Math.ceil)))), was = sides.map(count);
  sides.forEach((l, i) => { for (let k = 0; k < 6; k++) { const had = r.sides[i].s[k], q = had ? clamp(r.over[i][k] / had) * (r.fled && !i ? .9 : 1) : 0; for (const f of l) f.s[k] *= q; } });
  // Stations lost in the fight are gone from the ground too.
  [t => t.o === me, t => t.o >= 0 && hostile(W, t.o, me)].forEach((test, i) => { let gone = Math.round((r.sides[i].st || 0) - (r.over[i][6] || 0)); for (const t of s.tiles) if (gone > 0 && t.b === 'battery' && !t.j && test(t)) { t.b = null; gone--; } });
  const left = sides.map(l => sum(l.map(f => sum(f.s)))), lost = was.map((n, i) => n - count(sides[i]));
  if (r.fled) for (const f of sides[0]) if (sum(f.s) > .15) { const to = s.links.find(j => W.sys[j].o === me) ?? s.links[0]; if (to !== undefined) cmd(W, me, 'fleet', [f.id, to]); }
  census(W); return { won: r.fled ? 0 : left[1] < .2 ? 1 : left[0] < .2 ? 0 : null, lost: lost[0], theirs: lost[1], fled: r.fled };
}

const WARS = {
  equip(W, c, g, s, o) { whole(g, 3); whole(s, 3); whole(o, GEAR[s].o.length); if (c.gr[g][s] === o) fail('Already issued'); if (c.age < (GEAR[s].o[o].age || 0)) fail('Not available yet'); const n = sum(W.armies.filter(a => a.o === c.i).map(a => kinds(a.u)[g])); if (!pay(c, scale({ ma: 6 + n * 1.2 }, COST(c.age)))) fail('Not enough materials'); c.gr[g][s] = o; },
  tactic(W, c, id, k) { const a = mine(W.armies, c, id); if (k === null) { delete a.s; return; } whole(k, TACTICS.length); const no = cannot(W, a, k, W.sys[a.p].tiles[a.at]); if (no && a.f) fail(no); a.s = k; if (a.f && !(a.lk > W.t)) { a.ta = k; a.lk = W.t + 3; } },
  staff(W, c, id, k) { staff(W, c, mine(W.armies, c, id), k); },
  disband(W, c, id) { const a = mine(W.armies, c, id); if (a.f) fail('Not in battle'); if (W.sys[a.p].tiles[a.at].o !== c.i) fail('Only on your own land'); c.mp += line(a.u); W.armies = W.armies.filter(b => b !== a); }, // the soldiers go home, and can be called again
  title(W, c, id, n) { mine(W.armies, c, id).n = String(n).replace(/[^\p{L}\p{N} .'-]/gu, '').trim().slice(0, 26) || 'Nameless'; },
  captive(W, c, id, k) { captive(W, c, id, k); },
  deal(W, c, d, g, w) { whole(d, W.civs.length); if (!met(W, c.i, d)) fail('Not met'); if (c.lord !== null && c.lord !== d) fail('Your lord speaks for you'); bargain(W, c, W.civs[d], g, w); },
  demand(W, c, d, it) { whole(d, W.civs.length); if (!met(W, c.i, d)) fail('Not met'); if (c.lord !== null) fail('Your lord speaks for you'); demand(W, c, W.civs[d], it); },
  tear(W, c, id) { tear(W, c, W.tr.find(x => x.id === id && (x.a === c.i || x.b === c.i)) || fail('No such treaty')); },
  embargo(W, c, d) { whole(d, W.civs.length); if (!met(W, c.i, d) || W.tr.some(x => x.k === 'embargo' && x.a === c.i && x.b === d)) fail('Not possible'); if (!pay(c, { inf: ip(c, 20) })) fail('Not enough influence'); for (const k of ['trade', 'grain', 'arms']) { const x = treaty(W, c.i, d, k); if (x) W.tr = W.tr.filter(y => y !== x); } sign(W, c.i, d, 'embargo'); W.op[d][c.i] -= 18; msg(W, W.civs[d], `${c.n} has closed its ports to you.`, 'bad'); },
  denounce(W, c, d) { whole(d, W.civs.length); if (!met(W, c.i, d)) fail('Not met'); if ((c.den || 0) > W.t) fail('You have just made a speech'); if (!pay(c, { inf: ip(c, 15) })) fail('Not enough influence'); c.den = W.t + 60; const v = W.civs[d]; W.op[d][c.i] -= 20; v.bad += 4; for (const o of W.civs) if (o !== c && o !== v) W.op[o.i][d] -= W.op[o.i][c.i] > 0 ? 7 : 2; tell(W, `${c.n} has denounced ${v.n} before the world.`, 'info'); },
  atom(W, c) { if (c.age < 6) fail('Opens in the Atomic Age'); if (c.atom) fail('The programme is running'); if (!pay(c, ATOM(c))) fail('Not enough stores'); c.atom = 1; },
  warhead(W, c, k) { whole(k, BOMBS.length); if (!(c.atom >= 100)) fail('You do not have the bomb'); if (c.age < BOMBS[k].age) fail(`Opens in the ${AGES[BOMBS[k].age].n}`); if (!c.s.b.silo) fail('Needs a silo'); if (c.nb) fail('One at a time'); if (sum(c.nu) >= 12) fail('The silos are full'); c.nb = { k, p: 0, paid: 0 }; },
  launch(W, c, k, p, i) { whole(k, BOMBS.length); whole(p, W.sys.length); whole(i, W.sys[p].tiles.length || 1); launch(W, c, k, p, i); },
  scrap(W, c, k) { whole(k, BOMBS.length); if (!(c.nu[k] > 0)) fail('None left'); c.nu[k]--; c.bad = Math.max(0, c.bad - 8); for (const d of W.civs) if (d !== c) W.op[d.i][c.i] += 4; tell(W, `${c.n} has taken a warhead apart in public.`, 'good'); },
};
// What a world saved before milestones were kept has already lived through, dated 0 so that nobody celebrates it again.
function pastMiles(W) {
  if (W.mile) return; W.mile = []; const past = (c, k, n) => W.mile.push({ k, t: 0, c, x: '', ...(n !== undefined && { n }) });
  for (const c of W.civs) if (c.who) { for (let a = 1; a <= c.age; a++) past(c.i, 'age', a); if (c.warAt) past(c.i, 'war'); if (c.conq) { past(c.i, 'battle'); past(c.i, 'ground'); } if (c.won.length) past(c.i, 'wonder'); if (W.sys.some((s, p) => p !== c.home && s.tiles.some(t => t.o === c.i))) past(c.i, 'colony'); if (W.t > 300) past(c.i, 'contact', 0); if (c.age > 7) past(c.i, 'contact', 1); }
  if (W.civs.some(c => c.atom >= 100)) past(-1, 'atom'); if (W.civs.some(c => c.shot)) past(-1, 'nuke'); if (W.cris) { past(-1, 'crisis'); if (W.cris.over) past(-1, 'saved'); }
}
// Fields that worlds saved before this file existed do not have.
function enlistWorld(W) {
  W.diff = level(W.diff); W.tr ||= []; W.grave ||= []; W.wint ||= 0; W.lg ??= null; pastMiles(W);
  for (const c of W.civs) { c.gr ||= [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; c.cell ||= []; c.bad ||= 0; c.nu ||= [0, 0, 0, 0]; c.atom ||= 0; c.nb ??= null; c.cp ??= 3; c.wq ||= []; c.ox ||= 0; c.rd ??= null; for (const m of c.cm) m.no ??= c.i + (c.nc = (c.nc || 0) + 1); for (const d of c.tp) d.u = force(...d.u); for (const l of c.q) if (l.u) l.u = force(...l.u); }
  for (const a of W.armies) a.u = force(...a.u); for (const f of W.fleets) f.c = force(...f.c);
  W.art ||= 1; const old = W.civs.some(c => !c.faces) && oldFaces(W); if (old) for (const c of W.civs) c.faces ??= { [era(c.age)]: old.boss.get(c.i).k };
  if (old) for (const [m, o] of staffOf(W)) m.face ??= old.of(m, W.civs[W.civs[o].cell.find(x => x.m === m)?.f ?? o]);
  for (const [m] of staffOf(W)) if (m.pick && m.pick.some(x => m.tr.some(y => clashing(x, y)))) m.pick = lessons(m); return W;
}
if (typeof module !== 'undefined') module.exports = { MEMO, remind, feeling, memoOf, recollect, captive, danger, bent, traitNote, zeal, staffOf, artSet, crownFace, newFace, oldFaces, nameSuits, chron, mile, SCARS, pitched, settleField, settleBattle, GEAR, ARMS_N, kinds, share, geared, champ, noUnit, mostOf, ROLES, shape, answerTo, TACTICS, cannot, tactics, outwit, HONOURS, honour, rankOf, enlist, won, ORDERS, noOrder, named, hates, clash, ransom, TREATY, treaty, mayPass, legal, worth, verdict, barred, strike_, bargain, refuse, yieldTo, snub, consequences, because, infamy, BOMBS, ATOM, bombCost, FLIGHT, noLaunch, blast, tides, campaign, quarters, quartermaster, letters, WARS, enlistWorld, BRIDGES, CHAMP, CHAMP0, DIGGERS, enemiesAt };

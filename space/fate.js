// How a people becomes unlike any other: paths, powers, elements, gods, crossroads, quests, minor nations and crises.
// Uses the helpers of sim.js, which calls these functions back.
if (typeof module !== 'undefined') Object.assign(globalThis, require('./saga.js'));

const omen = (W, k) => W.om.reduce((x, o) => x * (OMENS[o][k] ?? 1), 1), perk = (c, k) => c.pk.includes(k);
const weighted = (list, w) => { let r = Math.random() * list.reduce((a, x) => a + w(x), 0); for (const x of list) if ((r -= w(x)) <= 0) return x; return list[list.length - 1]; };
// Everything within n steps of a tile.
function around(f, i, n) { const S = sphere(f), d = new Map([[i, 0]]); for (const [u, k] of d) if (k < n) for (const v of S.nb[u]) if (!d.has(v)) d.set(v, k + 1); return [...d.keys()]; }

// ---- Vision. c.ex[p] remembers what was ever seen on a world, six tiles to a character. ----
// shortcut: hidden armies are left out by the interface, not by the server; filter them in net.js if cheating ever matters.
const seenTile = (c, p, i) => !!(c.ex[p] && (c.ex[p].charCodeAt(i / 6 | 0) - 48) >> i % 6 & 1);
function sight(W, c, p) {
  const s = W.sys[p], S = sphere(s.f), n = s.tiles.length, see = new Uint8Array(n); if (!n) return see;
  if (W.fleets.some(f => f.o === c.i && f.at === p && !f.g) || (c.age >= 7 && s.tiles.some(t => t.o === c.i))) return see.fill(1);
  s.tiles.forEach((t, i) => { if (t.o === c.i || (t.o >= 0 && W.st[c.i][t.o] >= 2)) see[i] = 1; }); for (const a of W.armies) if (a.p === p && a.o === c.i) see[a.at] = 1;
  for (let r = 0; r < 2 + era(c.age); r++) { const add = []; for (let i = 0; i < n; i++) if (see[i]) for (const j of S.nb[i]) if (!see[j]) add.push(j); for (const j of add) see[j] = 1; }
  return see;
}
function remember(W, c, p, see) { const n = see.length, old = c.ex[p] || ''; let s = ''; for (let k = 0; k * 6 < n; k++) { let v = old ? old.charCodeAt(k) - 48 : 0; for (let b = 0; b < 6; b++) if (see[k * 6 + b]) v |= 1 << b; s += String.fromCharCode(48 + v); } if (s !== old) c.ex[p] = s; }
function reveal(W, c, p, i, r) { const see = new Uint8Array(W.sys[p].tiles.length); for (const j of around(W.sys[p].f, i, r)) see[j] = 1; remember(W, c, p, see); }

// ---- Paths: every age deals a people seven discoveries, leaning towards what it already is ----
const shutOut = (c, p) => c.shut.includes(p), CARDS = 7;
function deal(W, c, age) {
  const hand = c.deck[age] || [], lean = p => shutOut(c, p) ? 0 : 1 + (NATURE[c.f].path === p ? 2.5 : 0) + (c.or !== null && ORIGINS[c.or].path === p ? 2 : 0) + c.cnt[p] * .7;
  while (hand.length < CARDS) { const p = weighted(PATHS.map((_, i) => i), lean), free = [0, 1, 2, 3, 4].map(k => `${p}-${age}-${k}`).filter(t => !c.tech.includes(t) && !hand.some(h => h[0] === t)); if (free.length) hand.push([pick(free), 0]); }
  // Most hands hold one rare card that bends a rule.
  if (!c.deck[age] && Math.random() < .7) { const l = Object.keys(PERKS).filter(k => !perk(c, k) && !c.deck.some(h => h.some(x => x[1] === k))); if (l.length) hand[rnd(CARDS)][1] = pick(l); }
  c.deck[age] = hand;
}
function redeal(W, c) { c.deck.forEach((h, age) => { c.deck[age] = h.filter(([t]) => c.tech.includes(t) || !shutOut(c, TECH[t].p)); deal(W, c, age); }); if (c.res && !c.deck.some(h => h.some(x => x[0] === c.res))) c.res = null; }
const cardOf = (c, t) => { const h = c.deck[TECH[t].age]; return h && h.find(x => x[0] === t); };
const SPREAD = 6;
// What neighbours already know is easier to learn: 7% off for each people you have met that has it, six at most. Alone on a world, everything takes 30% longer.
const spread = (W, c, t) => { let n = 0; for (const d of W.civs) if (d !== c && n < SPREAD && d.tech.includes(t) && met(W, c.i, d.i)) n++; return n; };
const techCost = (W, c, t) => TECH[t].cost * 1.35 * .9 ** TECH[t].age * (TECH[t].age > 7 ? .6 : TECH[t].age > 5 ? .8 : 1) * W.pace * (cardOf(c, t)?.[1] ? 1.4 : 1) * (1 - .07 * spread(W, c, t)) * (W.civs.some(d => met(W, c.i, d.i)) ? 1 : 1.3);
function learn(W, c, t) {
  if (c.tech.includes(t)) return; const card = cardOf(c, t); c.tech.push(t); delete c.pr[t]; if (c.res === t) c.res = null;
  if (card && card[1] && !perk(c, card[1])) { c.pk.push(card[1]); msg(W, c, `Rare discovery: ${PERKS[card[1]][0]}. ${PERKS[card[1]][1]}`, 'good'); }
  if (perk(c, 'echo')) c.r.inf += 15; deed(W, c, 'discover'); recalc(W, c);
}
// What everything a people has become adds up to. Called by recalc().
function character(W, c, put) {
  for (const o of W.om) put(OMENS[o].fx, 1, OMENS[o].n, 'Omens'); if (c.or !== null) put(ORIGINS[c.or].fx, 1, ORIGINS[c.or].n);
  for (const r of c.rel) put(RELICS[r][1], 1, RELICS[r][0], 'Relics'); for (const l of c.leg) put(l[1], 1, l[0], 'Choices and tales');
  c.cnt = PATHS.map((_, p) => c.gain[p] || 0); for (const t of c.tech) c.cnt[TECH[t].p]++;
  const top = c.cnt.indexOf(Math.max(...c.cnt)); c.main = c.cnt[top] >= 3 ? top : -1;
  for (const k in CONFLUX) if (c.cnt[parseInt(k[0], 16)] >= 4 && c.cnt[parseInt(k[1], 16)] >= 4) { put(CONFLUX[k][1], 1, CONFLUX[k][0], 'Meeting paths'); if (!c.cx.includes(k)) { c.cx.push(k); msg(W, c, `Two paths meet: ${CONFLUX[k][0]}. ${fxText(CONFLUX[k][1])}.`, 'good'); } }
  for (const t of customs(c)) put(t[1], 1, t[0], 'Traditions'); if (W.cris && !W.cris.over && CRISES[W.cris.i].fx) put(CRISES[W.cris.i].fx, 1, CRISES[W.cris.i].n);
  c.fav.forEach((v, x) => { const G = GODS[W.gods[x]]; [30, 60, 90].forEach((n, i) => { if (v >= n) put(steps(G.fx[i], 1 + i * .4), 1, G.n, 'Gods'); }); });
}
// ---- Identity ----
const customs = c => c.et.flatMap((v, a) => { const l = ETHOS[a].tr[v > 0 ? 1 : 0]; return Math.abs(v) >= 70 ? l : Math.abs(v) >= 35 ? [l[0]] : []; }).concat(blends(c));
function shift(W, c, a, n) { const was = customs(c).map(t => t[0]).join(); c.et[a] = clamp(c.et[a] + n, -100, 100); const now = customs(c); if (now.map(t => t[0]).join() === was) return; const fresh = now.find(t => !was.includes(t[0])); if (fresh) msg(W, c, `A new tradition: ${fresh[0]}. ${fxText(fresh[1])}.`, 'good'); recalc(W, c); rename(W, c); }
function rename(W, c) {
  if (c.age < 2) return; const N = NATURE[c.f], a = c.et.map(Math.abs), k = a.indexOf(Math.max(...a)), n = `${a[k] >= 35 ? EPITHET[k][c.et[k] > 0 ? 1 : 0] + ' ' : ''}${N.adj} ${STATE[c.gv][c.et[0] > 0 ? 1 : 0]}`;
  if (n !== c.n && !(c.rn > W.t)) { const old = c.n; c.n = n; c.rn = W.t + 300; W.tale.push([Math.round(W.t), `${old} is now known as the ${n}.`]); }
}
const ageName = c => c.main >= 0 && c.age >= 3 ? PATHS[c.main].ages[c.age - 3] : AGES[c.age].n;
const unitName = (c, k) => k < LINE && c.main >= 0 && c.age >= 3 ? PATHS[c.main].units[k][era(c.age)] : UNITS[k].n[c.age];
const wonderName = (c, k) => k >= 8 && k <= 10 && c.main >= 0 ? PATHS[c.main].great[k - 8] : WONDERS[k].n;

// ---- Gods watch what a people does ----
function deed(W, c, what, n = 1) {
  if (c.dead) return; const g = omen(W, 'gods');
  W.gods.forEach((x, i) => { const G = GODS[x], d = (G.likes === what ? .9 : G.hates === what ? -.9 : 0) * n * g * (c.pat === i ? 1.6 : 1); if (d) favour(W, c, i, d); });
  const e = { war: [0, 6], conquer: [0, 1.2], peace: [0, -.35], trade: [1, -.6], fort: [1, 1], shop: [2, 2], bloom: [2, -.4], temple: [3, 2.5], discover: [3, -.8], raze: [0, .5], strike: [0, 5], train: [0, .3], cast: [3, .6], grow: [2, .4] }[what]; if (e) shift(W, c, e[0], e[1] * n);
}
function favour(W, c, i, d) {
  const G = GODS[W.gods[i]], was = c.fav[i], v = c.fav[i] = clamp(was + d, -100, 100), foe = W.gods.indexOf(G.foe); if (d > 0 && foe >= 0) c.fav[foe] = clamp(c.fav[foe] - d * .5, -100, 100);
  for (const n of [30, 60, 90]) if (was < n && v >= n) { msg(W, c, `${G.n} ${n === 30 ? 'has noticed you' : n === 60 ? 'walks beside you' : 'calls you their own'}. ${fxText(steps(G.fx[n / 30 - 1], n / 30 * .4 + .6))}.`, 'good'); recalc(W, c); if (n === 90) { muster(W, c, [3, 6, 3]); tell(W, `${G.n}, ${G.d}, sends champions to ${c.n}.`, 'info'); } }
    else if (was >= n && v < n) recalc(W, c);
  if (was > -40 && v <= -40) msg(W, c, `${G.n}, ${G.d}, is angry with you.`, 'bad');
}
// Those who come without being trained still have to be led and fed: beyond half as many again as the realm can keep under arms, few arrive.
function muster(W, c, u, p = c.home, at = c.cap) {
  if (c.s) { const n = u.reduce((a, b) => a + b, 0), room = Math.max(1.5 + c.age * .5, limit(c) * 1.5 - c.s.army); if (n > room) u = u.map(x => x * room / n); c.s.army += Math.min(n, room); }
  W.armies.push({ id: W.id++, o: c.i, p, at, path: [], g: 0, u: force(...u), or: .9, su: 1, xp: perk(c, 'veterans') ? .4 : .1, pl: c.plan[p] ? 1 : 0 }); }
function relic(W, c, r) { if (r === undefined) { const l = RELICS.map((_, i) => i).filter(i => !W.civs.some(d => d.rel.includes(i))); if (!l.length) return; r = pick(l); } c.rel.push(r); recalc(W, c); msg(W, c, `You hold ${RELICS[r][0]}. ${fxText(RELICS[r][1])}.`, 'good'); }

// ---- Elements: fire, rain, frost, storm, rot, bloom and shade, reacting with each other and the ground ----
function touch(W, p, i, el, by) {
  const t = W.sys[p].tiles[i], o = t.o >= 0 ? W.civs[t.o] : null; let n = !t.e || t.e === el ? el : REACT[t.e][el];
  if (n === 'fire' && !t.t) n = 'rain'; // steam
  if (o && ((n === 'fire' && perk(o, 'ember')) || (n === 'shade' && (t.b === 'temple' || t.b === 'sanctum')))) n = '';
  if (!n) { delete t.e; delete t.eu; return; }
  t.e = n; t.eu = Math.round(W.t + ELEM[n].s * (.7 + Math.random() * .6)); if (o && (n === 'bloom' || n === 'rain')) deed(W, o, n, .25); if (by !== undefined && n === 'fire') deed(W, W.civs[by], 'fire', .4);
}
function elements(W) {
  for (const [p, s] of W.sys.entries()) {
    if (!s.tiles.length || (s.o === WILD && !s.home)) continue; const S = sphere(s.f), n = s.tiles.length;
    s.tiles.forEach((t, i) => {
      if (t.b === 'grove' && !t.e && Math.random() < .02) touch(W, p, i, 'bloom');
      if (!t.e) return; const c = t.o >= 0 ? W.civs[t.o] : null;
      if (t.eu <= W.t) { if (t.e === 'bloom' && t.t === 7) t.t = 1; if (t.e === 'fire' && t.t === 6 && Math.random() < .35) t.t = 1; delete t.e; delete t.eu; return; }
      if ((t.e === 'shade' || t.e === 'rot') && c && (t.b === 'sanctum' || t.b === 'temple' || t.b === 'clinic') && Math.random() < .2) { delete t.e; delete t.eu; return; }
      if (t.e === 'fire') { t.g *= .97; if (Math.random() < .045 * omen(W, 'burn')) { const j = pick(S.nb[i]), u = s.tiles[j]; if ((u.t === 6 || (u.t === 1 && Math.random() < .3)) && !u.e) touch(W, p, j, 'fire'); } }
      else if (t.e === 'rot') { t.g *= .985; if (Math.random() < .02) { const j = pick(S.nb[i]), u = s.tiles[j]; if (u.t && (u.e === 'rain' || u.t === 6)) touch(W, p, j, 'rot'); } }
      else if (t.e === 'bloom') { if (Math.random() < .008) { const j = pick(S.nb[i]); if (s.tiles[j].t && !s.tiles[j].e) touch(W, p, j, 'bloom'); } }
      else if (t.e === 'storm' && c && (t.ly || t.t === 4)) c.r.ae += .35;
      else if (t.e === 'rain' && t.t === 6 && Math.random() < .004) touch(W, p, i, 'bloom');
    });
    for (let k = Math.random() < n / 700 % 1 ? Math.ceil(n / 700) : Math.floor(n / 700); k > 0; k--) {
      if (Math.random() < .55) continue; const i = rnd(n), t = s.tiles[i], lat = Math.abs(S.pts[i][1]);
      const el = weighted(['rain', 'storm', 'frost', 'fire', 'rot', 'bloom', 'shade'], e => ({ rain: (t.t === 3 ? .3 : 2) * omen(W, 'rain'), storm: (t.t ? .4 : 1.2) * omen(W, 'storm'), frost: (lat > .8 ? 3 : lat > .6 ? .5 : 0) * omen(W, 'cold'), fire: (t.t === 6 || t.t === 3 ? .35 : t.t === 1 ? .08 : 0) * omen(W, 'burn'), rot: t.t === 6 || t.t === 7 ? .15 : .03, bloom: t.t === 1 || t.t === 6 ? .3 : .02, shade: (t.t === 5 ? .3 : .02) * omen(W, 'haunt') })[e]);
      if (t.b === 'aerie' && el === 'storm') continue; for (const j of el === 'rain' || el === 'storm' || el === 'frost' ? around(s.f, i, s.f > 8 ? 2 : 1) : [i]) if (Math.random() < .8) touch(W, p, j, el);
    }
    if (OMENS.some((o, k) => o.wood && W.om.includes(k)) && Math.random() < n / 9000) { const i = rnd(n); if (s.tiles[i].t === 6) { const j = pick(S.nb[i]); if ([1, 3, 7].includes(s.tiles[j].t)) s.tiles[j].t = 6; } }
    if (OMENS.some((o, k) => o.meteors && W.om.includes(k)) && Math.random() < n / 250000) { const i = rnd(n), t = s.tiles[i]; boom(W, 'nuke', { p, i }); touch(W, p, i, 'fire'); if (t.t) { t.t = 4; t.ly = 1; } if (t.o >= 0) msg(W, W.civs[t.o], `A piece of the moon has landed on ${s.n}. It hums.`, 'info', { p, i }); }
  }
  for (const a of W.armies) {
    const t = W.sys[a.p].tiles[a.at], c = W.civs[a.o]; if (t.t === 6 && perk(c, 'roots')) a.or = Math.min(1, a.or + .02);
    if (t.b === 'clinic' && t.o === a.o) a.or = Math.min(1, a.or + .03); if (!t.e) continue;
    if (t.e === 'fire' && !perk(c, 'ember')) hurt(a.u, 1, .012); else if (t.e === 'rot') hurt(a.u, 1, .006); else if (t.e === 'storm' && !perk(c, 'stormborn')) a.or = Math.max(.1, a.or - .02); else if (t.e === 'bloom') a.or = Math.min(1, a.or + .015);
  }
}
// The dead of a world are remembered. Too many in one place, and they stop lying still.
function mourn(W, p, i, n, foes) {
  const s = W.sys[p], t = s.tiles[i]; s.dd = Math.min(400, (s.dd || 0) + n); for (const c of W.civs) if (perk(c, 'reaper') && c.home === p) c.r.ae += n * .3; for (const o of foes) deed(W, W.civs[o], 'death', n * .15);
  if (Math.random() < n * .03 * omen(W, 'haunt')) touch(W, p, i, 'shade');
}

// ---- Powers ----
const powersOf = c => Object.keys(POWERS).filter(k => c.cnt[POWERS[k].p] >= POWERS[k].need && !shutOut(c, POWERS[k].p));
// Why a power cannot be used, or null when it can.
function canCast(W, c, k, p, i) {
  const P = POWERS[k]; if (c.cnt[P.p] < P.need) return `Needs ${P.need} ${P.n && PATHS[P.p].n} discoveries`; if (c.cd['*' + k] > W.t) return `Ready in ${Math.ceil(c.cd['*' + k] - W.t)} s`; if (c.r.ae < P.ae) return 'Not enough aether';
  if (!P.tg) return null; const s = W.sys[p], t = s && s.tiles[i]; if (!t) return 'Choose a target'; if (!seenTile(c, p, i) && c.who) return 'You cannot see that place';
  if (P.tg === 'own' && t.o !== c.i) return 'Only on your own land'; if (P.tg === 'ley' && !t.ly) return 'Only on a ley node'; if (P.tg === 'foe' && (t.o === c.i || t.o === WILD || !hostile(W, c.i, t.o))) return 'Only on the land of an enemy at war with you';
  if (P.do.flip && (t.o < 0 || (W.civs[t.o].home === p && W.civs[t.o].cap === i) || W.armies.some(a => a.p === p && a.at === i))) return 'Only on land without an army, and never a capital';
  if (P.do.raise && !((W.sys[p].dd || 0) >= 4)) return 'Too few have died here';
  return null;
}
function cast(W, c, k, p, i) {
  const P = POWERS[k], D = P.do, pow = 1 + mod(c, 'pow'), A = COST(c.age); c.r.ae -= P.ae; c.cd['*' + k] = W.t + P.cd; c.casts++;
  if (P.tg) {
    let s = W.sys[p], t = s.tiles[i];
    if (P.tg === 'foe' && t.o >= 0 && perk(W.civs[t.o], 'mirror') && Math.random() < .5) { const back = s.tiles.map((_, x) => x).filter(x => s.tiles[x].o === c.i); if (back.length) { msg(W, c, `${W.civs[t.o].n} turned your ${P.n} back on you.`, 'bad'); i = pick(back); t = s.tiles[i]; } }
    const near = around(s.f, i, D.r || 0), here = a => a.p === p && near.includes(a.at), foes = () => W.armies.filter(a => here(a) && a.o !== c.i && (hostile(W, a.o, c.i) || t.o === c.i)), own = () => W.armies.filter(a => here(a) && a.o === c.i);
    if (D.clear) for (const j of around(s.f, i, 1)) { const u = s.tiles[j]; if (['fire', 'rot', 'shade'].includes(u.e)) { delete u.e; delete u.eu; } }
    if (D.ter) for (const j of near) for (const [a, b] of D.ter) { const u = s.tiles[j]; if ((a === -1 || u.t === a) && !W.civs.some(x => x.home === p && x.cap === j && b === 0)) { u.t = b; break; } }
    if (D.ley) t.ly = 1; if (D.raze) { t.b = null; if (t.l > 1) t.l--; } if (D.g) t.g *= D.g > 1 ? D.g : D.g ** pow; if (D.grow && t.l < MAXLVL) t.l++;
    if (D.hurt) for (const a of foes()) hurt(a.u, 1, Math.min(.9, D.hurt * pow)); if (D.foeor) for (const a of foes()) a.or *= D.foeor; if (D.heal) for (const a of W.armies.filter(a => a.o === c.i && a.p === p && around(s.f, i, 2).includes(a.at))) a.u = a.u.map(n => n * D.heal);
    if (D.starve) for (const a of foes()) a.su = .2; if (D.el) for (const j of around(s.f, i, Math.round(D.el[1] * (pow > 1.6 ? 1.5 : 1)))) touch(W, p, j, D.el[0], c.i);
    if (D.reveal) reveal(W, c, p, i, D.reveal); if (D.units) muster(W, c, D.units.map(n => n * Math.min(2, pow)), p, i); if (D.drop) muster(W, c, D.drop.map(n => n * pow), p, i);
    if (D.copy) { const a = W.armies.filter(a => a.o === c.i && a.p === p).sort((x, y) => armyPower(W, y) - armyPower(W, x))[0]; if (a) muster(W, c, a.u, p, i); }
    if (D.raise) { const n = Math.min(s.dd * .6, 6 + c.age * 3) * pow; s.dd = 0; muster(W, c, [n, 0, 0], p, i); }
    if (D.gate) { const a = W.armies.filter(a => a.o === c.i && a.p === p && !a.f && !a.path.length).sort((x, y) => armyPower(W, y) - armyPower(W, x))[0]; if (a) { a.at = i; a.sea = 0; } }
    if (D.puppet) for (const a of foes()) { const u = a.u.map(n => n / 3); a.u = a.u.map(n => n * 2 / 3); muster(W, c, u, p, i); }
    if (D.steal && t.o >= 0) { const v = W.civs[t.o], n = v.r.cr * D.steal; v.r.cr -= n; c.r.cr += n; } if (D.stall && t.o >= 0) W.civs[t.o].stall = Math.max(W.civs[t.o].stall, D.stall); if (D.foestab && t.o >= 0) W.civs[t.o].sb = Math.max(0, W.civs[t.o].sb - D.foestab);
    if (P.tg === 'foe' && t.o >= 0) { W.op[t.o][c.i] -= 6; msg(W, W.civs[t.o], `${c.n} used ${P.n} on ${s.n}.`, 'bad', { p, i }); }
    if (D.flip) { flip(W, p, i, c.i, false); t.rs = .5; } boom(W, 'cast', { p, i, o: c.i, w: k });
  } else boom(W, 'cast', { p: c.home, i: c.cap, o: c.i, w: k });
  if (D.tmp) { c.tmp.push({ fx: D.tmp[0], till: W.t + D.tmp[1], ...(D.sleep && { sleep: 1 }) }); recalc(W, c); }
  c.sb = clamp(c.sb + (D.stab || 0), 0, 100); c.ws = clamp(c.ws + (D.ws || 0), 0, 100); if (D.pop) c.pop *= 1 + D.pop; if (D.mpget) c.mp += limit(c) * D.mpget; if (D.give) give(c, D.give, A); if (D.know && c.res) c.pr[c.res] = (c.pr[c.res] || 0) + techCost(W, c, c.res) * D.know;
  if (D.or || D.healall) for (const a of W.armies) if (a.o === c.i) { if (D.or) a.or = 1; if (D.healall) a.u = a.u.map(n => n * D.healall); }
  if (D.temples) { let n = 3; W.sys.forEach((s, q) => s.tiles.forEach((t, j) => { if (n && t.o === c.i && (t.b === 'temple' || t.b === 'sanctum')) { n--; muster(W, c, [D.temples, 0, 0], q, j); } })); }
  deed(W, c, 'cast');
}

// ---- Crossroads and branches: every choice shuts something ----
function crossroads(W, c) {
  if (c.xr || W.t < c.xrAt) return; const l = CROSS.map((_, i) => i).filter(i => CROSS[i].a <= c.age && CROSS[i].a >= c.age - 1 && !c.crd.some(x => x[0] === i) && CROSS[i].o.filter(o => !shutOut(c, o[3])).length > 1);
  if (!l.length) return; c.xr = { i: pick(l), till: W.t + 240 }; if (c.ai) decideCross(W, c);
}
const liking = (W, c, o) => (NATURE[c.f].path === o[3] ? 3 : 0) + c.cnt[o[3]] * .5 + c.et[o[5][0]] * Math.sign(o[5][1]) / 40 + Math.random() * 3;
function decideCross(W, c) { const o = CROSS[c.xr.i].o, k = o.map((x, i) => i).filter(i => !shutOut(c, o[i][3])).sort((a, b) => liking(W, c, o[b]) - liking(W, c, o[a]))[0]; takeCross(W, c, k); }
function takeCross(W, c, k) {
  const q = CROSS[c.xr.i], o = q.o[k]; if (!o || shutOut(c, o[3])) fail('That way is closed'); c.crd.push([c.xr.i, k]); c.leg.push([o[0], o[2]]); c.xr = null; c.xrAt = W.t + (200 + rnd(120)) * Math.min(4, W.pace);
  c.gain[o[3]] = (c.gain[o[3]] || 0) + 2; for (const p of o[4]) if (!shutOut(c, p) && c.shut.length < PATHS.length / 2) c.shut.push(p); for (const b of o[6] || []) if (!c.br.includes(b) && !c.bar.includes(b)) c.bar.push(b);
  shift(W, c, ...o[5]); recalc(W, c); redeal(W, c); W.tale.push([Math.round(W.t), `${c.n}: “${q.n}”. They chose: ${o[0].toLowerCase()}.`]);
}
const PLAIN = Object.keys(BRANCH).filter(b => b !== 'own' && !b.startsWith('vow'));
function offerBranch(W, c) { const l = shuffle(PLAIN.filter(b => !c.br.includes(b) && !c.bar.includes(b))).slice(0, 3); if (l.length > 1 && !c.bp) { c.bp = l; if (c.ai) takeBranch(W, c, rnd(l.length)); } }
function takeBranch(W, c, k) { const l = c.bp; if (!l || !l[k]) fail('Nothing to choose'); c.br.push(l[k]); c.bar.push(...l.filter((_, i) => i !== k)); c.bp = null; }
const vows = c => PATHS.map((_, p) => p).filter(p => c.foc.includes(`vow${p}a`));
const branchOpen = (c, f) => { const F = FOCUS[f]; if (F.fac !== undefined) return F.fac === c.f; if (F.vow !== undefined) return !shutOut(c, F.vow) && c.cnt[F.vow] >= F.need && (vows(c).includes(F.vow) || vows(c).length < 2); return c.br.includes(F.br); };
function chooseOrigin(W, c, k) {
  if (!c.oo || c.oo[k] === undefined) fail('Nothing to choose'); c.or = c.oo[k]; c.oo = null; const O = ORIGINS[c.or]; if (O.give) for (const r in O.give) c.r[r] += O.give[r]; if (O.units) muster(W, c, O.units); if (O.relic) relic(W, c); if (O.reveal) reveal(W, c, c.home, c.cap, O.reveal);
  recalc(W, c); c.deck = c.deck.map(h => h.filter(x => c.tech.includes(x[0]) || c.res === x[0])); redeal(W, c);
}
function newAge(W, c) { deal(W, c, c.age); if (c.age % 2) offerBranch(W, c); c.xrAt = Math.min(c.xrAt, W.t + 25); rename(W, c); }

// ---- Quests ----
const COUNT = { ...TALLY, conq: c => c.conq, tech: c => c.tech.length, foc: c => c.foc.length, casts: c => c.casts, age: c => c.age, order: c => c.sb, army: c => c.s.army, fleet: c => c.s.fleet, tiles: c => c.s.tiles, worlds: c => c.s.worlds, net: c => Math.max(0, ...Object.values(c.net)), temple: c => c.s.b.temple + c.s.b.sanctum, school: c => c.s.b.school, shop: c => c.s.b.shop, forests: c => c.s.forest, bloom: c => c.s.el.bloom || 0, wet: c => (c.s.el.rain || 0) + (c.s.work >= 3 ? 1 : 0), ley: c => c.s.ley };
function questAsk(W, c, q) {
  const S = QUESTS[q.i].s[q.st]; if (S.k === 'pay') return scale(S.c, S.c.ae || S.c.inf ? 1 : COST(c.age) * .8); return null;
}
// Progress of the current step as [have, need]; a payment is always ready to be chosen.
function questAt(W, c, q) {
  const S = QUESTS[q.i].s[q.st]; if (S.k === 'pay') return [has(c, questAsk(W, c, q)) ? 1 : 0, 1]; if (S.k === 'wait') return [Math.floor(q.w || 0), S.n]; if (S.k === 'go') return [W.armies.some(a => a.o === c.i && a.p === q.p && a.at === q.at) || W.sys[q.p].tiles[q.at].o === c.i ? 1 : 0, 1]; if (S.k === 'own') return [W.sys[q.p].tiles[q.at].o === c.i ? 1 : 0, 1];
  const v = COUNT[S.s](c); return [Math.max(0, Math.floor(S.k === 'gain' ? v - q.b : v)), S.n];
}
function beginStep(W, c, q, st) { q.st = st; q.w = 0; const S = QUESTS[q.i].s[st]; if (S.s) q.b = COUNT[S.s](c); q.t = W.t; }
function questing(W, c) {
  const war = atWar(W, c); for (const q of c.qs) { if (QUESTS[q.i].s[q.st].k === 'wait' && !war) q.w = (q.w || 0) + 1; if (c.ai && (W.t - q.t > 200 || questAt(W, c, q)[0] >= questAt(W, c, q)[1])) { if (questAt(W, c, q)[0] >= questAt(W, c, q)[1]) advance(W, c, q, rnd(QUESTS[q.i].s[q.st].o.length)); else c.qs = c.qs.filter(x => x !== q); } }
  if (c.qs.length >= 3 || W.t < c.qAt) return; c.qAt = W.t + (110 + rnd(90)) * Math.min(4, W.pace) ** .7;
  const l = QUESTS.map((_, i) => i).filter(i => QUESTS[i].a[0] <= c.age && QUESTS[i].a[1] >= c.age && !c.qd.includes(i) && !c.qs.some(q => q.i === i) && befits(W, c, QUESTS[i].if)); if (!l.length) return;
  const i = weighted(l, i => QUESTS[i].if ? 3 : 1), Q = QUESTS[i], s = W.sys[c.home], S = sphere(s.f), near = around(s.f, c.cap, s.f > 8 ? 9 : 4).slice(1), ok = near.filter(j => s.tiles[j].t && s.tiles[j].o !== c.i && (!Q.sea || S.nb[j].some(k => !s.tiles[k].t))), at = Q.lair ? s.tiles.findIndex((t, j) => t.lr !== undefined && near.includes(j)) : -1;
  const q = { i, ...befits(W, c, Q.if), st: 0, p: c.home, at: at >= 0 ? at : ok.length ? ok[Math.min(ok.length - 1, 3 + rnd(12))] : c.cap }; beginStep(W, c, q, 0); c.qs.push(q); reveal(W, c, q.p, q.at, 1); msg(W, c, `A tale begins: ${Q.n}.`, 'info', { p: q.p, i: q.at });
}
function advance(W, c, q, k) {
  const S = QUESTS[q.i].s[q.st], o = S.o[k]; if (!o) fail('Bad value'); const [a, b] = questAt(W, c, q); if (a < b) fail('Not yet'); if (S.k === 'pay' && !pay(c, questAsk(W, c, q))) fail('You cannot afford it');
  const R = o[2]; bestow(W, c, R, QUESTS[q.i].n, q.p, q.at, q); if (o[1] !== null) return beginStep(W, c, q, o[1]);
  c.qs = c.qs.filter(x => x !== q); c.qd.push(q.i); c.end.push([q.i, q.st, k]); deed(W, c, 'quest', 2); W.tale.push([Math.round(W.t), `${c.n}, “${QUESTS[q.i].n}”: ${R.line}`]); msg(W, c, R.line, 'good');
}

// ---- Minor nations ----
const courtCost = c => ip(c, perk(c, 'golden') ? 6 : 12), courtNeed = m => 3 + Math.ceil(m.sz / 2);
function court(W, c, x) {
  const m = W.mn[whole(x, W.mn.length)]; if (m.gone) fail('They are no more'); if (c.who && !seenTile(c, m.p, m.at)) fail('You have not met them'); if (!W.sys[m.p].tiles.some(t => t.o === c.i)) fail('You hold no land on their world'); if ((c.crt || 0) > W.t) fail('Your envoys are still travelling'); if (!pay(c, { inf: courtCost(c) })) fail('Not enough influence');
  c.crt = W.t + 10; m.by[c.i] = (m.by[c.i] || 0) + 1 + (c.s.b.embassy ? .5 : 0); shift(W, c, 0, -1); if (m.by[c.i] < courtNeed(m)) return;
  W.sys[m.p].tiles.forEach((t, i) => { if (t.mi === x && t.o === NATIVE) { flip(W, m.p, i, c.i, false); t.rs = 0; t.cu = c.i; } }); m.gone = 1; c.leg.push([m.n, steps(FAME[m.f][1], .5)]); recalc(W, c); census(W);
  tell(W, `${m.n} joins ${c.n} of its own will.`, 'info', { p: m.p, i: m.at }); deed(W, c, 'peace', 2);
}

// ---- The end of the quiet: one of the great crises, once somebody reaches the Stellar Age ----
function crisis(W) {
  const K = W.cris, top = Math.max(...W.civs.filter(c => !c.dead).map(c => c.age));
  if (!K) { if (top >= 9 && Math.random() < .01) { const i = rnd(CRISES.length), X = CRISES[i]; W.cris = { i, t: W.t }; mile(W, null, 'crisis', X.n); if (X.cure) { W.cris.b = cureOf(W); W.cris.q = Math.max(X.cure[1], Math.round(W.cris.b * .2)); } for (const c of W.civs) recalc(W, c); const might_ = Math.max(80, ...W.civs.map(c => c.s.fleet)) * (X.k ?? .7) * DIFFS[W.diff].rough; tell(W, `${CRISES[i].n}. ${CRISES[i].t}`, 'bad'); const far = p => Math.hypot(W.sys[p].x, W.sys[p].y), rim = X.from === 'homes' ? W.civs.filter(c => !c.dead).map(c => c.home) : W.sys.map((s, p) => p).sort((a, b) => X.from === 'core' ? far(a) - far(b) : far(b) - far(a)); for (let k = 0; k < (X.cure ? 0 : X.packs ?? 6); k++) { const s = X.packs > 6 ? [0, 0, 0, 0, 0, 0] : [4, 3, 2, 0, 0, 0]; s[CRISES[i].ship] += Math.max(1, Math.round(might_ / SHIPS[CRISES[i].ship].v)); W.fleets.push({ id: W.id++, o: WILD, at: rim[k * 5 % rim.length], path: [], g: 0, s, c: force(), cz: 1 }); } } return; }
  if (K.over || W.t % 5) return; const l = W.fleets.filter(f => f.cz), X = CRISES[K.i];
  if (X.cure) {
    const won_ = cureOf(W) - (K.b || 0) >= K.q; if (won_ || W.t - K.t > 900) { K.over = 1; mile(W, null, won_ ? 'saved' : 'lost', X.n); tell(W, won_ ? `${X.n}: it is over, and it took all of you.` : `${X.n}: it has passed. It took what it came for.`, won_ ? 'good' : 'bad'); for (const c of W.civs) if (!c.dead) { if (won_) { c.r.inf += 60; relic(W, c); } else { c.sb = Math.max(5, c.sb - 20); c.pop *= .85; } recalc(W, c); } return; }
    for (const c of W.civs) if (!c.dead && Math.random() < .5) { const l = []; W.sys[c.home].tiles.forEach((t, i) => { if (t.o === c.i) l.push(i); }); if (l.length) touch(W, c.home, pick(l), X.el); } return;
  }
  if (!l.length || W.t - K.t > 900) { K.over = 1; mile(W, null, l.length ? 'lost' : 'saved', X.n); W.fleets = W.fleets.filter(f => !f.cz); tell(W, l.length ? `${CRISES[K.i].n}: it is over. Nobody is sure who won.` : `${CRISES[K.i].n}: it is over. You are all still here.`, 'good'); for (const c of W.civs) if (!c.dead) { c.r.inf += 60; relic(W, c); } return; }
  for (const f of l) {
    const s = W.sys[f.at]; if (f.g || f.f) continue; if (s.tiles.length && s.o >= 0) { const i = rnd(s.tiles.length); touch(W, f.at, i, CRISES[K.i].el); s.tiles[i].g *= .5; const t = s.tiles[i], c = W.civs[t.o]; if (t.l > 1) { if (Math.random() < .35) t.l--; } else if (c && Math.random() < .3 && !(c.home === f.at && c.cap === i)) { Object.assign(t, { o: WILD, b: null, j: null, l: 0, g: 0 }); msg(W, c, `${CRISES[K.i].n}: a territory on ${s.n} has gone silent.`, 'bad', { p: f.at, i }); } }
    if (!f.path.length && Math.random() < .15) { const d = near(W, f.at, 14), to = [...d.keys()].find(p => p !== f.at && W.sys[p].o >= 0); f.path = to === undefined ? [pick(s.links)] : lanePath(W, f.at, to).slice(0, 4); }
  }
}
// Asking the others for help against a crisis: whoever likes you, or fears it as much, does one thing about it at once.
const helpers = (W, c) => W.civs.filter(d => d !== c && !d.dead && d.ai && met(W, c.i, d.i) && W.st[c.i][d.i] !== WAR && (W.op[d.i][c.i] + feeling(W, d, c.i) > 5 || W.st[c.i][d.i] >= PACT || d.lord === c.i));
const noAppeal = (W, c) => !crisisNow(W) ? 'There is no crisis' : (c.apl || 0) > W.t ? `They have heard you. Again in ${Math.ceil(c.apl - W.t)} s` : !helpers(W, c).length ? 'Nobody likes you well enough' : null;
function callAll(W, c) {
  const no = noAppeal(W, c); if (no) fail(no); if (!pay(c, { inf: ip(c, 30) })) fail('Not enough influence'); c.apl = W.t + 120; const X = CRISES[W.cris.i], l = helpers(W, c), kind = X.cure && { school: 'school', temple: 'temple', bloom: 'grove' }[X.cure[0]]; let n = 0;
  for (const d of l) {
    if (X.cure) { const s = W.sys[d.home], i = (d.s.at.get(d.home) || []).find(i => s.tiles[i].o === d.i && !s.tiles[i].j && i !== d.cap && (!s.tiles[i].b || s.tiles[i].b === 'work')); if (i === undefined) continue; if (kind) { s.tiles[i].b = null; s.tiles[i].j = { k: 'b', b: kind, o: d.i, p: 0, d: 20 }; stir(W, d.home); } else s.tiles[i].ly = 1; n++; }
    else { const f = W.fleets.filter(f => f.o === d.i && !f.f && !f.g).sort((a, b) => fleetPower(W, b) - fleetPower(W, a))[0], to = f && W.fleets.filter(x => x.cz).sort((a, b) => fleetPower(W, a) - fleetPower(W, b))[0]; if (to) { f.path = lanePath(W, f.at, to.at) || []; n++; } }
    W.op[c.i][d.i] += 4;
  }
  tell(W, `${c.n} calls on all peoples to stand together. ${n ? `${n} answer${n > 1 ? '' : 's'}` : 'Nobody has anything to send'}.`, 'good');
}
// ---- More ways to win than war and the great work ----
function endings(W) {
  if (W.over || W.t < 900) return; const live = W.civs.filter(c => !c.dead);
  for (const c of live) {
    if (c.age >= 9 && c.fav.filter(v => v >= 90).length >= 5) { W.over = { c: c.i, k: 'heaven' }; return; }
    if (c.age >= 9 && c.lord === null && live.length > 1 && live.every(d => d === c || d.lord === c.i || W.st[c.i][d.i] === 3)) { if ((c.acc = (c.acc || 0) + 10) >= 180) { W.over = { c: c.i, k: 'accord' }; return; } } else c.acc = 0;
  }
}

// ---- One second in the life of a people ----
function fate(W, c) {
  crossroads(W, c); if (c.xr && W.t > c.xr.till) { decideCross(W, c); msg(W, c, 'You waited, so your council chose for you.', 'info'); }
  questing(W, c); if (c.oo && c.ai && W.t > 20) chooseOrigin(W, c, rnd(3)); if (c.age === 0 && !c.br.length && !c.bp && (c.ai || W.t > 75)) offerBranch(W, c);
  if (Math.floor(W.n / 4) % 10 === 0) { c.fav.forEach((v, i) => { if (i !== c.pat || v < 0) c.fav[i] = v * .985; }); if (!atWar(W, c)) deed(W, c, 'peace', .4); if (c.s.ley) deed(W, c, 'ley', Math.min(1.5, c.s.ley * .2)); c.fav.forEach((v, i) => { if (v <= -40 && Math.random() < .12) { const l = []; W.sys[c.home].tiles.forEach((t, j) => { if (t.o === c.i) l.push(j); }); if (l.length) { const j = pick(l), G = GODS[W.gods[i]]; for (const k of around(W.sys[c.home].f, j, 1)) touch(W, c.home, k, G.ire); msg(W, c, `${G.n} has not forgiven you.`, 'bad', { p: c.home, i: j }); c.fav[i] += 4; } } }); }
  if (perk(c, 'alchemy') && c.r.ae > 120) { c.r.ae -= .5; give(c, { cr: 1, ma: 1 }, COST(c.age)); } if (perk(c, 'usury')) c.r.cr *= 1.0008; if (perk(c, 'glory')) c.ww = 0;
  if (perk(c, 'terra') && Math.random() < .03) { const l = W.sys[c.home].tiles.filter(t => t.o === c.i && (t.t === 7 || t.t === 3)); if (l.length) pick(l).t = 1; }
}
// What an AI people does with all of this.
function dream(W, c, act) {
  const wit = DIFFS[W.diff].wit; if (Math.random() < .06 + wit * .2) { const l = powersOf(c).filter(k => c.r.ae >= POWERS[k].ae && !(c.cd['*' + k] > W.t) && POWERS[k].tg !== 'ley'); if (l.length) { const k = pick(l), P = POWERS[k], s = W.sys[c.home], own = [], foe = []; if (P.tg) s.tiles.forEach((t, i) => { if (t.o === c.i) own.push(i); else if (t.o >= 0 && hostile(W, c.i, t.o)) foe.push(i); }); const list = P.tg === 'foe' ? foe : own; if (!P.tg) act('cast', k, 0, 0); else if (list.length) {
    // Where it matters: on top of enemy soldiers, or under one's own.
    const at = Math.random() < wit ? W.armies.filter(a => a.p === c.home && (P.tg === 'foe' ? hostile(W, a.o, c.i) : a.o === c.i) && list.includes(a.at)).sort((a, b) => (b.f ? 99 : 0) + armyPower(W, b) - (a.f ? 99 : 0) - armyPower(W, a))[0] : null; act('cast', k, c.home, at ? at.at : pick(list)); } } }
  if (c.r.inf > courtCost(c) * 2 && Math.random() < .15) { const P = sphere(W.sys[c.home].f).pts, l = W.mn.map((m, x) => x).filter(x => !W.mn[x].gone && W.mn[x].p === c.home).sort((a, b) => dot3(P[W.mn[b].at], P[c.cap]) - dot3(P[W.mn[a].at], P[c.cap])); if (l.length) act('court', l[0]); }
  if (c.pat === null && c.age > 0 && Math.random() < .1) act('patron', rnd(W.gods.length)); if (c.pat !== null && c.r.inf > ip(c, 90) && Math.random() < .1) act('worship', c.pat);
}
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const FATES = {
  origin(W, c, k) { chooseOrigin(W, c, whole(k, 3)); }, branch(W, c, k) { takeBranch(W, c, whole(k, 3)); }, cross(W, c, k) { if (!c.xr) fail('Too late'); takeCross(W, c, whole(k, 4)); },
  quest(W, c, i, k) { advance(W, c, c.qs.find(q => q.i === i) || fail('That tale is over'), whole(k, 3)); }, abandon(W, c, i) { c.qs = c.qs.filter(q => q.i !== i); },
  cast(W, c, k, p, i) { if (!Object.hasOwn(POWERS, k)) fail('Bad value'); if (POWERS[k].tg) { whole(p, W.sys.length); whole(i, W.sys[p].tiles.length || 1); } const no = canCast(W, c, k, p, i); if (no) fail(no); cast(W, c, k, p, i); },
  court(W, c, x) { court(W, c, x); }, appeal(W, c) { callAll(W, c); },
  patron(W, c, g) { whole(g, W.gods.length); if (c.pat === g) fail('Already your patron'); if (c.pat !== null && !pay(c, { inf: ip(c, 50) })) fail('Not enough influence'); if (c.pat !== null) c.fav[c.pat] = Math.max(-100, c.fav[c.pat] - 40); c.pat = g; favour(W, c, g, 10); recalc(W, c); },
  worship(W, c, g) { whole(g, W.gods.length); if ((c.wsh || 0) > W.t) fail('The rites take time'); if (!pay(c, { inf: ip(c, 30) })) fail('Not enough influence'); c.wsh = W.t + 20; favour(W, c, g, 14); },
};
if (typeof module !== 'undefined') module.exports = { decideCross, helpers, noAppeal, weighted, omen, perk, around, seenTile, sight, remember, reveal, deal, redeal, cardOf, spread, techCost, learn, character, customs, shift, rename, ageName, unitName, wonderName, deed, favour, muster, relic, touch, elements, mourn, powersOf, canCast, cast, crossroads, offerBranch, vows, branchOpen, newAge, COUNT, questAsk, questAt, questing, courtCost, courtNeed, court, crisis, endings, fate, dream, dot3, FATES, shutOut, liking };

// Battles fought by hand, for offline players who take command: fleets ship by ship, armies company by company. Side 0 is the player.
if (typeof module !== 'undefined') Object.assign(globalThis, require('./data.js'));
const COUNTER = 1.9, BATTLE_LIMIT = 150, DECK = 260;

// sides: two of {o, s: ship counts, st: stations, dmg, hp, speed} (multipliers).
function createBattle(sides) {
  // Vast fleets are fought at a reduced scale, then scaled back up.
  const craft = s => s.s.reduce((a, n, k) => a + Math.ceil(n) * SHIPS[k].pack, 0), z = Math.max(1, craft(sides[0]) / DECK, craft(sides[1]) / DECK);
  const B = { t: 0, units: [], fx: [], orders: [[], []], over: null, sides, z, H: 190, W: 150, ab: sides.map(() => ({ salvo: 0, shield: 0, salvoCd: 0, shieldCd: 0 })), id: 0 };
  B.W = Math.min(330, 90 + Math.sqrt(craft(sides[0]) + craft(sides[1])) / Math.sqrt(z) * 9);
  B.H = B.W * 1.15;
  sides.forEach((o, side) => {
    let y = 32;
    [...o.s, o.st || 0].forEach((n, k) => {
      const S = SHIPS[k]; n = Math.ceil(Math.ceil(n) / z) * S.pack; if (!n) return;
      const gap = S.r * 2.5, per = Math.max(1, Math.floor(B.W * .86 / gap));
      for (let i = 0; i < n; i++) {
        const row = Math.floor(i / per), inRow = Math.min(per, n - row * per);
        spawn(B, side, k, B.W / 2 + (i % per - (inRow - 1) / 2) * gap, B.H / 2 + (side ? -1 : 1) * (y + row * gap));
      }
      y += Math.ceil(n / per) * gap + 4;
    });
  });
  B.start = [0, 1].map(s => B.units.reduce((a, u) => a + (u.side === s ? u.max : 0), 0));
  return B;
}
function spawn(B, side, k, x, y, drone) {
  const S = SHIPS[k], o = B.sides[side], hp = S.hp * o.hp * (o.fit?.[k]?.hp || 1);
  B.units.push({ id: B.id++, side, k, x, y, h: (Math.random() - .5) * (k ? 6 : 16), a: side ? Math.PI : 0, hp, max: hp, cd: Math.random() * S.rate, spin: Math.random() < .5 ? -1 : 1, tg: null, look: Math.random() * .4, drone, bay: 4 + Math.random() * 4 });
}
function ability(B, side, name) {
  const p = B.ab[side]; if (p[name + 'Cd'] > 0) return false;
  p[name] = 5; p[name + 'Cd'] = 20; return true;
}
function stepBattle(B, dt, quiet) {
  if (B.over) return; if (B.land) return stepField(B, dt, quiet);
  B.t += dt;
  for (const p of B.ab) for (const k in p) p[k] = Math.max(0, p[k] - dt);
  const U = B.units;
  for (const u of U) {
    const me = B.sides[u.side], m_ = me.fit?.[u.k], S = m_ ? { ...SHIPS[u.k], dmg: SHIPS[u.k].dmg * m_.dmg, range: SHIPS[u.k].range * m_.range, speed: SHIPS[u.k].speed * m_.speed } : SHIPS[u.k]; let order = B.orders[u.side][u.k];
    if (u.hp <= 0) continue;
    if (order && order.tg && order.tg.hp <= 0) order = B.orders[u.side][u.k] = null;
    if ((u.look -= dt) <= 0 || !u.tg || u.tg.hp <= 0) {
      u.look = .5; u.tg = null; let best = 1e9;
      for (const v of U) if (v.side !== u.side && v.hp > 0) { const s = Math.hypot(u.x - v.x, u.y - v.y) * (S.beats === v.k ? .6 : 1); if (s < best) { best = s; u.tg = v; } }
    }
    const focus = order && order.tg, tg = focus && Math.hypot(u.x - focus.x, u.y - focus.y) < S.range ? focus : u.tg;
    if (!tg) continue;
    const goal = order ? order.tg || order : tg, gd = Math.hypot(goal.x - u.x, goal.y - u.y) || .01, dx = (goal.x - u.x) / gd, dy = (goal.y - u.y) / gd;
    let gx = 0, gy = 0;
    if (order && !order.tg) { if (gd > 7) { gx = dx; gy = dy; } } else if (gd > S.range * .8) { gx = dx; gy = dy; } else if (u.k === 0) { gx = -dy * u.spin + dx * .2; gy = dx * u.spin + dy * .2; }
    for (const v of U) if (v !== u) {
      const ex = u.x - v.x, ey = u.y - v.y, gap = (S.r + SHIPS[v.k].r) * .95;
      if (ex < gap && ex > -gap && ey < gap && ey > -gap) { const q = Math.hypot(ex, ey) || .1; if (q < gap) { gx += ex / q * .9; gy += ey / q * .9; } }
    }
    const m = Math.max(1, Math.hypot(gx, gy)), sp = S.speed * me.speed * dt / m;
    u.x = Math.min(B.W - 2, Math.max(2, u.x + gx * sp)); u.y = Math.min(B.H - 2, Math.max(2, u.y + gy * sp));
    const face = u.k === 0 && (gx || gy) ? Math.atan2(gx, -gy) : Math.atan2(tg.x - u.x, u.y - tg.y);
    u.a += Math.atan2(Math.sin(face - u.a), Math.cos(face - u.a)) * Math.min(1, dt * (u.k > 3 ? 1.5 : 5));
    if (u.k === 3 && (u.bay -= dt) <= 0) { u.bay = 5; for (let i = 0; i < 4; i++) spawn(B, u.side, 0, u.x + i * 2 - 2, u.y, true); }
    u.cd -= dt * (B.ab[u.side].salvo ? 2 : 1);
    if (u.cd > 0 || Math.hypot(tg.x - u.x, tg.y - u.y) > S.range) continue;
    u.cd = S.rate * (.85 + Math.random() * .3);
    const foe = B.ab[1 - u.side].shield ? .5 : 1, hit = (v, k) => { v.hp -= S.dmg * me.dmg * k * foe * (S.beats === v.k ? COUNTER : 1); if (v.hp <= 0 && !quiet && !v.dead) { v.dead = 1; B.fx.push({ boom: SHIPS[v.k].r, x: v.x, y: v.y, h: v.h, side: v.side }); } };
    hit(tg, 1);
    if (S.splash) for (const v of U) if (v !== tg && v.side !== u.side && v.hp > 0 && Math.hypot(v.x - tg.x, v.y - tg.y) < S.splash) hit(v, .6);
    if (!quiet) B.fx.push({ x: u.x, y: u.y, h: u.h, x2: tg.x, y2: tg.y, h2: tg.h, k: u.k, side: u.side });
  }
  B.units = U.filter(u => u.hp > 0);
  const n = [0, 0]; for (const u of B.units) n[u.side]++;
  if (!n[0] || !n[1] || B.t > BATTLE_LIMIT) B.over = outcome(B);
}
// What is left of each side, back at full scale. Craft of a wing count in proportion.
function outcome(B) {
  if (B.land) return B.sides.map((o, i) => o.s.map((n, k) => n ? clamp01(B.units.concat(B.fled).reduce((a, u) => a + (u.side === i && u.k === k ? Math.max(0, u.hp) / u.max * (u.gone ? .75 : 1) : 0), 0) / B.made[i][k]) : 0));
  const left = B.sides.map(() => [0, 0, 0, 0, 0, 0, 0]);
  for (const u of B.units) if (!u.drone) left[u.side][u.k] += B.z / SHIPS[u.k].pack;
  return left.map((l, i) => l.map((n, k) => Math.min(k < 6 ? B.sides[i].s[k] : B.sides[i].st || 0, n)));
}
// A finished battle as plain data, for settleBattle() in war.js, wherever the world is being run. A fleet battle needs mine and foes: the fleets that fought.
const battleReport = (B, fled) => ({ land: !!B.land, p: B.p, i: B.i, fled: !!fled, over: B.over || outcome(B), won: B.won, def: B.def, sides: B.sides.map(s => ({ o: s.o, s: [...s.s], st: s.st || 0, l: s.l || [] })), mine: (B.mine || []).map(f => f.id), foes: (B.foes || []).map(f => f.id) });
function autoAbilities(B, side) {
  if (B.land) return captain(B, side);
  if (B.t < 5) return;
  if (B.units.some(u => u.side === side && !u.drone && u.hp < u.max * .6)) ability(B, side, 'shield');
  if (B.t > 7) ability(B, side, 'salvo');
}

// ---- Land ----
// u: the unit it stands for. range by era. kind: 0 on foot, 1 mounted, 2 guns. beats: the kind it is made to fight.
const FIELD = [
  { u: 0, men: [15, 15, 12, 10], hp: 100, dmg: [8.5, 8, 8.8, 8.4], rate: 1.2, range: [7, 34, 46, 50], speed: 7, kind: 0, beats: 1 },
  { u: 1, men: [8, 8, 3, 3], hp: 112, dmg: [10.5, 12, 8.4, 9.6], rate: 1.3, range: [8, 8, 44, 50], speed: [17, 17, 13, 14], kind: 1, beats: 2, charge: 1 },
  { u: 2, men: [3, 3, 3, 2], hp: 62, dmg: [10, 13.2, 16, 14.8], rate: 3.6, range: [70, 84, 96, 104], speed: 4, kind: 2, beats: 0, splash: 9 },
  { u: 8, men: [12, 12, 10, 9], hp: 78, dmg: 7.5, rate: 1.1, range: [40, 48, 56, 62], speed: 11, kind: 0, beats: 2, loose: 1 },
  { u: 9, men: [15, 15, 10, 8], hp: 115, dmg: [9.5, 9.5, 12, 10.5], rate: 1.2, range: [9, 10, 42, 52], speed: 6.5, kind: 0, beats: 1, brace: 1 },
  { u: 10, men: [12, 12, 9, 7], hp: 165, dmg: 15, rate: 1.1, range: [7, 9, 28, 34], speed: 7.5, kind: 0, beats: 0, charge: .7, nerve: 1.8 },
  { u: 11, men: [3, 3, 3, 2], hp: 85, dmg: 15, rate: 1.4, range: [60, 60, 66, 72], speed: 4.5, kind: 2, beats: 1 },
  { u: -1, men: [12, 12, 10, 9], hp: 70, dmg: 6, rate: 1.3, range: [28, 30, 38, 42], speed: 6, kind: 0, beats: -1, nerve: .8 },
  { u: 14, men: [1, 1, 1, 1], hp: 210, dmg: 26, rate: 1.4, range: [12, 16, 40, 46], speed: 10, kind: 0, beats: 0, charge: .8, nerve: 3 },
];
const FORMS = [{ n: 'Line', t: 'Every gun and blade to the front' }, { n: 'Square', t: 'No flanks, no charges, slow and easy to shell' }, { n: 'Loose', t: 'Hard to shoot, easy to ride down' }], FIELD_LIMIT = 200;
const clamp01 = x => Math.max(0, Math.min(1, x)), turn = a => Math.atan2(Math.sin(a), Math.cos(a));
const rise = (B, x, y) => { let h = 0; for (const q of B.hills) { const d = ((x - q.x) ** 2 + (y - q.y) ** 2) / (q.r * q.r); if (d < 6) h += q.h * Math.exp(-d); } return h; };
const within_ = (l, u) => l.some(w => (u.x - w.x) ** 2 + (u.y - w.y) ** 2 < w.r * w.r);
// sides: {o, c, era, s: units of each FIELD kind, dmg, hp, nerve, ta: tactic, en: dug in, lv: commander's rank}. ground: {t: terrain, e: element, def: side that holds it, seed}.
function createField(sides, ground) {
  const tot = s => s.s.reduce((a, n) => a + n, 0), z = Math.max(.35, tot(sides[0]) / 17, tot(sides[1]) / 17), B = { land: 1, t: 0, units: [], fled: [], fx: [], orders: [[], []], form: [[], []], over: null, sides, z, id: 0, W: 250, H: 210, ground, def: ground.def, hills: [], woods: [], made: [[], []], ab: sides.map(() => ({ salvo: 0, shield: 0, rally: 0, salvoCd: 0, shieldCd: 0, rallyCd: 0 })) };
  let s = ground.seed || 1; const r = B.rand = () => (s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0, (s ^ s >>> 14) >>> 0) / 4294967296; for (let i = 0; i < 9; i++) r();
  const steep = { 2: 15, 5: 7, 4: 8, 7: 7 }[ground.t] || 5; for (let i = 0; i < (ground.t === 2 ? 8 : 5); i++) B.hills.push({ x: 20 + r() * 210, y: 20 + r() * 170, r: 24 + r() * 26, h: steep * (.5 + r()) });
  for (let i = 0; i < ({ 6: 8, 1: 3, 2: 3, 5: 2 }[ground.t] || 0); i++) B.woods.push({ x: ((v, f) => f ? 250 - v : v)(10 + r() * 62, r() < .5), y: 45 + r() * 120, r: 13 + r() * 15 });
  sides.forEach((o, side) => {
    const up = side ? 1 : -1, home = side ? 34 : B.H - 34, rows = [[], [], []], wings = [];
    o.s.forEach((n, k) => { if (!n) return B.made[side][k] = 0; const m = Math.max(1, Math.round(n / z)); B.made[side][k] = m; for (let i = 0; i < m; i++) (k === 1 ? wings : rows[k === 3 ? 0 : FIELD[k].kind === 2 ? 2 : 1]).push([k, n / m / z]); });
    let y = home + up * 14; for (const l of rows) { const per = 11; l.forEach(([k, n], i) => { const row = Math.floor(i / per), w = Math.min(per, l.length - row * per); raise(B, side, k, B.W / 2 + (i % per - (w - 1) / 2) * 17, y - up * row * 14, n); }); y -= up * (Math.max(1, Math.ceil(l.length / per)) * 14 + 1); }
    // A flank march puts the riders behind the enemy's wing before the first shot.
    wings.forEach(([k, n], i) => { const q = i % 2 ? 1 : -1, far = o.ta === 4 || o.ta === 18 || o.ta === 11; raise(B, side, k, B.W / 2 + q * (far ? 108 : 98 - Math.floor(i / 2) % 3 * 15), home + up * (far ? 62 + Math.floor(i / 2) * 13 : 6 - Math.floor(i / 6) * 13), n); });
  });
  B.start = [0, 1].map(s => B.units.reduce((a, u) => a + (u.side === s ? u.max : 0), 0)); return B;
}
function raise(B, side, k, x, y, n) { const o = B.sides[side], hp = FIELD[k].hp * o.hp * n; B.units.push({ id: B.id++, side, k, n, x: Math.max(8, Math.min(B.W - 8, x)), y: Math.max(8, Math.min(B.H - 8, y)), a: side ? Math.PI : 0, hp, max: hp, mo: 1, cd: B.rand() * 1.5, look: B.rand() * .5, hit: 9, ch: 0, tg: null, r: FIELD[k].kind === 2 ? 7 : 6 }); }
function stepField(B, dt, quiet) {
  B.t += dt; const U = B.units; for (const p of B.ab) for (const k in p) p[k] = Math.max(0, p[k] - dt);
  const shaken = (v, n, r) => { for (const w of U) if (w.side === v.side && w !== v && !w.rout && (w.x - v.x) ** 2 + (w.y - v.y) ** 2 < r * r) w.mo -= n / (FIELD[w.k].nerve || 1); };
  for (const u of U) {
    if (u.hp <= 0) continue; const o = B.sides[u.side], S = FIELD[u.k], form = B.form[u.side][u.k] || 0, own = u.side ? 0 : B.H; u.hit += dt; if (u.hit > 4) u.mo = Math.min(1, u.mo + dt * (u.rout ? .07 : .03) * (1 + .15 * (o.lv || 0)));
    if (u.rout) { const d = own - u.y; u.a += turn((d < 0 ? 0 : Math.PI) - u.a) * Math.min(1, dt * 5); u.y += Math.sign(d) * 11 * dt; if (u.y < 4 || u.y > B.H - 4) { u.gone = 1; B.fled.push(u); } else if (u.mo > .5) u.rout = 0; continue; }
    const wood = within_(B.woods, u), h = rise(B, u.x, u.y), dug = o.en && u.side === B.def && !u.moved; let ord = B.orders[u.side][u.k]; if (ord?.tg && (ord.tg.hp <= 0 || ord.tg.gone)) ord = B.orders[u.side][u.k] = null;
    if ((u.look -= dt) <= 0 || !u.tg || u.tg.hp <= 0 || u.tg.gone) { u.look = .6; u.tg = null; let best = 1e9; for (const v of U) if (v.side !== u.side && v.hp > 0 && !v.gone) { const d = Math.hypot(u.x - v.x, u.y - v.y) * (FIELD[v.k].kind === S.beats ? .65 : 1) * (v.rout ? 2.5 : 1); if (d < best) { best = d; u.tg = v; } } }
    const reach = S.range[o.era] * (1 + .02 * Math.max(0, h)), focus = ord?.tg, tg = focus && Math.hypot(u.x - focus.x, u.y - focus.y) < reach + 8 ? focus : u.tg; if (!tg) continue;
    const td = Math.hypot(tg.x - u.x, tg.y - u.y) || .01, melee = reach < 16, stop = melee ? 9.5 : reach * .85; let goal = null;
    if (ord && !ord.tg) { const spread = (u.id % 5 - 2) * 14; if (Math.hypot(ord.x + spread - u.x, ord.y - u.y) > 5) goal = { x: ord.x + spread, y: ord.y }; else if (melee && td < 26) goal = tg; }
    else if (focus) { if (Math.hypot(u.x - focus.x, u.y - focus.y) > stop) goal = focus; }
    else if (u.side === B.def && td > Math.max(reach, 34) && B.t < 70 && !(B.woke < B.t)) goal = null; // hold the ground until they come
    else if (td > stop) goal = S.kind === 1 && td > 34 && Math.abs(tg.y - u.y) > 16 ? { x: tg.x + (u.x > B.W / 2 ? 30 : -30), y: tg.y + (u.side ? 1 : -1) * 6 } : tg;
    let gx = 0, gy = 0; if (goal) { const d = Math.hypot(goal.x - u.x, goal.y - u.y) || .01; gx = (goal.x - u.x) / d; gy = (goal.y - u.y) / d; u.moved = 1; }
    const face = goal && td > reach ? Math.atan2(gx, -gy) : Math.atan2(tg.x - u.x, u.y - tg.y), da = turn(face - u.a); u.a += Math.max(-1, Math.min(1, da * 3)) * dt * (S.kind === 2 ? .9 : S.kind === 1 ? 2.6 : 1.9);
    for (const v of U) if (v !== u && v.hp > 0) { const ex = u.x - v.x, ey = u.y - v.y, gap = v.side === u.side ? 12.5 : 8.5; if (ex < gap && ex > -gap && ey < gap && ey > -gap) { const q = Math.hypot(ex, ey) || .1; if (q < gap) { gx += ex / q * .8; gy += ey / q * .8; } } }
    const len = Math.hypot(gx, gy), sp = (S.speed[o.era] || S.speed) * (o.speed || 1) * (wood ? S.kind ? .45 : .75 : 1) * (form === 1 ? .4 : 1) * (goal ? 1 : .5) * (.55 + .45 * Math.cos(da)); if (len > .05) { const m = Math.max(1, len), nx = u.x + gx / m * sp * dt, ny = u.y + gy / m * sp * dt, up = rise(B, nx, ny) - h, k = up > 0 ? Math.max(.4, 1 - up / (sp * dt + .01) * 1.1) : 1; u.x = Math.max(6, Math.min(B.W - 6, u.x + (nx - u.x) * k)); u.y = Math.max(6, Math.min(B.H - 6, u.y + (ny - u.y) * k)); }
    u.go = goal ? 1 : 0; u.ch = goal && S.charge && !wood && form !== 1 ? Math.min(1, u.ch + dt * .45) : Math.max(0, u.ch - dt * .6);
    if ((u.cd -= dt * (B.ab[u.side].salvo ? 2 : 1)) > 0 || td > Math.max(reach, 11) || (form !== 1 && Math.abs(turn(Math.atan2(tg.x - u.x, u.y - tg.y) - u.a)) > .8)) continue;
    u.cd = S.rate * (.85 + Math.random() * .3); const near = td < 12;
    const strike = (v, k) => {
      const F = FIELD[v.k], f2 = B.form[v.side][v.k] || 0, w = B.sides[v.side], arc = f2 === 1 ? 0 : Math.abs(turn(Math.atan2(u.x - v.x, v.y - u.y) - v.a)), flank = arc > 2.2 ? (F.brace ? 1.35 : 1.9) : arc > 1.15 ? (F.brace ? 1.1 : 1.4) : 1, charge = near && S.charge && u.ch > .4 ? u.ch * S.charge : 0, brace = charge && (F.brace || f2 === 1) && arc < 2.2;
      let d = (S.dmg[o.era] || S.dmg) * o.dmg * k * u.n * (u.hp / u.max) ** .5 * flank * (F.kind === S.beats ? S.brace || S.kind === 1 ? 1.9 : 1.55 : 1) * (1 + .025 * Math.max(-10, Math.min(10, h - rise(B, v.x, v.y)))) * (u.side === B.def && !u.moved ? .97 : 1.03) * (B.ab[v.side].shield ? .5 : 1) * (form === 1 ? .65 : 1);
      if (!near) d *= (within_(B.woods, v) ? .6 : 1) * (f2 === 1 ? 1.4 : f2 === 2 || F.loose ? .65 : 1) * (w.en && v.side === B.def && !v.moved ? 1 - .35 * w.en : 1); else d *= f2 === 2 ? 1.35 : 1;
      if (charge) { u.ch = 0; if (brace) { u.hp -= u.max * .16 * charge; u.mo -= .2; } else { d *= 1 + 1.8 * charge; v.mo -= .2 * charge * flank / (F.nerve || 1); } }
      v.hp -= d; v.hit = 0; if (v.side === B.def) B.woke ??= B.t + 2; v.mo -= d / v.max * 1.15 * (flank > 1 ? 1.6 : 1) * (1 + (o.sap || 0)) / ((F.nerve || 1) * (w.nerve || 1)); v.arc = flank;
      if (v.hp <= 0) { if (!v.dead) { v.dead = 1; shaken(v, .08, 34); if (!quiet) B.fx.push({ boom: 3, x: v.x, y: v.y, side: v.side }); } } else if (v.mo <= 0 && !v.rout) { v.rout = 1; v.mo = 0; v.tg = null; shaken(v, .07, 34); if (!quiet) B.fx.push({ rout: 1, x: v.x, y: v.y, side: v.side }); }
    };
    strike(tg, 1); if (S.splash) for (const v of U) if (v !== tg && v.side !== u.side && v.hp > 0 && Math.hypot(v.x - tg.x, v.y - tg.y) < S.splash + 4) strike(v, .35);
    if (!quiet) B.fx.push({ x: u.x, y: u.y, x2: tg.x, y2: tg.y, k: u.k, side: u.side, near, a: u.a });
  }
  B.units = U.filter(u => u.hp > 0 && !u.gone); const n = [0, 0]; for (const u of B.units) if (!u.rout) n[u.side]++; if (!n[0] || !n[1] || B.t > FIELD_LIMIT) { B.won = !n[1] ? 0 : !n[0] ? 1 : B.def; B.over = outcome(B); }
}
function rally(B, side) { const p = B.ab[side]; if (p.rallyCd > 0) return false; p.rally = 2; p.rallyCd = 40; for (const u of B.units) if (u.side === side) { u.mo = Math.min(1, u.mo + .35); if (u.mo > .3) u.rout = 0; } return true; }
// The officer who is not you: when to hold, when to fire, what shape to stand in.
function captain(B, side) {
  const mine = B.units.filter(u => u.side === side), foes = B.units.filter(u => u.side !== side); if (!mine.length || !foes.length) return; if (mine.filter(u => u.mo < .4).length > mine.length * .35) rally(B, side); if (B.t < 5) return;
  const close = mine.filter(u => u.tg && Math.hypot(u.tg.x - u.x, u.tg.y - u.y) < 48).length; if (close > mine.length * .4) ability(B, side, 'salvo'); if (mine.filter(u => u.hit < 2).length > mine.length * .5) ability(B, side, 'shield');
  if (Math.floor(B.t) % 3) return; for (const k of [0, 4, 5]) { const l = mine.filter(u => u.k === k); if (l.length) B.form[side][k] = l.some(u => foes.some(v => FIELD[v.k].kind === 1 && Math.hypot(v.x - u.x, v.y - u.y) < 38)) ? 1 : foes.filter(v => FIELD[v.k].kind === 2).length > foes.length * .4 ? 2 : 0; }
}
if (typeof module !== 'undefined') module.exports = { battleReport, FIELD, FORMS, createField, rally, rise, createBattle, stepBattle, autoAbilities, outcome };

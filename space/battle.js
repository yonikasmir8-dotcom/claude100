// A fleet battle fought ship by ship, for offline players who take command. Side 0 is the player.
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
  if (B.over) return;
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
  const left = B.sides.map(() => [0, 0, 0, 0, 0, 0, 0]);
  for (const u of B.units) if (!u.drone) left[u.side][u.k] += B.z / SHIPS[u.k].pack;
  return left.map((l, i) => l.map((n, k) => Math.min(k < 6 ? B.sides[i].s[k] : B.sides[i].st || 0, n)));
}
function autoAbilities(B, side) {
  if (B.t < 5) return;
  if (B.units.some(u => u.side === side && !u.drone && u.hp < u.max * .6)) ability(B, side, 'shield');
  if (B.t > 7) ability(B, side, 'salvo');
}
if (typeof module !== 'undefined') module.exports = { createBattle, stepBattle, autoAbilities, outcome };

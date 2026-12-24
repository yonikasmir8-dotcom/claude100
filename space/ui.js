// The interface: menus, panels and orders. It reads the world and changes it only through act().
{
const $ = id => document.getElementById(id), KEY = 'type-three-1', esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const ICON = {
  fo: 'M12 21V9M12 12c-4 0-6-2-6-6 4 0 6 2 6 6zM12 15c4 0 6-2 6-6-4 0-6 2-6 6z', ma: 'M4 17l3-7h10l3 7zM9 10l1-4h4l1 4', cr: 'M12 3a9 9 0 100 18 9 9 0 000-18zM9 9.500h4a2 2 0 010 4.500H9.500M10 7v10', en: 'M13 3L5 14h6l-1 7 8-11h-6z', ex: 'M12 3l7 7-7 11L5 10zM5 10h14', inf: 'M5 20V8l7-4 7 4v12M9 20v-6h6v6', sci: 'M9 3h6M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3M7.500 15h9', pop: 'M12 11a4 4 0 100-8 4 4 0 000 8zM4 21c0-5 3-7 8-7s8 2 8 7',
  globe: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18', stars: 'M12 12m-2 0a2 2 0 104 0 2 2 0 10-4 0M4 15c-2-5 4-11 10-9M20 9c2 5-4 11-10 9', sword: 'M5 19l3-3M6 14l4 4M9 15L19 4l1 1L10 16', book: 'M12 6c-2-2-5-2-8-2v14c3 0 6 0 8 2 2-2 5-2 8-2V4c-3 0-6 0-8 2zM12 6v14', state: 'M3 10l9-6 9 6zM5 10v8M10 10v8M14 10v8M19 10v8M3 20h18', hands: 'M3 12l4-5 5 2 5-2 4 5-6 6-3-2-3 2z', menu: 'M4 7h16M4 12h16M4 17h16', pause: 'M8 5v14M16 5v14', find: 'M12 5v3M12 16v3M5 12h3M16 12h3M12 12h.01',
};
const icon = k => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k]}"/></svg>`;
const fmt = n => { const a = Math.abs(n); return a < 10 && a % 1 ? n.toFixed(1) : a < 1000 ? String(Math.round(n)) : a < 1e4 ? (n / 1e3).toFixed(1) + 'k' : a < 1e6 ? Math.round(n / 1e3) + 'k' : (n / 1e6).toFixed(1) + 'M'; };
const clock = s => s < 60 ? Math.ceil(s) + ' s' : Math.floor(s / 60) + ' min' + (s % 60 >= 30 && s < 600 ? ' 30 s' : '');
const store_ = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { return null; } };
const cost = (c, x) => `<span class="cost">${Object.entries(x).map(([k, n]) => `<span class="${c.r[k] < n ? 'no' : ''}">${icon(k)}${fmt(n)}</span>`).join('')}</span>`;
const bar = (k, cls = '') => `<div class="bar ${cls}"><i style="width:${Math.max(0, Math.min(1, k)) * 100}%"></i></div>`;
const swatch = c => `<i class="swatch" style="background:${FACTIONS[c.f].c}"></i>`;
const btn = (act, label, { cls = '', off, args = [], aria } = {}) => `<button class="${cls}" data-act="${act}" data-args="${esc(JSON.stringify(args))}" ${off ? 'disabled' : ''} ${aria ? `aria-label="${esc(aria)}"` : ''}>${label}</button>`;

let W = null, me = 0, net = null, speed = 1, acc = 0, tab = null, sel = { armies: [] }, battle = null, demo = null, lastMsg = 0, held = false, drawn = '', saved = 0, menuPage = 'main', linked = true, over = false, dismissed = new Set(), lastAge = 0;
const civ = () => W.civs[me], own = t => t && t.o === me;

// ---- Sound: a few synthesised voices and a slow pad that shifts with the ages ----
const Snd = (() => {
  let ac, out, on = store_('t3-sound') !== '0', pad, count = 0;
  const start = () => { if (ac || !on) return; try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; } out = ac.createGain(); out.gain.value = .5; const c = ac.createDynamicsCompressor(); out.connect(c); c.connect(ac.destination); chord(); };
  function chord() {
    if (!ac) return; const age = W ? civ()?.age || 0 : 0, root = 55 * 2 ** ([0, 3, -2, 5, 2, -4, 1, 3, 0, 5, 7][age] / 12), set = pick([[1, 1.5, 2, 2.4], [1, 1.5, 2.25, 3], [1, 1.334, 2, 2.667], [1, 1.2, 1.8, 2.4]]), t = ac.currentTime;
    if (on && !document.hidden) for (const [i, r] of set.entries()) { const o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter(), p = ac.createStereoPanner(); o.type = i ? 'triangle' : 'sawtooth'; o.frequency.value = root * r; o.detune.value = (Math.random() - .5) * 14; f.type = 'lowpass'; f.frequency.setValueAtTime(160, t); f.frequency.linearRampToValueAtTime(460 + age * 45, t + 6); f.frequency.linearRampToValueAtTime(160, t + 13); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(i ? .05 : .035, t + 5); g.gain.linearRampToValueAtTime(0, t + 13.5); p.pan.value = (i - 1.5) * .35; o.connect(f); f.connect(g); g.connect(p); p.connect(out); o.start(t); o.stop(t + 14); }
    clearTimeout(pad); pad = setTimeout(chord, 9000);
  }
  const tone = (type, f0, f1, d, v, delay = 0) => { const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(out); o.start(t); o.stop(t + d); };
  const hiss = (d, v, f) => { const n = ac.sampleRate * d, b = ac.createBuffer(1, n, ac.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2; const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; q.type = 'lowpass'; q.frequency.value = f; g.gain.value = v; s.connect(q); q.connect(g); g.connect(out); s.start(); };
  const voices = { tap: () => tone('sine', 520, 700, .06, .06), good: () => [523, 659, 784].forEach((f, i) => tone('triangle', f, f, .35, .09, i * .07)), bad: () => tone('sawtooth', 190, 90, .3, .07), age: () => [262, 330, 392, 523, 659, 784].forEach((f, i) => tone('triangle', f, f * 1.002, 1.8, .1, i * .13)), war: () => [98, 98, 147].forEach((f, i) => tone('sawtooth', f, f * .98, .5, .12, i * .22)), shot: () => { tone('square', 900, 200, .07, .02); hiss(.08, .05, 2400); }, beam: () => tone('sawtooth', 1400, 300, .2, .025), lance: () => { tone('sawtooth', 70, 900, .8, .1); hiss(.9, .2, 900); }, pop: () => hiss(.2, .1, 1400), boom: () => { hiss(.9, .35, 500); tone('sine', 90, 30, .7, .25); }, nuke: () => { hiss(3, .9, 260); tone('sine', 60, 20, 2.6, .5); } };
  addEventListener('pointerdown', start); addEventListener('keydown', start);
  return { play(k) { if (!ac || !on || count > 7) return; count++; setTimeout(() => count--, 120); voices[k]?.(); }, get on() { return on; }, toggle() { on = !on; store_('t3-sound', on ? '1' : '0'); if (ac) out.gain.value = on ? .5 : 0; else start(); } };
})();

// ---- Orders ----
async function act(name, ...args) {
  const e = net ? await net.send(name, args) : cmd(W, me, name, args);
  if (e) { toast(e, 'bad'); Snd.play('bad'); } else Snd.play(name === 'war' || name === 'strike' ? 'war' : 'tap');
  if (!net && W) census(W); refresh(); return e;
}
function toast(x, k = 'info', at, life = 6500) {
  const b = document.createElement('button'); b.className = k; b.textContent = x; const go = () => { b.remove(); if (typeof at === 'function') at(); else if (at && at.p !== undefined) focusOn(at.p, at.i); };
  b.onclick = go; $('toasts').append(b); while ($('toasts').children.length > (innerHeight < 700 ? 3 : 5)) $('toasts').firstChild.remove(); setTimeout(() => b.remove(), life);
}
function focusOn(p, i, d) { if (i === undefined) { GFX.galaxy(me); GFX.look(p, 34); pickNone(); sel.sys = p; tab = 'sys'; } else { GFX.planet(p, me); GFX.look(i, d || 12); pickNone(); sel.tile = i; tab = 'tile'; } refresh(); }
const pickNone = () => { sel = { armies: [] }; };
function open(t) { tab = tab === t ? null : t; if (!['tile', 'sys', 'army', 'fleet'].includes(tab)) pickNone(); $('body').scrollTop = 0; refresh(); }

// ---- Taps on the world ----
function tapped(r, how) {
  if (battle) { if (r.unit) order({ tg: r.unit }); else if (r.x !== undefined) { order({ x: r.x, y: r.y }); GFX.select({ mark: { ...r, t: 1 } }); } return; }
  if (!W || !$('start').hidden) return;
  if (GFX.at === 'planet') {
    const a = r.army && W.armies.find(x => x.id === r.army), mine = a && a.o === me;
    if (mine && !how.order) { const has = sel.armies.includes(a.id); sel = { armies: how.add ? has ? sel.armies.filter(x => x !== a.id) : [...sel.armies, a.id] : has && sel.armies.length === 1 ? [] : [a.id] }; tab = sel.armies.length ? 'army' : null; Snd.play('tap'); return refresh(); }
    const i = a ? a.at : r.tile;
    if (i === undefined) { pickNone(); tab = null; return refresh(); }
    if (sel.landing) { const f = sel.landing; sel.landing = null; return void act('land', f, i); }
    if (sel.armies.length) { sel.armies.forEach(id => act('move', id, i)); return; }
    if (how.order) return; sel = { armies: [], tile: sel.tile === i ? undefined : i }; tab = sel.tile === undefined ? null : 'tile';
  } else {
    if (r.fleet && !how.order) { sel = { armies: [], fleet: sel.fleet === r.fleet ? undefined : r.fleet }; tab = sel.fleet ? 'fleet' : null; Snd.play('tap'); return refresh(); }
    if (r.sys === undefined) { pickNone(); tab = null; return refresh(); }
    if (sel.fleet) return void act('fleet', sel.fleet, r.sys);
    sel = { armies: [], sys: r.sys }; tab = 'sys';
  }
  $('body').scrollTop = 0; refresh();
}

// ---- Panels. Each returns [title, html]. ----
const PANELS = {
  age() {
    const c = civ(), A = AGES[c.age], next = AGES[c.age + 1], n = techDone(c, c.age), w = WONDERS[c.age], watts = 6 + 10 * c.k;
    return [A.n, `<p>${A.t}</p><div class="facts"><span>Kardashev <b class="num">${c.k.toFixed(2)}</b></span><span>Power <b class="num">10<sup>${watts.toFixed(1)}</sup> W</b></span><span>Year <b>${year(c)}</b></span></div>
      ${ladder()}${next ? `<h3>To enter the ${next.n}</h3><div class="item"><div>Make ${n} of 4 discoveries of this age${bar(n / 4)}</div></div>${w.gate ? `<div class="item"><div>Complete ${w.n}${bar(c.won.includes(c.age) ? 1 : c.wo && c.wo.k === c.age ? c.wo.st / w.st : 0, 'gold')}</div>${btn('open', 'Wonders', { args: ['wonders'] })}</div>` : ''}
      ${btn('age', `Advance to the ${next.n} ${cost(c, ageCost(c))}`, { cls: 'go', off: !canAge(c) || !has(c, ageCost(c)) })}` : '<p>Finish the Galactic Loom to become a Type III civilisation.</p>' + btn('open', 'Go to wonders', { args: ['wonders'], cls: 'go' })}`];
  },
  stores() {
    const c = civ(), n = Math.round(10 * COST(c.age)), from = sel.from || 'fo', ks = ['fo', 'ma', 'cr', ...(c.age > 4 ? ['en'] : []), ...(c.age > 6 ? ['ex'] : [])];
    return ['Stores', `<p>Each store holds ${fmt(store(c))}. Every 30 seconds two dice are thrown, and territories with that number pay ten seconds of yield at once.${W.dice ? ` Last throw: <b>${W.dice.v}</b>.` : ''}</p>
      ${[...ks, 'inf', 'sci'].map(k => `<div class="item">${icon(k)}<div><h3>${k === 'sci' ? 'Knowledge' : RES[k]}</h3>${k === 'sci' ? '<small>Flows straight into research</small>' : bar(c.r[k] / store(c))}</div><b class="num">${k === 'sci' ? '' : fmt(c.r[k])}</b><small class="num" style="width:62px;text-align:right">${c.rate[k] < 0 ? '−' : '+'}${fmt(Math.abs(c.rate[k]))}/s</small></div>`).join('')}
      <h3>Exchange, ${rateOf(c)} for 1</h3><div class="tabs">${ks.map(k => `<button data-set="from" data-v="${k}" aria-pressed="${from === k}">Give ${RES[k].toLowerCase()}</button>`).join('')}</div>
      <div class="tiles">${ks.filter(k => k !== from).map(k => btn('trade', `${fmt(n * rateOf(c))} ${RES[from].toLowerCase()} for ${fmt(n)} ${RES[k].toLowerCase()}`, { args: [from, k], off: c.r[from] < n * rateOf(c) })).join('')}</div>`];
  },
  goal() { const c = civ(); return ['Goals', GOALS.map((g, i) => i < c.goal ? '' : `<div class="item"><div><h3 ${i === c.goal ? 'style="color:var(--gold)"' : ''}>${g.n}</h3><small>${g.t}</small>${i === c.goal ? bar(g.v(c.s) / g.need, 'gold') : ''}</div>${cost({ r: { fo: 1e9, ma: 1e9, cr: 1e9, en: 1e9, ex: 1e9, inf: 1e9 } }, scale(g.give, COST(c.age)))}</div>`).slice(0, c.goal + 6).join('') || '<p>Every goal is met. The rest is yours to write.</p>']; },
  tile() {
    const p = GFX.p, i = sel.tile, s = W.sys[p], t = s && s.tiles[i]; if (!t) return null;
    const c = civ(), o = W.civs[t.o], y = Object.entries(tileYield(o || c, o ? t : { ...t, l: 1, b: null })).map(([k, v]) => `<span>${k === 'sci' ? 'Knowledge' : RES[k]} <b class="num">+${v.toFixed(v < 1 ? 2 : 1)}/s</b></span>`).join(''), busy = c.s.jobs >= builders(c);
    const forces = W.armies.filter(a => a.p === p && a.at === i), who = t.o === WILD ? 'Unclaimed' : t.o === NATIVE ? 'Held by a free tribe' : t.o === me ? 'Yours' : o.n;
    let h = `<div class="facts"><span>${o ? swatch(o) + ' ' : ''}<b>${who}</b></span>${t.o >= 0 ? `<span>Level <b>${t.l}</b></span>` : ''}${t.o !== WILD ? `<span>Garrison <b class="num">${fmt(t.g)}</b></span>` : ''}<span>Lucky number <b>${t.k}</b></span></div><div class="facts">${y}</div>`;
    if (t.j) return [title(t), h + `<h3>${t.j.k === 'claim' ? 'Settlers arriving' : t.j.k === 'up' ? 'Growing to level ' + (t.l + 1) : 'Building: ' + shopName(t.j.b, t, W.civs[t.j.o].age)}</h3>${bar(t.j.p / t.j.d)}<small>${clock(Math.max(0, t.j.d - t.j.p))} left</small>`];
    if (own(t)) {
      if (t.l < MAXLVL) h += `<div class="item"><div><h3>Grow to level ${t.l + 1}</h3><small>More people, more yield, stronger walls</small>${cost(c, upCost(c, t))}</div>${btn('up', 'Grow', { args: [p, i], cls: 'go', off: busy || !has(c, upCost(c, t)), aria: 'Grow this territory' })}</div>`;
      if (t.b) h += `<div class="item"><div><h3>${shopName(t.b, t, c.age)}</h3><small>${BUILD[t.b].t}</small></div>${btn('raze', 'Clear', { args: [p, i], aria: 'Clear this building' })}</div>`;
      else h += `<h3>Build</h3><div class="tiles">${Object.keys(BUILD).filter(b => c.age >= (BUILD[b].age || 0)).map(b => `<button class="tile" data-act="build" data-args='${JSON.stringify([p, i, b])}' ${busy || !has(c, buildCost(c, b)) ? 'disabled' : ''}><h3>${shopName(b, t, c.age)}</h3><small>${BUILD[b].t}</small>${cost(c, buildCost(c, b))}</button>`).join('')}</div>`;
      if (busy) h += `<small>All ${builders(c)} builders are busy. New ones come with land, ages and discoveries.</small>`;
      h += btn('gov', c.gov.includes(p) ? 'Dismiss the governor of this world' : 'Appoint a governor to develop this world', { args: [p, !c.gov.includes(p)] });
    } else if (t.o === WILD) {
      const q = claimable(W, c, p, i); h += q.no ? `<p>${esc(q.no)}.</p>` : `${btn('claim', `${q.colony ? 'Found a colony' : 'Send settlers'} ${cost(c, claimCost(c, t, q.colony))}`, { args: [p, i], cls: 'go', off: busy || !has(c, claimCost(c, t, q.colony)) })}${busy ? `<small>All ${builders(c)} builders are busy.</small>` : ''}`;
    } else {
      h += `<p>${t.o === NATIVE ? 'Free tribes never attack. March an army stronger than the garrison here to win them over.' : W.st[me][t.o] === WAR ? 'You are at war. March an army here to take it.' : 'You are not at war with this people.'}</p>`;
      if (t.o >= 0) { const w = canStrike(W, c, p, i); if (W.st[me][t.o] === WAR && c.age >= 6) h += btn('strike', `Launch a strike ${cost(c, strikeCost(c))}`, { args: [p, i], cls: 'war', off: !!w }) + (w ? `<small>${esc(w)}.</small>` : ''); h += btn('open', 'Diplomacy', { args: ['powers'] }); }
    }
    for (const a of forces) h += `<div class="item">${swatch(W.civs[a.o])}<div><h3>${a.o === me ? 'Your army' : esc(W.civs[a.o].n)}</h3><small>${units(a)}. Strength ${fmt(armyPower(W, a))}</small></div>${a.o === me ? btn('pickArmy', 'Select', { args: [a.id] }) : ''}</div>`;
    return [title(t), h];
  },
  army() {
    const l = W.armies.filter(a => sel.armies.includes(a.id) && a.o === me); if (!l.length) return null;
    const f = W.fleets.find(f => f.o === me && !f.g && f.at === l[0].p && cargoCap(f) > sum(f.c)), all = W.armies.filter(a => a.o === me && a.p === l[0].p);
    return [l.length > 1 ? `${l.length} armies` : 'Army', `<p>Tap a territory to march there.</p>${l.map(a => `<div class="item"><div><h3>${units(a)}</h3><small>Strength ${fmt(armyPower(W, a) * (1 + mod(civ(), 'gdmg')))}. ${a.f ? 'In battle' : a.path.length ? 'Marching' : 'At rest'}</small></div></div>`).join('')}
      <div class="row">${l.length === 1 ? btn('split', 'Split in two', { args: [l[0].id], off: l[0].f || sum(l[0].u) < 2 }) : ''}${all.length > l.length ? btn('allArmies', `Select all ${all.length}`) : ''}${btn('done', 'Done')}</div>${f ? btn('load', 'Board the fleet in orbit', { args: [f.id, l[0].id], cls: 'go' }) : ''}`];
  },
  sys() {
    const p = sel.sys, s = W.sys[p]; if (!s) return null; const c = civ(), sees = c.seen.includes(p), fl = W.fleets.filter(f => f.at === p && !f.g), hold = {}; s.tiles.forEach(t => { if (t.o >= 0) hold[t.o] = (hold[t.o] || 0) + 1; }); const bat = batteries(W, p);
    if (!sees) return ['Uncharted star', '<p>Send a fleet to this star, or one beside it, to chart it.</p>'];
    return [s.n, `<div class="facts"><span><b>${BIOMES[s.b].n}</b></span><span>Territories <b>${s.tiles.length}</b></span>${s.an ? '<span><b style="color:var(--gold)">Something here is worth a survey</b></span>' : ''}</div>
      ${Object.entries(hold).sort((a, b) => b[1] - a[1]).map(([o, n]) => `<div class="item">${swatch(W.civs[o])}<div>${W.civs[o].n}</div><b>${n}</b></div>`).join('') || '<p>No one lives here yet. Bring a fleet and found a colony.</p>'}
      ${fl.map(f => `<div class="item">${f.o >= 0 ? swatch(W.civs[f.o]) : ''}<div><h3>${f.o < 0 ? 'Drifters' : W.civs[f.o].n}</h3><small>${ships(f)}. Strength ${fmt(fleetValue(f.s) * fleetTech(W, f.o))}</small></div>${f.o === me ? btn('pickFleet', 'Select', { args: [f.id] }) : ''}</div>`).join('')}${Object.keys(bat).length ? `<small>${sum(Object.values(bat))} orbital batteries.</small>` : ''}${btn('visit', 'Descend to this world', { args: [p], cls: 'go' })}`];
  },
  fleet() {
    const f = W.fleets.find(f => f.id === sel.fleet && f.o === me); if (!f) return null; const cap = cargoCap(f), n = sum(f.c), foe = fl(f).foes;
    return ['Fleet', `<p>Tap a star to set course.</p><div class="facts"><span>Strength <b>${fmt(fleetValue(f.s) * fleetTech(W, me))}</b></span><span>Troops <b>${Math.ceil(n)} of ${cap}</b></span><span>${f.path.length ? 'Bound for' : 'At'} <b>${W.sys[f.path[f.path.length - 1] ?? f.at].n}</b></span></div>
      <div class="tiles">${f.s.map((x, k) => x > 0 ? `<div class="tile"><img alt="" src="${GFX.thumb('s', k, 0, FACTIONS[civ().f].c)}"><h3>${Math.ceil(x)} ${SHIPS[k].n}${Math.ceil(x) > 1 ? 's' : ''}</h3></div>` : '').join('')}</div>
      ${f.f && !net && foe.length ? btn('command', 'Take command of this battle', { args: [f.at], cls: 'war' }) : ''}
      <div class="row">${btn('splitf', 'Split in two', { args: [f.id, f.s.map(x => Math.floor(x / 2))], off: f.g || f.f || sum(f.s.map(x => Math.floor(x / 2))) < 1 })}${btn('done', 'Done')}</div>
      ${!f.g ? `<div class="row">${n ? btn('landing', 'Land troops', { args: [f.at, f.id], cls: 'war' }) : ''}${btn('visit', 'View this world', { args: [f.at] })}</div>${cap > n ? W.armies.filter(a => a.o === me && a.p === f.at && !a.f).slice(0, 4).map(a => btn('load', `Load army: ${units(a)}`, { args: [f.id, a.id] })).join('') : ''}` : ''}`];
  },
  forces() {
    const c = civ(), tier = era(c.age), F = FACTIONS[c.f].c, yards = W.sys.map((s, p) => p).filter(p => W.sys[p].tiles.some(t => own(t) && t.b === 'yard')), at = yards.includes(sel.yard) ? sel.yard : yards[0], sub = sel.sub || 'land';
    const line = (l, x) => { const U = l.k === 'u' ? UNITS[l.i] : SHIPS[l.i]; return `<div class="item"><div><h3>${l.k === 'u' ? U.n[c.age] : U.n}${l.n < 0 ? ', repeating' : l.n > 1 ? ` ×${l.n}` : ''}</h3>${x > 2 ? '<small>Waiting</small>' : l.paid ? bar(l.p / U.s) : `<small>Waiting for ${Object.entries(l.k === 'u' ? unitCost(c, l.i) : shipCost(c, l.i)).filter(([k, n]) => c.r[k] < n).map(([k]) => RES[k].toLowerCase()).join(', ') || 'supplies'}</small>`}</div>${btn('cancel', 'Cancel', { args: [x] })}</div>`; };
    const row = (k, i) => { const U = k === 'u' ? UNITS[i] : SHIPS[i], x = k === 'u' ? unitCost(c, i) : shipCost(c, i), lock = k === 's' && c.age < (U.age || 7), full = c.q.length >= 8; return `<div class="item"><img alt="" src="${GFX.thumb(k, i, tier, F)}"><div><h3>${k === 'u' ? U.n[c.age] : U.n}</h3><small>${lock ? `Needs the ${AGES[U.age || 7].n}` : U.t}</small>${lock ? '' : cost(c, x)}</div><div style="flex:none;display:flex;gap:5px">${lock ? '' : [[1, '+1'], [5, '+5'], [-1, '∞']].map(([n, t]) => btn('train', t, { args: [k, i, n, ...(k === 's' ? [at] : [])], off: full || (k === 's' && at === undefined), aria: `Train ${n < 0 ? 'without end' : n}: ${k === 'u' ? U.n[c.age] : U.n}` })).join('')}</div></div>`; };
    return ['Forces', `<div class="tabs"><button data-set="sub" data-v="land" aria-pressed="${sub === 'land'}">Armies</button><button data-set="sub" data-v="space" aria-pressed="${sub === 'space'}">Fleets</button></div>
      ${c.q.length ? c.q.map(line).join('') : ''}${sub === 'land' ? [0, 1, 2].map(i => row('u', i)).join('') : (yards.length > 1 ? `<label>Build at<select data-pick="yard">${yards.map(p => `<option value="${p}" ${p === at ? 'selected' : ''}>${W.sys[p].n}</option>`).join('')}</select></label>` : yards.length ? '' : `<p>${c.age < 7 ? 'Ships need the Orbital Age and a launch complex.' : 'Build a launch complex in one of your territories first.'}</p>`) + [0, 1, 2, 3, 4, 5].map(i => row('s', i)).join('')}
      <h3>${sub === 'land' ? 'Armies in the field' : 'Fleets'}</h3>${sub === 'land' ? W.armies.filter(a => a.o === me).map(a => `<div class="item"><div><h3>${units(a)}</h3><small>${W.sys[a.p].n}. ${a.f ? 'In battle' : a.path.length ? 'Marching' : 'At rest'}</small></div>${btn('pickArmy', 'Find', { args: [a.id] })}</div>`).join('') || '<p>None yet. New units muster at your capital.</p>' : W.fleets.filter(f => f.o === me).map(f => `<div class="item"><div><h3>${ships(f)}</h3><small>${W.sys[f.at].n}. ${f.f ? 'In battle' : f.path.length ? 'Under way' : 'In orbit'}</small></div>${btn('pickFleet', 'Find', { args: [f.id] })}</div>`).join('') || '<p>None yet.</p>'}`];
  },
  research() {
    const c = civ(), cur = c.res && TECH[c.res], view = sel.view ?? c.age;
    return ['Research', `${cur ? `<div><h3>${cur.n}</h3><small>${fxText(cur.fx)}</small>${bar((c.pr[c.res] || 0) / (cur.cost * W.pace))}<small>${clock((cur.cost * W.pace - (c.pr[c.res] || 0)) / Math.max(.01, c.rate.sci))} left at ${fmt(c.rate.sci)} knowledge a second</small></div>` : '<p>Your thinkers are idle. Choose a discovery.</p>'}
      ${btn('auto', c.autoR ? 'Scholars choose for themselves: on' : 'Scholars choose for themselves: off', { args: [!c.autoR] })}
      <div class="tabs">${AGES.map((a, i) => `<button data-set="view" data-n="${i}" aria-pressed="${view === i}">${a.n.replace(' Age', '')}</button>`).join('')}</div>
      ${TRACKS.map((tr, k) => { const id = view + '-' + k, t = TECH[id], done = c.tech.includes(id); return `<div class="item"><div><h3>${t.n}</h3><small>${tr}. ${fxText(t.fx)}</small>${!done && c.pr[id] ? bar(c.pr[id] / (t.cost * W.pace)) : ''}</div>${done ? '<b>Known</b>' : btn('research', c.res === id ? 'Working' : view > c.age ? 'Later' : `${icon('sci')} ${fmt(t.cost * W.pace)}`, { args: [id], off: view > c.age || c.res === id, aria: 'Research ' + t.n })}</div>`; }).join('')}
      ${view === c.age && c.age < 10 ? `<p>${Math.min(4, techDone(c, c.age))} of 4 discoveries needed for the ${AGES[c.age + 1].n}.</p>${canAge(c) ? btn('open', 'Go to the next age', { args: ['age'], cls: 'go' }) : ''}` : ''}`];
  },
  state() {
    const c = civ();
    return ['State', `<div class="row">${btn('open', 'Wonders', { args: ['wonders'] })}${btn('open', 'Goals', { args: ['goal'] })}</div>${c.fo ? `<div><h3>${FOCUS[c.fo].n}</h3>${bar(c.fp / FOCUS_SEC, 'gold')}<small>${clock(FOCUS_SEC - c.fp)} left</small></div>` : '<p>Choose a national focus. Each takes a while and changes your people for good.</p>'}
      <div class="tree"><div>${Object.entries(FOCUS).map(([k, f]) => { const done = c.foc.includes(k), can = canFocus(c, k), x = (f.x || []).map(y => FOCUS[y].n); return `<button style="grid-column:${f.col + 1};grid-row:${f.row + 1}" class="${done ? 'done' : c.fo === k ? 'on can' : can ? 'can' : ''}" data-act="focus" data-args='["${k}"]' ${can && !done && c.fo !== k ? '' : 'disabled'}>${f.n}<small>${fxText(f.fx)}</small>${x.length && !done ? `<small>Rules out ${x.join()}</small>` : ''}</button>`; }).join('')}</div></div>
      <h3>Laws of the Congress</h3>${W.laws.map(l => `<div class="item"><div><h3>${LAWS[l.i].n}</h3><small>For everyone: ${fxText(LAWS[l.i].fx)}</small></div></div>`).join('') || '<p>None in force. The Congress first meets in the Industrial Age.</p>'}`, true];
  },
  wonders() {
    const c = civ();
    return ['Wonders', `${c.wo ? `<div><h3>${WONDERS[c.wo.k].n}</h3>${bar((c.wo.st + (c.wo.paid ? .5 : 0)) / WONDERS[c.wo.k].st, 'gold')}<small>Stage ${c.wo.st + 1} of ${WONDERS[c.wo.k].st}. ${c.wo.paid ? 'Work is under way' : 'Waiting for materials'}</small>${cost(c, wonderCost(c.wo.k))}</div>` : '<p>One wonder can rise at a time. Most can exist only once in the galaxy.</p>'}
      ${WONDERS.map((w, k) => { const no = canWonder(W, c, k); return `<div class="item"><div><h3>${w.n}</h3><small>${w.t || fxText(w.fx) + ', for good'}</small>${no && no !== 'Busy with another wonder' ? '' : `<small>${w.st} stages, each</small>${cost(c, wonderCost(k))}`}</div>${no ? `<small style="text-align:right;max-width:120px">${esc(no)}</small>` : btn('wonder', 'Begin', { args: [k], cls: 'go', aria: 'Begin ' + w.n })}</div>`; }).join('')}`];
  },
  powers() {
    const c = civ(), v = W.vote, spend = Math.floor(c.r.inf * (sel.amt ?? .5));
    return ['Powers', `${v ? `<div class="tile"><h3>Congress votes: ${LAWS[v.i].n}</h3><small>For everyone: ${fxText(LAWS[v.i].fx)}. ${clock(Math.max(0, v.till - W.t))} left.</small>${c.age < 5 ? '<small>You gain a seat in the Industrial Age.</small>' : v.v[me] ? `<small>You voted ${v.v[me][0] ? 'for' : 'against'} it.</small>` : `<label>Influence to spend: ${spend}<input type="range" id="amt" min="0" max="1" step=".25" value="${sel.amt ?? .5}" data-amt></label><div class="row">${btn('vote', 'Vote for', { args: [true, spend], cls: 'go' })}${btn('vote', 'Vote against', { args: [false, spend], cls: 'war' })}</div>`}</div>` : ''}
      ${[...W.civs].sort((a, b) => b.k - a.k).map(d => {
        const st = d.i === me ? 'You' : d.dead ? 'Fallen' : !met(W, me, d.i) ? 'Beyond reach' : ['At peace', 'At war', 'Pact', 'Allied'][W.st[me][d.i]], h = met(W, me, d.i), op = W.op[d.i][me], ratio = d.dead ? 0 : might(d) / (might(c) + 1), s = W.st[me][d.i];
        const chance = k => d.ai ? ` (${regard(W, d.i, me, k) > 0 ? 'likely' : 'unlikely'})` : '';
        return `<div class="item" style="align-items:start;${d.dead ? 'opacity:.5' : ''}"><span style="padding-top:3px">${swatch(d)}</span><div class="gap" style="gap:6px"><div><h3>${d.n}${d.who && d.i !== me ? ` · ${esc(d.who)}` : ''}</h3><small>${st}. ${AGES[d.age].n}, Kardashev ${d.k.toFixed(2)}, ${d.s.tiles} ${d.s.tiles === 1 ? 'territory' : 'territories'}${h ? `. ${ratio > 1.4 ? 'Far stronger than you' : ratio > 1.05 ? 'Stronger than you' : ratio > .75 ? 'Your equal' : 'Weaker than you'}${d.ai ? `, ${op > 25 ? 'friendly' : op > -10 ? 'neutral' : op > -40 ? 'wary' : 'hostile'}` : ''}` : ''}${d.wo && d.wo.k === 10 ? '. <b style="color:var(--hot)">Building the Galactic Loom</b>' : ''}</small></div>
        ${h ? `<div class="row" style="flex-wrap:wrap">${s === WAR ? btn('offer', 'Offer peace' + chance('peace'), { args: [d.i, 'peace'], cls: 'go' }) : `${s === 0 ? btn('offer', 'Offer a pact' + chance('pact'), { args: [d.i, 'pact'] }) : s === 2 ? btn('offer', 'Offer an alliance' + chance('ally'), { args: [d.i, 'ally'] }) : ''}${btn('gift', `Gift ${fmt(30 * COST(c.age))} wealth`, { args: [d.i], off: c.r.cr < 30 * COST(c.age) })}${btn('askWar', W.truce[me][d.i] > W.t ? `Truce, ${clock(W.truce[me][d.i] - W.t)}` : 'Declare war', { args: [d.i], cls: 'war', off: W.truce[me][d.i] > W.t })}`}</div>` : ''}</div></div>`;
      }).join('')}`];
  },
  menu() {
    return ['Menu', `${net ? `<div class="tile"><h3>Room ${esc(net.code)}</h3><small>Friends join with this code from the start screen and take over a people. ${linked ? 'Connected.' : 'Reconnecting…'}</small></div>` : '<small>Your world is saved in this browser as you play.</small>'}
      ${btn('help', 'How to play')}${btn('sound', `Sound: ${Snd.on ? 'on' : 'off'}`)}${btn('quality', `Graphics: ${GFX.high ? 'high' : 'fast'}`)}${document.documentElement.requestFullscreen ? btn('full', 'Full screen') : ''}${btn('leave', net ? 'Leave this room' : 'Save and leave', { cls: 'war' })}`];
  },
};
const fl = f => ({ mine: W.fleets.filter(g => g.at === f.at && g.o === f.o && !g.g), foes: W.fleets.filter(g => g.at === f.at && !g.g && hostile(W, g.o, f.o)) });
const title = t => t.b ? shopName(t.b, t, (W.civs[t.o] || civ()).age) : TERR[t.t].n;
const units = a => a.u.map((n, k) => n > 0 ? `${Math.ceil(n)} ${UNITS[k].n[W.civs[a.o].age].toLowerCase()}` : '').filter(Boolean).join(', ');
const ships = f => f.s.map((n, k) => n > 0 ? `${Math.ceil(n)} ${SHIPS[k].n.toLowerCase()}${Math.ceil(n) > 1 ? 's' : ''}` : '').filter(Boolean).join(', ');
const year = c => { const a = AGES[c.age], b = AGES[c.age + 1] || { yr: 1e6, k: 3 }, y = Math.round(a.yr + (b.yr - a.yr) * Math.min(1, Math.max(0, (c.k - a.k) / (b.k - a.k)))); return y < 0 ? `${(-y).toLocaleString('en')} BCE` : `${y.toLocaleString('en')} CE`; };
const ladder = () => { const x = k => Math.min(100, k / 3 * 100); return `<div style="position:relative;height:${30 + 8 + 26}px;margin:4px 0"><div class="bar gold" style="position:absolute;top:30px;left:0;right:0;height:8px"><i style="width:${x(civ().k)}%"></i></div>${W.civs.filter(c => !c.dead).map(c => `<i class="swatch" title="${c.n}" style="position:absolute;top:${c.i === me ? 8 : 14}px;left:calc(${x(c.k)}% - ${x(c.k) / 100 * 13}px);background:${FACTIONS[c.f].c};${c.i === me ? 'outline:2px solid var(--ink)' : ''}"></i>`).join('')}${[1, 2, 3].map(k => `<small style="position:absolute;top:42px;${k === 3 ? 'right:0' : `left:${x(k)}%;transform:translateX(-50%)`}">Type ${'I'.repeat(k)}</small>`).join('')}</div>`; };

// ---- Refresh ----
function set(el, h) { if (el._h !== h) { el._h = h; el.innerHTML = h; return true; } }
function refresh() {
  if (!W || battle || !$('start').hidden) return; const c = civ(); if (!c || !c.s) return;
  document.documentElement.style.setProperty('--me', FACTIONS[c.f].c);
  const n = Math.min(4, techDone(c, c.age));
  set($('age'), `<span style="width:min(168px,40vw)"><b>${AGES[c.age].n}</b>${bar(n / 4, canAge(c) ? 'gold' : '')}</span><small class="num">${year(c)}<br>K ${c.k.toFixed(2)}</small>`);
  if (!held) set($('clock'), net ? '' : [[0, icon('pause')], [1, '1x'], [3, '3x'], [8, '8x']].map(([v, l]) => `<button data-speed="${v}" aria-pressed="${speed === v}" aria-label="${v ? `Speed ${v}` : 'Pause'}">${l}</button>`).join(''));
  const cell = (k, v, r) => `<span class="${r < 0 && v < -r * 30 ? 'low' : ''}">${icon(k)}<b class="num">${v === null ? '+' + fmt(r) : fmt(v)}</b><span class="num">${v === null ? 'a sec' : (r < 0 ? '−' : '+') + fmt(Math.abs(r))}</span></span>`;
  set($('res'), cell('pop', c.pop, 0).replace('+0', `of ${fmt(c.s.cap)}`) + ['fo', 'ma', 'cr'].map(k => cell(k, c.r[k], c.rate[k])).join('') + (c.age > 4 ? cell('en', c.r.en, c.rate.en) : '') + (c.age > 6 ? cell('ex', c.r.ex, c.rate.ex) : '') + cell('inf', c.r.inf, c.rate.inf) + cell('sci', null, c.rate.sci)); $('res').style.gridTemplateColumns = `repeat(${6 + (c.age > 4) + (c.age > 6)},minmax(0,1fr))`;
  const g = GOALS[c.goal]; $('goal').hidden = !g || c.dead || (tab && innerWidth < 900); if (g) set($('goal'), `<b>${g.n}.</b> ${g.t}${g.need > 1 ? ` <span class="num">(${fmt(Math.min(g.need, g.v(c.s)))} of ${fmt(g.need)})</span>` : ''}`);
  const space = GFX.at === 'galaxy';
  if (!held) set($('nav'), [['view', space ? 'globe' : 'stars', space ? 'World' : 'Galaxy'], ['forces', 'sword', 'Forces'], ['research', 'book', 'Research'], ['state', 'state', 'State'], ['powers', 'hands', 'Powers'], ['menu', 'menu', 'Menu']].map(([t, i, l]) => `<button data-tab="${t}" aria-pressed="${tab === t}" class="${(t === 'research' && !c.res) || (t === 'state' && !c.fo && Object.keys(FOCUS).some(f => canFocus(c, f))) || (t === 'powers' && W.vote && c.age > 4 && !W.vote.v[me]) ? 'dot' : ''}">${icon(i)}${l}</button>`).join(''));
  GFX.select({ tile: sel.tile, armies: sel.armies, sys: sel.sys, fleet: sel.fleet });
  if (held) return; const p = tab && PANELS[tab] ? PANELS[tab]() : null; if (tab && !p) { tab = null; pickNone(); }
  const was = $('panel').hidden; $('panel').hidden = !p; if (p) { const f = document.activeElement, id = f && $('body').contains(f) ? [f.dataset.act, f.dataset.args, f.id] : null, y = $('body').scrollTop, sx = [...$('body').querySelectorAll('.tabs,.tree')].map(e => e.scrollLeft); set($('title'), p[0]); if (set($('body'), `<div class="gap">${p[1]}</div>`)) { $('body').scrollTop = y; if (drawn === tab) $('body').querySelectorAll('.tabs,.tree').forEach((e, i) => e.scrollLeft = sx[i] || 0); if (id) [...$('body').querySelectorAll('button,input')].find(b => (id[2] && b.id === id[2]) || (id[0] && b.dataset.act === id[0] && b.dataset.args === id[1]))?.focus({ preventScroll: true }); } if (drawn !== tab) { const on = $('body').querySelector('.tabs [aria-pressed=true]'); if (on) on.parentElement.scrollLeft = on.offsetLeft - 90; } $('panel').classList.toggle('wide', !!p[2]); }
  drawn = tab; if (was !== !p || !p) insets(); else insets();
}
function insets() { const wide = innerWidth >= 900, h = $('panel').hidden ? 0 : $('panel').offsetHeight; GFX.inset(wide ? { b: 0, r: h ? 400 : 0, t: 60 } : { b: h + 58, r: 0, t: 96 }); }

// ---- Things that happen ----
function news() {
  const c = civ(); if (!c) return; for (const m of c.msg) if (m.id > lastMsg) { lastMsg = m.id; if (W.t < 1 && m.k === 'info') continue; toast(m.x, m.k, m.p !== undefined ? m : null); if (m.k !== 'info') Snd.play(m.x.includes('declared war') ? 'war' : m.k === 'good' ? 'good' : 'bad'); }
  if (c.age > lastAge) { lastAge = c.age; document.getElementById('banner')?.remove(); const b = document.createElement('div'); b.id = 'banner'; b.innerHTML = `<h1>${AGES[c.age].n}</h1><p>${AGES[c.age].t}</p>`; document.body.append(b); setTimeout(() => b.remove(), 5000); Snd.play('age'); if (GFX.at === 'planet' && c.home === GFX.p) GFX.look(c.cap, 15); }
  const ask_ = $('dlg').open; if (!ask_ && c.ev && !dismissed.has('e' + c.ev.till)) { dismissed.add('e' + c.ev.till); const e = EVENTS[c.ev.i]; toast(e.n + ': your people need an answer', 'act', () => eventCard(c.ev), 85000); }
  for (const o of c.offers) { const k = o.f + o.k + o.till; if (dismissed.has(k)) continue; dismissed.add(k); toast(`${W.civs[o.f].n} offers ${o.k === 'peace' ? 'peace' : o.k === 'pact' ? 'a pact' : 'an alliance'}`, 'act', () => offerCard(o), 55000); }
  if (!net) for (const f of W.fleets) if (f.o === me && f.f && !dismissed.has('b' + f.at + (W.t / 90 | 0)) && fl(f).foes.length) { dismissed.add('b' + f.at + (W.t / 90 | 0)); toast(`Fleet battle at ${W.sys[f.at].n}. Take command`, 'act', () => command(f.at), 20000); }
  if (c.dead && !over) { over = true; end(false, 'Your last city has fallen. History will remember the name, perhaps.'); }
  if (W.over && !over) { over = true; const w = W.civs[W.over.c]; end(W.over.c === me, W.over.k === 'loom' ? `${w.n} bound the light of every sun and became a Type III civilisation.` : `${w.n} is the only people left under the stars.`); }
}
function dialog(html) { const d = $('dlg'); if (d.open) d.close(); d.innerHTML = `<div class="gap">${html}</div>`; d.showModal(); return new Promise(done => { d.oncancel = () => done(null); d.onclick = e => { const b = e.target.closest('[data-v]'); if (b) { d.close(); done(b.dataset.v); } }; }); }
async function eventCard(ev) { if (!ev || !civ().ev) return; const e = EVENTS[ev.i], k = COST(civ().age), v = await dialog(`<h2>${e.n}</h2><p>${e.t}</p>${e.o.map((o, i) => `<button data-v="${i}">${o[0]}<small>${[...Object.entries(o[1]).map(([r, n]) => `${n < 0 ? '−' : '+'}${fmt(Math.abs(n * k))} ${RES[r].toLowerCase()}`), ...(o[2] ? [fxText(o[2]) + ' for a while'] : [])].join(', ') || 'Nothing changes'}</small></button>`).join('')}`); if (v !== null) act('event', +v); }
async function offerCard(o) { const i = civ().offers.findIndex(x => x.f === o.f && x.k === o.k); if (i < 0) return; const d = W.civs[o.f], v = await dialog(`<h2>${d.n}</h2><p>${o.k === 'peace' ? 'They ask to end the war. Every territory stays with whoever holds it now.' : o.k === 'pact' ? 'They offer a pact. Your armies may cross each other’s land.' : 'They offer an alliance. Whoever attacks one of you is at war with both.'}</p><div class="row"><button class="go" data-v="1">Accept</button><button data-v="0">Refuse</button></div>`), j = civ().offers.findIndex(x => x.f === o.f && x.k === o.k); if (v !== null && j >= 0) act('answer', j, v === '1'); }
async function end(won, text) { Snd.play(won ? 'age' : 'war'); if (!net) store_(KEY, null); const c = civ(), v = await dialog(`<h2>${won ? 'Type III' : 'The end of an age'}</h2><p>${esc(text)}</p><div class="facts"><span>Reached <b>${AGES[c.age].n}</b></span><span>Kardashev <b>${c.k.toFixed(2)}</b></span><span>Territories <b>${c.s.tiles}</b></span><span>Discoveries <b>${c.tech.length}</b></span><span>Wonders <b>${c.won.length}</b></span><span>Lands taken <b>${c.conq}</b></span></div><button class="go" data-v="1">Return to the start</button><button data-v="0">Keep looking around</button>`); if (v === '1') leave(); }
const help = () => dialog(`<h2>How to play</h2><p><b>Grow.</b> Tap a territory beside yours and send settlers. Build farms on plains, mines on mountains, and places of learning anywhere. Tap your stores at the top to see income and trade.</p><p><b>Discover.</b> Four discoveries open each new age. There are eleven, from stone to the galaxy.</p><p><b>Fight.</b> Train units in Forces. Tap an army, then a territory, to march. Infantry beat riders and armour, armour beats ranged, ranged beats infantry. Rival land needs a declaration of war first, under Powers.</p><p><b>Leave.</b> In the Orbital Age, build a launch complex and ships. Zoom all the way out to see the galaxy. A fleet in clear orbit can found colonies and land armies.</p><p><b>Win.</b> Build the Orbital Ring, the Dyson Swarm and finally the Galactic Loom, or be the last people standing.</p><p>On a computer: drag to turn, scroll to zoom, WASD to move, Q and E to rotate, Shift-drag to select armies, right-click to give orders, Space to pause.</p><button class="go" data-v="1">Close</button>`);

// ---- Commanded fleet battles ----
let group = -1, quick = 1;
function command(p) {
  const f = W.fleets.find(f => f.at === p && f.o === me && f.f); if (!f || battle) return; const { mine, foes } = fl(f); if (!foes.length) return toast('That battle is over.', 'info');
  const add = l => l.reduce((a, f) => a.map((n, k) => n + f.s[k]), [0, 0, 0, 0, 0, 0]), bat = batteries(W, p), o = foes[0].o, side = (i, s, st, c) => ({ o: i, s, st, c, dmg: fleetTech(W, i) * (1 + (i < 0 ? 0 : mod(W.civs[i], 'dmg'))), hp: fleetTech(W, i) * (1 + (i < 0 ? 0 : mod(W.civs[i], 'hp'))), speed: 1 + (i < 0 ? 0 : mod(W.civs[i], 'speed') * .4) });
  battle = createBattle([side(me, add(mine), bat[me] || 0, FACTIONS[civ().f].c), side(o, add(foes), sum(Object.entries(bat).filter(([i]) => hostile(W, +i, me)).map(x => x[1])), o < 0 ? '#ff9a7a' : FACTIONS[W.civs[o].f].c)]);
  Object.assign(battle, { p, biome: W.sys[p].b, mine, foes, wait: 0 }); group = -1; $('hud').hidden = true; $('fight').hidden = $('score').hidden = false; $('meN').textContent = 'You'; $('foeN').textContent = o < 0 ? 'Drifters' : W.civs[o].n; $('meB').style.background = battle.sides[0].c; $('foeB').style.background = battle.sides[1].c;
  const kinds = [0, 1, 2, 3, 4, 5].filter(k => battle.units.some(u => u.side === 0 && u.k === k)); $('groups').innerHTML = [-1, ...kinds].map(k => `<button data-g="${k}" aria-pressed="${k < 0}">${k < 0 ? 'All' : SHIPS[k].n + 's'}</button>`).join(''); GFX.battle(battle); GFX.select({ mark: null }); GFX.inset({ b: 176, r: 0, t: 50 }); Snd.play('war');
}
const order = o => { for (let k = 0; k < 6; k++) if (group < 0 || group === k) battle.orders[0][k] = o; };
function fightFrame(dt) {
  const B = battle; for (let i = 0; i < quick && !B.over; i++) { autoAbilities(B, 1); stepBattle(B, Math.min(.05, dt)); }
  const hp = [0, 0]; for (const u of B.units) if (!u.drone) hp[u.side] += u.hp; $('meB').style.width = hp[0] / B.start[0] * 100 + '%'; $('foeB').style.width = hp[1] / B.start[1] * 100 + '%'; $('left').textContent = clock(Math.max(0, BATTLE_LIMIT - B.t));
  for (const a of ['salvo', 'shield']) { const v = B.ab[0][a + 'Cd']; $(a).disabled = v > 0; $(a).lastChild.style.transform = `scaleX(${v / 20})`; }
  if (B.over && (B.wait += dt) > 2) finishBattle();
}
function finishBattle(fled) {
  const B = battle; battle = null; for (const [i, l] of [[0, B.mine], [1, B.foes]]) for (let k = 0; k < 6; k++) { const had = B.sides[i].s[k], q = had ? Math.min(1, B.over[i][k] / had) * (fled && !i ? .9 : 1) : 0; for (const f of l) f.s[k] *= q; }
  // Stations lost in the fight are gone from the ground too.
  for (const [i, test] of [[0, t => t.o === me], [1, t => t.o >= 0 && hostile(W, t.o, me)]]) { let lost = Math.round((B.sides[i].st || 0) - B.over[i][6]); for (const t of W.sys[B.p].tiles) if (lost > 0 && t.b === 'battery' && !t.j && test(t)) { t.b = null; lost--; } }
  const alive = i => sum((i ? B.foes : B.mine).map(f => sum(f.s))); if (fled) for (const f of B.mine) { const to = W.sys[f.at].links.find(j => W.sys[j].o === me) ?? W.sys[f.at].links[0]; cmd(W, me, 'fleet', [f.id, to]); }
  const lost = Math.round(B.sides[0].s.reduce((a, n, k) => a + (Math.ceil(n) - Math.ceil(B.mine.reduce((x, f) => x + f.s[k], 0))), 0)); toast(fled ? 'Your fleet withdraws.' : alive(1) < .2 ? `Victory at ${W.sys[B.p].n}. Ships lost: ${lost}.` : alive(0) < .2 ? `Defeat at ${W.sys[B.p].n}.` : `Neither side breaks at ${W.sys[B.p].n}.`, alive(1) < .2 ? 'good' : 'bad');
  $('hud').hidden = false; $('fight').hidden = $('score').hidden = true; GFX.galaxy(me); GFX.look(B.p, 34); census(W); refresh();
}
$('groups').onclick = e => { const b = e.target.closest('button'); if (!b) return; group = +b.dataset.g; for (const x of $('groups').children) x.setAttribute('aria-pressed', x === b); };
$('salvo').onclick = () => ability(battle, 0, 'salvo'); $('shield').onclick = () => ability(battle, 0, 'shield'); $('free').onclick = () => order(null);
$('fast').onclick = () => { quick = quick === 1 ? 2 : 1; $('fast').textContent = `Speed ${quick}x`; $('fast').setAttribute('aria-pressed', quick === 2); };
$('finish').onclick = () => { const B = battle; if (!B || B.over) return; while (!B.over) { autoAbilities(B, 0); autoAbilities(B, 1); stepBattle(B, 1 / 12, true); } B.wait = 1.2; };
$('flee').onclick = () => { if (!battle || battle.over) return; battle.over = outcome(battle); finishBattle(true); };

// ---- Clicks ----
const LOCAL = {
  open: t => open(t), done: () => { pickNone(); tab = null; refresh(); }, help, sound: () => { Snd.toggle(); refresh(); }, quality: () => { GFX.quality(!GFX.high); store_('t3-fast', GFX.high ? null : '1'); refresh(); }, full: () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => toast('Full screen is not available here.', 'bad')); }, leave: () => leave(),
  pickArmy: id => { const a = W.armies.find(a => a.id === id); if (!a) return; GFX.planet(a.p, me); GFX.look(a.at, 12); sel = { armies: [id] }; tab = 'army'; refresh(); }, allArmies: () => { const p = GFX.p; sel.armies = W.armies.filter(a => a.o === me && a.p === p).map(a => a.id); refresh(); },
  pickFleet: id => { const f = W.fleets.find(f => f.id === id); if (!f) return; GFX.galaxy(me); GFX.look(f.at, 40); sel = { armies: [], fleet: id }; tab = 'fleet'; refresh(); }, visit: p => { GFX.planet(p, me); const i = W.sys[p].tiles.findIndex(t => own(t)); GFX.look(Math.max(0, i), 24); pickNone(); tab = null; refresh(); },
  landing: (p, id) => { GFX.planet(p, me); GFX.look(0, 24); sel = { armies: [], landing: id }; tab = null; toast('Tap the territory to land in.', 'info'); refresh(); }, command,
  askWar: async d => { if (await dialog(`<h2>War with ${W.civs[d].n}?</h2><p>Their allies will join them, and others will trust you less. There is no truce for the first blow.</p><div class="row"><button class="war" data-v="1">Declare war</button><button data-v="">Hold</button></div>`)) act('war', d); },
};
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  if (b.dataset.act) { const a = JSON.parse(b.dataset.args || '[]'), n = b.dataset.act; LOCAL[n] ? LOCAL[n](...a) : act(n, ...a); }
  else if (b.dataset.tab === 'view') { pickNone(); tab = null; const c = civ(); if (GFX.at === 'planet') { const p = GFX.p; GFX.galaxy(me); GFX.look(p, 95); } else { GFX.planet(c.home, me); GFX.look(c.cap, 22); } refresh(); }
  else if (b.dataset.tab) open(b.dataset.tab); else if (b.dataset.speed) { speed = +b.dataset.speed; refresh(); }
  else if (b.dataset.set) { sel[b.dataset.set] = b.dataset.n !== undefined ? +b.dataset.n : b.dataset.v; refresh(); } else if (b.id === 'shut') { tab = null; pickNone(); refresh(); }
});
document.addEventListener('change', e => { if (e.target.dataset.pick) { sel[e.target.dataset.pick] = +e.target.value; refresh(); } if ('amt' in e.target.dataset) { sel.amt = +e.target.value; refresh(); } });
// Panels never redraw under a pressed finger, or the press would be lost.
$('hud').addEventListener('pointerdown', () => held = true); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { if (held) setTimeout(() => { held = false; }, 0); });
addEventListener('keydown', e => {
  if (e.target.closest('input,select,dialog[open]') || !W || !$('start').hidden) return; const k = e.key.toLowerCase();
  if (k === ' ' && !e.target.closest('button')) { e.preventDefault(); if (!net) { speed = speed ? 0 : 1; refresh(); } } else if (k === 'escape') { pickNone(); tab = null; refresh(); } else if (k === '+' || k === '=') GFX.zoom(.85); else if (k === '-') GFX.zoom(1.18);
  else if (k === 'tab' || battle) return; else { const t = { f: 'forces', r: 'research', t: 'state', p: 'powers', m: 'menu' }[k]; if (t) open(t); }
});

// ---- The start screen ----
let choice = { f: 0, diff: 1, size: 40, pace: 1.5, speed: 1 }, lobby = null, served = false;
function menu(page = menuPage, err = '') {
  menuPage = page; const s = load(), seg = (k, l) => `<div class="seg" role="group">${l.map(([v, n]) => `<button data-pickv="${k}" data-x="${v}" aria-pressed="${choice[k] === v}">${n}</button>`).join('')}</div>`, people = `<div class="people">${FACTIONS.map((f, i) => `<button data-pickv="f" data-x="${i}" aria-pressed="${choice.f === i}"><h3><i class="swatch" style="background:${f.c}"></i>${f.n}</h3><small>${f.t}</small><small style="color:${f.c}">${fxText(f.fx)}</small></button>`).join('')}</div>`;
  const setup = `${people}${seg('diff', [[.7, 'Gentle'], [1, 'Fair'], [1.35, 'Ruthless']])}${seg('size', [[24, '24 stars'], [40, '40 stars'], [80, '80 stars']])}${seg('pace', [[.5, 'Swift, 1 hour'], [1.5, 'Full, 3 hours'], [4, 'Epic, 6 or more']])}`;
  const x = $('menu').querySelector('.people')?.scrollLeft || 0, keep = $('menu').querySelector('#name')?.value ?? store_('t3-name') ?? '', code = $('menu').querySelector('#code')?.value ?? '';
  $('menu').innerHTML = { main: `<p class="lead">Plant the first seed. Outlast stone, steam and the atom. Then take the sun apart.</p>${s ? `<button class="go" data-go="continue">Continue: ${AGES[s.civs[0].age].n}, ${FACTIONS[s.civs[0].f].n}</button>` : ''}<button class="${s ? '' : 'go'}" data-go="new">New world</button><button data-go="online">Play online</button><button class="plain" data-go="help">How to play</button>`,
    new: `<p class="lead">Choose your people.</p>${setup}${s ? '<small>This replaces your saved world.</small>' : ''}<div class="row"><button data-go="main">Back</button><button class="go" data-go="begin">Begin</button></div>`,
    online: `${served || lobby ? `<label>Your name<input id="name" maxlength="18" autocomplete="nickname" value="${esc(keep)}"></label><label>Room code<input id="code" maxlength="5" autocapitalize="characters" autocomplete="off" value="${esc(code)}"></label><div class="row"><button class="go" data-go="join">Join a friend’s world</button></div><button data-go="host">Open a new world</button><small>${served ? 'The world runs on this server and keeps going while you are away for a moment.' : 'The world runs on the host’s device and closes when they leave. Everyone needs this page open.'}</small>` : '<p>Online play needs a server or a shared page. From the project folder, run <b>node space/server.js</b> and open the address it prints.</p>'}<button class="plain" data-go="main">Back</button>`,
    host: `<p class="lead">Choose your people. Friends can join at any time and take over a rival.</p>${setup}${served ? seg('speed', [[1, 'Speed 1x'], [2, 'Speed 2x'], [4, 'Speed 4x']]) : ''}<div class="row"><button data-go="online">Back</button><button class="go" data-go="open">Open world</button></div>` }[page] + `<p id="err" role="alert">${esc(err)}</p>`;
  const l = $('menu').querySelector('.people'); if (l) l.scrollLeft = x;
}
const load = () => { try { const w = JSON.parse(store_(KEY)); return w && w.v === 1 && !w.over && !w.civs[0].dead ? w : null; } catch { return null; } };
const save = () => { if (W && !net && !battle && !over && $('start').hidden) store_(KEY, JSON.stringify(W)); };
const wire = { world(w) { const first = !W; W = w; if (first) return; GFX.world(W); }, link(ok) { if (linked !== ok) { linked = ok; toast(ok ? 'Connected again.' : 'Connection lost. Trying again…', ok ? 'good' : 'bad'); } }, ended(t) { if (net) { leave(); menu('online', t); } } };
$('menu').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return; if (b.dataset.pickv) { choice[b.dataset.pickv] = +b.dataset.x; return menu(); }
  const go = b.dataset.go, name = $('name')?.value.trim() || store_('t3-name') || 'Player'; if ($('name')) store_('t3-name', name);
  if (go === 'help') return help(); if (go === 'continue') return enter(load(), 0); if (go === 'begin') return enter(newWorld({ seats: [{ n: 'You', f: choice.f }], diff: choice.diff, size: choice.size, pace: choice.pace }), 0, true);
  if (go === 'open' || go === 'join') {
    const code = ($('code')?.value || '').trim().toUpperCase(); if (go === 'join' && !/^[A-Z]{5}$/.test(code)) return menu('online', 'Enter the five letters of the room code.');
    $('menu').querySelectorAll('button').forEach(x => x.disabled = true); $('err').textContent = 'Connecting…';
    try {
      W = null; if (served) { const n = await joinServer({ code: go === 'join' ? code : undefined, name, make: go === 'open' ? choice : {} }, wire); const w = await new Promise((ok, no) => { let k = 0; const t = setInterval(() => { if (W) { clearInterval(t); ok(W); } else if (++k > 100) { clearInterval(t); n.close(); no(Error('The server did not send the world.')); } }, 100); }); enter(w, n.me, go === 'open', n); }
      else if (go === 'open') { const w = newWorld({ seats: [{ n: name, f: choice.f }], diff: choice.diff, size: choice.size, pace: choice.pace }); enter(w, 0, true, await hostRoom(lobby, w)); }
      else { const n = await joinRoom(lobby, { code, name }, wire); const w = await new Promise((ok, no) => { let k = 0; const t = setInterval(() => { if (W) { clearInterval(t); ok(W); } else { $('err').textContent = 'Receiving the world…'; if (++k > 900) { clearInterval(t); n.close(); no(Error('The world did not arrive.')); } } }, 100); }); enter(w, n.me, false, n); }
      if (net) toast(`Room code ${net.code}. Share it with friends.`, 'good', null, 20000);
    } catch (x) { net = null; menu(go === 'join' ? 'online' : 'host', x.message); } return;
  }
  menu(go);
});
function enter(w, who, fresh, link = null) {
  if (!w) return menu(); W = w; me = who; net = link; speed = 1; acc = 0; over = false; linked = true; dismissed = new Set(); lastAge = W.civs[me].age; lastMsg = fresh ? 0 : Math.max(0, ...W.civs[me].msg.map(m => m.id)); pickNone(); tab = null; $('toasts').innerHTML = ''; $('start').hidden = true; $('hud').hidden = false; GFX.bare = false; GFX.spin(0); if (!W.civs[0].s) census(W);
  const c = civ(); GFX.world(W); GFX.planet(c.home, me); GFX.look(c.cap, 30, true); GFX.look(c.cap, 11); saved = performance.now(); if (fresh) { sel.tile = c.cap; tab = 'tile'; } refresh(); save(); $('ov').focus({ preventScroll: true });
}
function leave() { save(); const n = net; net = null; n?.close(); battle = null; W = demo; me = 0; $('hud').hidden = true; $('fight').hidden = $('score').hidden = true; $('start').hidden = false; show(); menu('main'); }
function show() { GFX.bare = true; GFX.world(demo); GFX.planet(demo.civs[0].home, -1); GFX.look(demo.civs[0].cap, 25, true); GFX.spin(.045); GFX.inset(innerWidth < 900 ? { b: innerHeight * .5, r: 0, t: 0 } : { b: 0, r: -innerWidth * .36, t: 0 }); }

// ---- The loop ----
let beat = 0;
function frame(dt) {
  if (!$('start').hidden) { if (demo) { acc += dt * 2; while (acc > STEP) { acc -= STEP; tick(demo); } } return; }
  if (battle) return fightFrame(dt); if (!W) return;
  if (!net || net.host) { const pause = !net && ($('dlg').open); acc += pause ? 0 : dt * (net ? 1 : speed); let n = 0; while (acc >= STEP && n++ < 14) { acc -= STEP; tick(W); } if (n > 13) acc = 0; }
  if ((beat += dt) > .4) { beat = 0; news(); refresh(); } if (performance.now() - saved > 20000) { saved = performance.now(); save(); }
}
addEventListener('visibilitychange', () => { if (document.hidden) save(); }); addEventListener('pagehide', save); addEventListener('resize', () => { if (!$('start').hidden && demo) show(); else if (!battle) insets(); });

setTimeout(() => { // let the title paint before the heavy work
  try {
    GFX.init($('gl'), $('ov'), { tap: tapped, frame, sound: k => Snd.play(k), hover(r) { if (!battle && $('start').hidden) GFX.select({ hover: GFX.at === 'planet' ? r.tile ?? -1 : -1 }); }, out() { if ($('start').hidden && !battle) { const p = GFX.p; GFX.galaxy(me); GFX.look(p, 14, true); GFX.look(p, 80); pickNone(); tab = null; refresh(); } }, enter(p) { if (civ().seen.includes(p)) { LOCAL.visit(p); GFX.dist(43); } },
      box(b, screen) { if (GFX.at !== 'planet') return; const l = GFX.within(b); if (l.length) { sel = { armies: l.filter(id => W.armies.some(a => a.id === id && a.o === me)) }; tab = sel.armies.length ? 'army' : null; refresh(); } } });
  } catch (e) { console.error(e); $('wait').textContent = 'This device or browser could not start WebGL, which the game needs.'; return; }
  if (store_('t3-fast')) GFX.quality(false); demo = newWorld({ seats: [], size: 24 }); for (let i = 0; i < 4200; i++) tick(demo); for (const c of demo.civs) { c.age = Math.max(c.age, 7); recalc(demo, c); } census(demo); $('wait').hidden = true; show(); menu();
}, 60);
if (location.protocol.startsWith('http')) fetch('api/ping').then(r => r.ok ? r.json() : null).then(r => { if (r && r.type3) { served = true; if (menuPage === 'online') menu(); } }).catch(() => {});
window.claude?.use?.('room').then(r => { lobby = r; if (r && menuPage === 'online' && !$('start').hidden) menu(); }).catch(() => {});
if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !window.claude) navigator.serviceWorker.register('sw.js').catch(() => {});
window.T3 = { get W() { return W; }, get battle() { return battle; }, command, act, focusOn, refresh: () => refresh(), set speed(v) { speed = v; }, get tab() { return tab; }, get sel() { return sel; } };
}

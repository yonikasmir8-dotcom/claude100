// The interface shell: the frame around the world, orders, windows and saves. It reads the world and changes it only through act().
const $ = id => document.getElementById(id), KEY = 'type-three-2', esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const ICON = {
  fo: 'M12 21V9M12 12c-4 0-6-2-6-6 4 0 6 2 6 6zM12 15c4 0 6-2 6-6-4 0-6 2-6 6z', ma: 'M4 17l3-7h10l3 7zM9 10l1-4h4l1 4', cr: 'M12 3a9 9 0 100 18 9 9 0 000-18zM9 9.500h4a2 2 0 010 4.500H9.500M10 7v10', en: 'M13 3L5 14h6l-1 7 8-11h-6z', ex: 'M12 3l7 7-7 11L5 10zM5 10h14', inf: 'M5 20V8l7-4 7 4v12M9 20v-6h6v6', sci: 'M9 3h6M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3M7.500 15h9', pop: 'M12 11a4 4 0 100-8 4 4 0 000 8zM4 21c0-5 3-7 8-7s8 2 8 7',
  ae: 'M12 2l2.500 7.500L22 12l-7.500 2.500L12 22l-2.500-7.500L2 12l7.500-2.500z', wand: 'M4 20L15 9M17 3v4M15 5h4M20 10v3M18.500 11.500h3M9 4v3M7.500 5.500h3', scroll: 'M7 4h11a2 2 0 012 2v2h-4M7 4a2 2 0 00-2 2v12a2 2 0 002 2h9V6a2 2 0 012-2M8.500 9h4M8.500 13h4', map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14', flat: 'M2.500 14c0-2.800 4.300-5 9.500-5s9.500 2.200 9.500 5-4.300 5-9.500 5-9.500-2.200-9.500-5zM12 9V4M9 6l3-3 3 3', north: 'M12 3l5 17-5-4-5 4z',
  globe: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18', stars: 'M12 12m-2 0a2 2 0 104 0 2 2 0 10-4 0M4 15c-2-5 4-11 10-9M20 9c2 5-4 11-10 9', sword: 'M5 19l3-3M6 14l4 4M9 15L19 4l1 1L10 16', book: 'M12 6c-2-2-5-2-8-2v14c3 0 6 0 8 2 2-2 5-2 8-2V4c-3 0-6 0-8 2zM12 6v14', state: 'M3 10l9-6 9 6zM5 10v8M10 10v8M14 10v8M19 10v8M3 20h18', hands: 'M3 12l4-5 5 2 5-2 4 5-6 6-3-2-3 2z', menu: 'M4 7h16M4 12h16M4 17h16', pause: 'M8 5v14M16 5v14', find: 'M12 5v3M12 16v3M5 12h3M16 12h3M12 12h.01',
  fire: 'M12 3c1 4 6 6 6 11a6 6 0 01-12 0c0-3 2-4 2-7 2 1 3 2 3 4 1-2 1-5 1-8z',
};
// One icon family, from the kit. Names the kit does not draw fall back to a kin of theirs, or to a line drawing.
const KIT = new Set('fo ma cr en ex inf sci ae pop mp sb ws ax cp realm focus research build recruit plans space nations spies powers story ledger maps menu battle offer ultimatum nuke crisis quest event crossroads idle nofocus builder prisoner age supply unrest peace vote trait doctrine p0 p1 p2 p3 p4 p5 p6 p7 p8 p9 p10 p11 attack hold move dig star skull shield speed gun horse foot support planet galaxy forces more housing garrison territory settlement port anchor farm mine diplomacy leaf fleet back close chevron search gear play pause zoomin zoomout up down check lock laurel'.split(' '));
const KIN = { find: 'attack', book: 'story', sword: 'battle', state: 'realm', hands: 'diplomacy', wand: 'powers', scroll: 'story', map: 'maps', stars: 'galaxy', globe: 'planet' };
const icon = (k, s = 20) => { const n = KIT.has(k) ? k : KIN[k]; return n ? `<i class="ico ico-${n} s${s}" aria-hidden="true"></i>` : `<svg class="i" viewBox="0 0 24 24" aria-hidden="true" style="width:${s}px;height:${s}px"><path d="${ICON[k] || ICON.north}"/></svg>`; };
const fmt = n => { const a = Math.abs(n); return a < 10 && a % 1 ? n.toFixed(1) : a < 1000 ? String(Math.round(n)) : a < 1e4 ? (n / 1e3).toFixed(1) + 'k' : a < 1e6 ? Math.round(n / 1e3) + 'k' : (n / 1e6).toFixed(1) + 'M'; };
const clock = s => s < 60 ? Math.ceil(s) + ' s' : Math.floor(s / 60) + ' min' + (s % 60 >= 30 && s < 600 ? ' 30 s' : '');
const store_ = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { return null; } };
const cost = (c, x) => `<span class="cost">${Object.entries(x).map(([k, n]) => `<span class="${c.r[k] < n ? 'no' : ''}">${icon(k)}${fmt(n)}</span>`).join('')}</span>`;
const bar = (k, cls = '') => `<div class="bar ${cls}"><i style="width:${Math.max(0, Math.min(1, k)) * 100}%"></i></div>`;
const swatch = c => `<i class="swatch" style="background:${c.c}"></i>`;
const btn = (act, label, { cls = '', off, args = [], aria } = {}) => `<button class="${cls}" data-act="${act}" data-args="${esc(JSON.stringify(args))}" ${off ? 'disabled' : ''} ${aria ? `aria-label="${esc(aria)}"` : ''}>${label}</button>`;

let W = null, me = 0, net = null, solo = null, speed = 1, was = 1, acc = 0, tab = null, sel = { armies: [] }, battle = null, demo = null, lastMsg = 0, held = false, drawn = '', saved = 0, menuPage = 'main', linked = true, over = false, dismissed = new Set();
const civ = () => W.civs[me], own = t => t && t.o === me, narrow = () => innerWidth < 900 || innerHeight < 520, SPEEDS = [0, 1, 3, 8];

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
  const voices = { tap: () => tone('sine', 520, 700, .06, .06), good: () => [523, 659, 784].forEach((f, i) => tone('triangle', f, f, .35, .09, i * .07)), bad: () => tone('sawtooth', 190, 90, .3, .07), age: () => [262, 330, 392, 523, 659, 784].forEach((f, i) => tone('triangle', f, f * 1.002, 1.8, .1, i * .13)), war: () => [98, 98, 147].forEach((f, i) => tone('sawtooth', f, f * .98, .5, .12, i * .22)), shot: () => { tone('square', 900, 200, .07, .02); hiss(.08, .05, 2400); }, beam: () => tone('sawtooth', 1400, 300, .2, .025), lance: () => { tone('sawtooth', 70, 900, .8, .1); hiss(.9, .2, 900); }, pop: () => hiss(.2, .1, 1400), boom: () => { hiss(.9, .35, 500); tone('sine', 90, 30, .7, .25); }, siren: () => { for (let i = 0; i < 4; i++) { tone('sawtooth', 320, 620, .55, .06, i * 1.1); tone('sawtooth', 620, 320, .5, .06, i * 1.1 + .55); } }, march: () => [0, .18, .36, .72, .9].forEach(d => { tone('triangle', 130, 60, .12, .16, d); }), nuke: () => { hiss(3, .9, 260); tone('sine', 60, 20, 2.6, .5); } };
  addEventListener('pointerdown', start); addEventListener('keydown', start);
  return { play(k) { if (!ac || !on || count > 7) return; count++; setTimeout(() => count--, 120); voices[k]?.(); }, get on() { return on; }, toggle() { on = !on; store_('t3-sound', on ? '1' : '0'); if (ac) out.gain.value = on ? .5 : 0; else start(); } };
})();

// ---- Drawing in place: the new markup is laid over the old, so focus, scrolling, typed text and open sections stay ----
const keyOf = n => n.nodeType === 1 ? n.id || n.dataset.key : '';
function patch(a, b) {
  if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; } if (a.isEqualNode(b)) return;
  for (const x of b.attributes) if (a.getAttribute(x.name) !== x.value) a.setAttribute(x.name, x.value);
  for (const x of [...a.attributes]) if (!b.hasAttribute(x.name) && !(x.name === 'open' && a.nodeName === 'DETAILS')) a.removeAttribute(x.name);
  if (a.nodeName === 'INPUT') { if (a !== document.activeElement && a.type !== 'checkbox' && a.value !== b.getAttribute('value')) a.value = b.getAttribute('value') || ''; return; }
  if (a.nodeName === 'SELECT' && a === document.activeElement) return; if (a.nodeName !== 'CANVAS') kids(a, b);
}
function kids(a, b) {
  let at = a.firstChild, keys = null;
  for (const y of [...b.childNodes]) {
    const k = keyOf(y); if (k && !keys) { keys = new Map(); for (const x of a.childNodes) { const q = keyOf(x); if (q) keys.set(q, x); } }
    const x = k ? keys.get(k) : at && !keyOf(at) && at.nodeName === y.nodeName ? at : null;
    if (x && x.nodeName === y.nodeName) { if (x === at) at = at.nextSibling; else a.insertBefore(x, at); patch(x, y); } else a.insertBefore(y, at);
  }
  while (at) { const n = at.nextSibling; at.remove(); at = n; }
}
const mould = document.createElement('template');
function set(el, h) { if (el._h === h) return false; el._h = h; mould.innerHTML = h; kids(el, mould.content); return true; }

// ---- A row of tabs that may be wider than its place. It never starts in the middle of a word: the chosen one is brought into view, and an arrow over a fade says there is more ----
// items: [[value, label, badge]]; badge: true for a dot, a number for a count. key: the name in ui.sub that it sets, or value => attributes. o.stick keeps it at the top of a screen.
function strip(items, current, key, o = {}) {
  const at = typeof key === 'function' ? key : v => `data-sub="${key}" data-v="${esc(v)}" id="t-${key}-${esc(v)}"`, arrow = (s, n) => `<button class="arr ${s}" data-ribbon="${s === 'l' ? -1 : 1}" tabindex="-1" aria-label="${n}">${icon('chevron', 20)}</button>`;
  return `<div class="ribbon ${o.stick ? 'stick' : ''} ${o.cls || ''}" data-now="${esc(current)}"><div class="tabs" role="group">${items.map(([v, n, b]) => `<button class="bare" ${at(v)} aria-pressed="${v === current}">${n}${b ? b === true ? '<i class="pin"></i>' : `<i class="pin num">${b > 99 ? '99+' : b}</i>` : ''}</button>`).join('')}</div>${arrow('l', 'Earlier tabs')}${arrow('r', 'More tabs')}</div>`;
}
const ribbonEnds = r => { const t = r.firstElementChild, end = t.scrollWidth - t.clientWidth; r.toggleAttribute('data-l', t.scrollLeft > 4); r.toggleAttribute('data-r', t.scrollLeft < end - 4); };
function ribbons(root) {
  for (const r of root.querySelectorAll('.ribbon')) {
    const t = r.firstElementChild, on = t.querySelector('[aria-pressed=true]');
    if (r._now !== r.dataset.now || r._w !== t.clientWidth) { r._now = r.dataset.now; r._w = t.clientWidth; if (on) { const prev = on.previousElementSibling, a = on.offsetLeft, b = a + on.offsetWidth; if (b > t.clientWidth - 44 || a < t.scrollLeft + 44) t.scrollLeft = prev && b > t.clientWidth - 44 ? prev.offsetLeft - 40 : 0; if (on.offsetLeft + on.offsetWidth - t.scrollLeft > t.clientWidth) t.scrollLeft = a - 40; } }
    ribbonEnds(r);
  }
}
document.addEventListener('scroll', e => { const r = e.target.parentElement; if (r?.classList?.contains('ribbon')) ribbonEnds(r); }, true);

// ---- Orders ----
async function act(name, ...args) {
  const e = net ? await net.send(name, args) : solo ? await solo.send(name, args) : cmd(W, me, name, args);
  if (e) { hint(e); Snd.play('bad'); } else Snd.play(name === 'war' || name === 'strike' ? 'war' : ['age', 'cross', 'origin', 'branch', 'quest', 'patron'].includes(name) ? 'good' : 'tap');
  if (!net && !solo && W) census(W); refresh(); return e;
}
// Why something did not happen: one line in the middle, gone in a moment.
let hintT = 0; function hint(x) { $('say').textContent = x; $('say').className = 'on'; clearTimeout(hintT); hintT = setTimeout(() => { $('say').className = ''; }, 3200); }
function toast(x, k = 'info', at, life = 9000) {
  if (!at && k === 'bad' && $('hud').hidden === false && x.length < 70) return hint(x);
  const b = document.createElement('button'); b.className = k; b.textContent = x; const go = () => { b.remove(); if (typeof at === 'function') at(); else if (at && at.p !== undefined) focusOn(at.p, at.i); };
  b.onclick = go; $('toasts').append(b); while ($('toasts').children.length > (innerHeight < 700 || narrow() ? 2 : 4)) $('toasts').firstChild.remove(); setTimeout(() => { b.classList.add('off'); setTimeout(() => b.remove(), 500); }, life);
}
// The few things that deserve the whole middle of the screen.
function herald(title, text, cls = '', life = 5200) { document.getElementById('banner')?.remove(); const b = document.createElement('div'); b.id = 'banner'; b.className = cls; b.innerHTML = `<h1>${title}</h1><p>${text}</p>`; b.style.animationDuration = life + 'ms'; document.body.append(b); setTimeout(() => b.remove(), life); }
// The camera goes there: smoothly where the map can, across worlds at once.
const travel = (p, i, d) => { if (GFX.go) return GFX.go(p, i, d); GFX.planet(p, me); GFX.look(i, d); };
function focusOn(p, i, d) { if (i === undefined) { GFX.galaxy(me); GFX.look(p, 34); pickNone(); sel.sys = p; tab = 'sys'; } else { if (!W.sys[p].tiles.length) return; travel(p, i, d || 9); pickNone(); sel.tile = i; tab = 'tile'; } refresh(); }
const pickNone = () => { sel = { armies: [] }; }, CARDS_ON_MAP = ['tile', 'sys', 'army', 'fleet', 'clash', 'review'];
// Which screens stand together under one name in the navigation.
const GROUPS = { realm: [['realm', 'Realm'], ['focus', 'Focus']], research: [['research', 'Research']], build: [['build', 'Construction']], forces: [['recruit', 'Recruit'], ['plans', 'War plans'], ['space', 'Fleets'], ['battle', 'Battles']], nations: [['nations', 'Nations'], ['spies', 'Spies']], powers: [['powers', 'Powers']], story: [['story', 'Story']], more: [['ledger', 'Ledger'], ['maps', 'Map views'], ['stores', 'Stores'], ['menu', 'Menu']] };
const groupOf = t => Object.keys(GROUPS).find(g => GROUPS[g].some(([k]) => k === t));
function open(t, s) { if (s) { ui.sub[t] = s; tab = t; } else tab = tab === t ? null : t; ui.lab = null; moreOpen = false; if (!CARDS_ON_MAP.includes(tab)) { pickNone(); if (tab && tab !== 'build') ui.brush = null; } $('body').scrollTop = 0; hideTip(); ui.first = tab ? firstLook(tab, ui.sub[tab]) : null; refresh(); }

// ---- Taps on the world ----
function tapped(r, how) {
  if (battle) { if (r.mine) return $('groups').querySelector(`[data-g="${r.mine.k}"]`)?.click(); if (r.unit) order({ tg: r.unit }); else if (r.x !== undefined) { order({ x: r.x, y: r.y }); GFX.select({ mark: { ...r, t: 1 } }); } return; }
  if (!W || !$('start').hidden) return;
  if (GFX.at === 'planet') {
    const a = r.army && W.armies.find(x => x.id === r.army), mine = a && a.o === me;
    if (mine && !how.order) { const has = sel.armies.includes(a.id); sel = { armies: how.add ? has ? sel.armies.filter(x => x !== a.id) : [...sel.armies, a.id] : has && sel.armies.length === 1 ? [] : [a.id] }; tab = sel.armies.length && !narrow() ? 'army' : null; Snd.play('tap'); return refresh(); }
    const i = a ? a.at : r.tile;
    if (r.unknown && !a) { toast('Nobody has explored that yet.', 'info', null, 2500); }
    if (i === undefined) { pickNone(); tab = null; return refresh(); }
    if (sel.aim && how.order) { sel.aim = null; return refresh(); }
    if (sel.aim) { const k = sel.aim; if (k !== 'spear' && k !== 'pincer') return void act('cast', k, GFX.p, i).then(e => { if (!e) { sel.aim = null; refresh(); } }); sel.aim = null; return void act('plan', GFX.p, k, i); }
    if (sel.landing) { const f = sel.landing; sel.landing = null; return void act('land', f, i); }
    if (ui.brush && !how.order) { const w = ui.brush; return void act('queue', GFX.p, i, w).then(e => { if (!e) hint(`${brushName(w)}: ${tileName(GFX.p, i).toLowerCase()} is in the queue.`); }); }
    if (ui.brush) { ui.brush = null; return refresh(); }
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

const dist = (p, a, b) => { const P = sphere(W.sys[p].f).pts; return 1 - P[a].reduce((x, v, k) => x + v * P[b][k], 0); };
const fxGive = o => Object.entries(o).map(([k, v]) => `${{ take: 'losses −', give: 'attack +', wall: 'walls +', org: 'organisation +' }[k]}${Math.round(v * 100)}%`).join(', ');
// ---- The codex: everything this player has met, across every game on this device ----
const CODEX = [['people', 'Peoples led', () => FACTIONS.length], ['origin', 'Origins lived', () => ORIGINS.length], ['omen', 'Omens born under', () => OMENS.length], ['path', 'Paths mastered', () => PATHS.length], ['tech', 'Discoveries made', () => Object.keys(TECH).length], ['perk', 'Secrets held', () => Object.keys(PERKS).length], ['cx', 'Meetings of two paths', () => Object.keys(CONFLUX).length], ['power', 'Powers cast', () => Object.keys(POWERS).length], ['branch', 'Focus branches taken', () => Object.keys(BRANCH).length], ['focus', 'Focuses completed', () => Object.keys(FOCUS).length], ['cross', 'Crossroads answered', () => sum(CROSS.map(c => c.o.length))], ['end', 'Quest endings', () => sum(QUESTS.map(q => sum(q.s.map(s => s.o.filter(o => o[1] === null).length))))], ['event', 'Events lived through', () => EVENTS.length], ['god', 'Gods who favoured you', () => GODS.length], ['relic', 'Relics found', () => RELICS.length], ['wonder', 'Wonders raised', () => WONDERS.length], ['hall', 'Kinds of building', () => Object.keys(BUILD).length], ['crisis', 'Crises survived', () => CRISES.length], ['tactic', 'Tactics used in battle', () => TACTICS.length], ['unit', 'Kinds of unit fielded', () => UNITS.length], ['gear', 'Equipment issued', () => sum(GEAR.map(s => s.o.length)) * 3], ['treaty', 'Treaties signed', () => Object.keys(TREATY).length], ['honour', 'Battle honours', () => HONOURS.length], ['rival', 'Rivals who earned a title against you', () => 12], ['bomb', 'Warheads you have regretted', () => BOMBS.length], ['win', 'Ways to win', () => 3 + PATHS.length]];
const codex = (() => { try { const c = JSON.parse(store_('t3-codex')); if (c && c.seen) return c; } catch { } return { seen: {}, s: 0, g: 0 }; })();
const mark = (k, id) => { const l = codex.seen[k] ||= []; if (!l.includes(id)) l.push(id); };
const codexPct = () => { const n = sum(CODEX.map(([k, , t]) => Math.min(t(), (codex.seen[k] || []).length))), all = sum(CODEX.map(([, , t]) => t())); return [n, all]; };
function witness() {
  const c = civ(); if (!c) return; mark('people', c.f); if (c.or !== null) mark('origin', c.or); W.om.forEach(o => mark('omen', o)); if (c.main >= 0) mark('path', c.main); c.tech.forEach(t => mark('tech', t)); c.pk.forEach(k => mark('perk', k)); c.cx.forEach(k => mark('cx', k)); for (const k in c.cd) if (k[0] === '*') mark('power', k.slice(1)); c.br.forEach(b => mark('branch', b)); c.foc.forEach(f => { mark('focus', f); mark('branch', FOCUS[f].br); }); c.crd.forEach(x => mark('cross', x.join('-'))); c.end.forEach(x => mark('end', x.join('-'))); c.evd.forEach(e => mark('event', e)); c.fav.forEach((v, i) => { if (v >= 30) mark('god', W.gods[i]); }); c.rel.forEach(r => mark('relic', r)); c.won.forEach(w => mark('wonder', w)); for (const b in c.s.b) if (c.s.b[b]) mark('hall', b); if (W.cris && W.cris.over) mark('crisis', W.cris.i); for (const a of W.armies) if (a.o === c.i) { if (a.ta !== undefined) mark('tactic', a.ta); a.u.forEach((n, k) => { if (n > .3) mark('unit', k); }); (a.h || []).forEach(h => mark('honour', h)); } c.gr.forEach((l, g) => l.forEach((x, s) => mark('gear', [g, s, x].join('-')))); for (const x of W.tr) if (x.a === c.i || x.b === c.i) mark('treaty', x.k); for (const d of W.civs) if (d !== c) for (const m of d.cm) if (m.ti && hates(m, c.i)) mark('rival', m.ti.replace(/ of .*/, '')); W.strikes.forEach(s => { if (s.o === c.i && s.k !== undefined) mark('bomb', s.k); });
  store_('t3-codex', JSON.stringify(codex));
}

const ready = (c, q) => { const [a, b] = questAt(W, c, q); return a >= b; };
const fl = f => ({ mine: W.fleets.filter(g => g.at === f.at && g.o === f.o && !g.g), foes: W.fleets.filter(g => g.at === f.at && !g.g && hostile(W, g.o, f.o)) });
const units = a => a.u.map((n, k) => n > 0 ? `${Math.ceil(n)} ${unitName(W.civs[a.o], k).toLowerCase()}` : '').filter(Boolean).join(', ');
const ships = f => f.s.map((n, k) => n > 0 ? `${Math.ceil(n)} ${SHIPS[k].n.toLowerCase()}${Math.ceil(n) > 1 ? 's' : ''}` : '').filter(Boolean).join(', ');
const year = c => { const a = AGES[c.age], b = AGES[c.age + 1] || { yr: 1e6, k: 3 }, y = Math.round(a.yr + (b.yr - a.yr) * Math.min(1, Math.max(0, (c.k - a.k) / (b.k - a.k)))); return y < 0 ? `${(-y).toLocaleString('en')} BCE` : `${y.toLocaleString('en')} CE`; };


// ---- What needs you: one list, most pressing first. w 3 burns, 2 waits, 1 is worth knowing, 0 is advice. d says what happens if you let it lie, verb what pressing it does ----
// Forecasts and advice come from the simulation (outlook, nextUp), which keeps them for itself between changes.
const FORE_ICON = { weary: 'ws', coup: 'unrest', revolt: 'unrest', starve: 'supply', full: 'ma', broke: 'cr', desert: 'skull', supply: 'support', raid: 'skull', losing: 'battle', outgrown: 'nations', idle: 'builder', crisis: 'crisis', research: 'idle', focus: 'nofocus' };
const forecast = (f, c) => { try { return f(W, c) || []; } catch (x) { console.error(x); return []; } }, foreKey = f => 'fore-' + f.k + (f.what || '') + (f.f ?? '') + (f.i ?? '');
const foreSay = f => f.k === 'coup' && f.from !== undefined ? [f.eta > 0 ? `Coup risk in ${clock(f.eta)}` : 'A coup can come any moment', `Stability ${Math.round(f.from)}%${Math.round(f.to) !== Math.round(f.from) ? `, heading for ${Math.round(f.to)}%` : ''}. Below ${f.line}% rivals can topple you`] : (([a, ...b]) => [a.replace(/\.$/, ''), b.join(' ').replace(/\.$/, '') || (f.eta > 0 ? `In ${clock(f.eta)}` : f.fix?.[0] ? `${f.fix[0].x}${f.fix[0].gain ? ': ' + String(f.fix[0].gain).replace(/^[A-Z](?=[a-z])/, x => x.toLowerCase()) : ''}` : '')])(f.x.split(/(?<=\.) /));
function needs() {
  const c = civ(), l = []; if (c.dead) return l; const F = forecast(outlook, c).filter(f => f.sev > 0), left = t => clock(Math.max(0, t - W.t)), add = (w, i, t, d, verb, a, args = [], key = t) => l.push({ w, i, t, d, verb, a, args, key });
  for (const s of W.strikes) if (s.k !== undefined && s.d === me) add(3, 'nuke', `${BOMBS[s.k].n} incoming`, `${Math.ceil(s.eta)} s to impact. What stands there will be gone`, 'See where', 'goto', [s.p, s.i], 'strike' + s.id);
  if (W.lg && W.lg.v === me && !W.lg.done) add(3, 'ultimatum', 'A League marches on you', `In ${left(W.lg.t)} all of its members go to war with you`, 'See who', 'open', ['nations', 'treaties'], 'league');
  { const F_ = W.conf.find(f => f.w === me); if (F_) add(3, 'peace', 'Dictate the peace', `${left(F_.till)} left, then your council signs without you`, 'Set the terms', 'open', ['peace'], 'conf'); }
  c.offers.forEach((o, x) => { const d = W.civs[o.f], bad = o.k === 'demand'; add(bad ? 3 : 2, bad ? 'ultimatum' : 'offer', `${{ demand: 'Ultimatum', peace: 'Peace offered', pact: 'A pact offered', ally: 'An alliance offered' }[o.k] || 'A deal offered'}: ${esc(d.n)}`, `The letter lapses in ${left(o.till)}`, 'Read it', 'offerCard', [x], `offer${o.f}${o.k}`); });
  if (!savedOk) add(2, 'crisis', 'This world is not being saved', 'The browser refuses or has no room. Closing it loses your progress', 'Open the menu', 'open', ['menu'], 'save');
  for (const [p, i] of battlesNow()) { const x = oddsAt(p, i); if (x < .8) add(3, 'battle', `Losing at ${tileName(p, i)}`, `${oddsText(x)} to 1 against you. If they break, the ground is lost`, 'Change the fight', 'clash', [p, i], `b${p}:${i}`); }
  if (!net) for (const f of W.fleets) if (f.o === me && f.f && sum(f.s) >= 1 && fl(f).foes.some(g => sum(g.s) >= 1)) { add(3, 'fleet', `Fleets clash at ${W.sys[f.at].n}`, 'Your captains fight on without you if you stay away', 'Take command', 'command', [f.at], 'fleet' + f.at); break; }
  if (c.s.el.fire > 0) add(3, 'fire', `${c.s.el.fire} ${c.s.el.fire > 1 ? 'lands' : 'land'} on fire`, 'It can spread. Rain puts it out', 'See where', 'burning', [], 'fire');
  for (const f of F) { const [t, d] = foreSay(f), n = (f.fix || []).length; add(f.sev, FORE_ICON[f.what] || FORE_ICON[f.k] || 'crisis', esc(t), esc(d), n ? 'Review' : f.p !== undefined ? 'See where' : 'What to do', ...(n ? ['review', [foreKey(f)]] : f.p !== undefined ? ['goto', [f.p, f.i]] : ['open', f.k === 'crisis' ? ['story', 'quests'] : ['realm', 'order']]), foreKey(f)); }
  if (c.oo) add(2, 'event', 'Where did your people come from?', 'Their first gift waits for your answer', 'Choose', 'originCard'); if (c.xr) add(2, 'crossroads', CROSS[c.xr.i].n, `${left(c.xr.till)} left, then your council chooses for you`, 'Decide', 'crossCard', [], 'cross'); if (c.ev) add(2, 'event', EVENTS[c.ev.i].n, `${left(c.ev.till)} left, then your people settle it themselves`, 'Decide', 'eventCard', [], 'event');
  if (canAge(c) && has(c, ageCost(c))) add(2, 'age', `The ${AGES[c.age + 1].n} is open`, 'New units, halls and discoveries wait behind it', 'Advance', 'open', ['age'], 'age' + c.age);
  if (c.bp) add(2, 'nofocus', 'Choose a branch of focus', 'The other branches close for good', 'Choose', 'branchCard'); { const q = c.qs.find(q => ready(c, q)); if (q) add(2, 'quest', QUESTS[q.i].n, 'The next step is ready for you', 'Go on', 'open', ['story', 'quests'], 'quest'); }
  if (c.cell.some(x => W.t - x.t < 90)) add(1, 'prisoner', 'A prisoner waits', 'Ransom, turn, free or worse', 'Decide', 'open', ['nations', 'rivals'], 'cell'); if (c.cm.some(m => m.pick)) add(1, 'trait', `${esc(c.cm.find(m => m.pick).n)} has learned`, 'A new trait waits to be chosen', 'Choose', 'open', ['plans', 'staff'], 'trait');
  if (W.vote && c.age > 4 && !W.vote.v[me]) add(1, 'vote', `The Congress votes: ${LAWS[W.vote.i].n}`, 'It passes or falls without your voice', 'Vote', 'open', ['nations', 'congress'], 'vote' + W.vote.i); if (c.age > 0 && c.pat === null) add(1, 'star', 'No patron god', 'Eight are watching, and none protects you', 'Choose one', 'open', ['powers', 'gods'], 'god'); if (c.dl < 5 && c.ax >= DOC_COST[c.dl]) add(1, 'doctrine', 'A lesson of war can be learned', `${fmt(c.ax)} army experience lies unused`, 'Learn it', 'open', ['plans', 'doctrine'], 'doc');
  for (const n of forecast(nextUp, c)) if ((n.act || n.open) && !F.some(f => f.x === n.x || (f.fix || []).some(x => x.x === n.x)) && !(n.open && l.some(x => x.a === 'open' && x.args[0] === n.open[0]))) l.push({ w: 0, i: 'laurel', t: esc(n.x.replace(/\.$/, '')), d: esc(n.why || ''), verb: n.act ? 'Do it' : 'Show me', a: n.act ? 'advise' : 'open', args: n.act ? [n.act, n.p, n.i] : n.open, key: 'next-' + n.x });
  const G_ = GOALS[c.goal]; if (G_ && c.age < 4 && l.length < 3) l.push({ w: 0, i: 'laurel', t: G_.n, d: `${G_.t}${G_.need > 1 ? `, ${fmt(Math.min(G_.need, G_.v(c.s)))} of ${fmt(G_.need)}` : ''}`, verb: 'Next goal', a: 'open', args: ['goal'], key: 'goal' + c.goal });
  for (const k of dismissed) if (!l.some(x => x.key === k)) dismissed.delete(k); return l.filter(x => !dismissed.has(x.key)).sort((a, b) => b.w - a.w);
}
const setAside = k => { dismissed.add(k); hint('Set aside. It comes back if it happens again.'); refresh(0); };
const needCard = n => `<div class="need w${n.w}" data-key="a-${esc(n.key)}" data-alert="${esc(n.key)}"><button data-act="${n.a}" data-args="${esc(JSON.stringify(n.args))}">${icon(n.i, 24)}<span><b>${n.t}</b><small>${n.d}</small></span><em>${n.verb}</em></button></div>`;
// One forecast opened up: where it is heading, what drives it, and every way out with its price and its effect.
PANELS.review = () => {
  const c = civ(), f = forecast(outlook, c).find(f => foreKey(f) === sel.fore); if (!f) return sel.fore ? ['Settled', `<p class="lead">${icon('check', 24)} This is no longer a worry.</p>`, 'card'] : null; const [t, d] = foreSay(f), top = Math.max(1, ...(f.why || []).map(x => Math.abs(x[1]) || 0)), num = v => typeof v === 'number' ? signed(v) : esc(v);
  const gauge = f.k === 'coup' && f.from !== undefined ? `<div class="gauge" role="img" aria-label="Stability ${Math.round(f.from)}%, heading for ${Math.round(f.to)}%, the coup line is ${f.line}%"><i class="fill" style="width:${f.to}%"></i><i class="fall" style="left:${f.to}%;width:${Math.max(0, f.from - f.to)}%"></i><i class="ln" style="left:${f.line}%"></i><span style="left:${f.line}%">Coup line ${f.line}%</span></div>` : '';
  const fix = (f.fix || []).map((x, k) => { const short_ = x.cost && Object.entries(x.cost).filter(([r, n]) => c.r[r] < n).map(([r]) => (RES[r] || 'aether').toLowerCase()), no = x.no || (x.act && short_?.length ? `Not enough ${list(short_)}` : ''); return `<button class="way" data-key="w${k}" data-act="${x.act && !no ? esc(x.act[0]) : 'open'}" data-args="${esc(JSON.stringify(x.act && !no ? x.act.slice(1) : (x.open || ['realm']).filter(y => y !== null && y !== undefined)))}" ${no && !x.open ? 'disabled' : ''}><span><b>${esc(x.x)}</b><small class="${no ? 'low' : 'fx'}">${esc(no || x.gain || '')}</small></span>${x.cost ? cost(c, x.cost) : ''}<em>${no ? 'Look' : x.act ? 'Do it' : 'Go there'}</em></button>`; }).join('');
  return [esc(t), `<div class="review"><p>${esc(d)}.</p>${gauge}${(f.why || []).length && f.k !== 'full' ? `<h3>What drives it</h3><div class="drivers">${f.why.slice(0, 4).map(([n, v]) => `<div><span>${esc(n)}</span><i><i style="width:${Math.abs(v) / top * 100}%"></i></i><b class="num ${v < 0 ? 'low' : ''}">${num(v)}</b></div>`).join('')}</div>` : ''}${fix ? `<h3>What you can do</h3><div class="ways">${fix}</div>` : ''}${f.p !== undefined ? btn('goto', 'Show me the place', { args: [f.p, f.i] }) : ''}</div>`, 'card'];
};

// ---- Tooltips: data-tip="html" or data-tipf="name:arg", on hover, on keyboard focus, or after a long press ----
const why = (k, title, text) => {
  const c = civ(), all = breakdown(W, c, k), big = [...all].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, all.length > 10 ? 8 : 10), rest = all.filter(x => !big.includes(x)), l = [...all.filter(x => big.includes(x)), ...(rest.length ? [[`${rest.length} smaller things`, sum(rest.map(x => x[1]))]] : [])];
  return `<h3>${title}</h3>${text ? `<p>${text}</p>` : ''}${l.map(([n, v]) => `<div class="line"><span>${esc(n)}</span><b class="num ${typeof v === 'number' ? v < 0 ? 'low' : 'fx' : ''}">${typeof v === 'number' ? (v < 0 ? '−' : '+') + fmt(Math.abs(v)) : esc(v)}</b></div>`).join('')}`; };
const GLOSS = { org: ['Organisation', 'How long an army keeps fighting before it has to fall back. It returns with rest.'], supply: ['Supply', 'Food and shot reaching the army. Far from home it runs thin, and a starving army fights badly.'], cp: ['Command points', 'Spent on staff orders in the middle of a battle. They return slowly, faster under good commanders.'], sb: ['Stability', 'How content the realm is. It lifts or lowers every yield, and below 35 a coup can follow.'], ws: ['War support', 'How willing your people are to fight. Harsh laws and declarations of war need it.'], ley: ['Ley node', 'A place where aether rises from the ground.'] };
const term = (k, t) => `<span class="term" tabindex="0" data-tipf="term:${k}">${t || GLOSS[k][0].toLowerCase()}</span>`;
const RESOURCE = {
  pop: ['Population', c => c.pop, c => `of ${fmt(c.s.cap)}`, 'People eat, pay taxes and fill your armies. They grow while there is room and food. Grow territories to make room.'],
  fo: ['Food', c => c.r.fo, c => c.rate.fo, 'Feeds people and armies. When it runs out, people starve.'], ma: ['Materials', c => c.r.ma, c => c.rate.ma, 'Wood, stone and metal for buildings, wonders and arms.'], cr: ['Wealth', c => c.r.cr, c => c.rate.cr, 'Pays for settlers, soldiers and deals.'],
  en: ['Energy', c => c.r.en, c => c.rate.en, 'Runs industry, ships and the largest works.'], ex: ['Exotics', c => c.r.ex, c => c.rate.ex, 'Crystals and stranger matter for ships and stellar works.'], sci: ['Knowledge', null, c => c.rate.sci, 'Flows straight into whatever your scholars study.'], inf: ['Influence', c => c.r.inf, c => c.rate.inf, 'Pays for laws, ministers, envoys and acts of state.'], ae: ['Aether', c => c.r.ae, c => c.rate.ae, 'Fuel for the powers of your paths.'],
  sb: ['Stability', c => Math.round(c.sb), null, GLOSS.sb[1], '%'], ws: ['War support', c => Math.round(c.ws), null, GLOSS.ws[1], '%'], mp: ['Manpower', c => c.mp, null, 'People ready for service. Every division takes some, and losses take more.'], ax: ['Experience', c => c.ax, null, 'Won in battle. Buys lessons in a school of war.'], cp: ['Command', c => c.cp || 0, () => 'of 10', GLOSS.cp[1]],
};
const TIP_ = {
  res: k => { const c = civ(), [n, v, r, t, u = ''] = RESOURCE[k], x = v && v(c), rate = r && r(c); return why(k, `${n}${x !== null ? ` <b class="num">${fmt(x)}${u}</b>` : ''}`, `${t}${typeof rate === 'number' ? `<br>Now <b class="num ${rate < 0 ? 'low' : 'fx'}">${rate < 0 ? '−' : '+'}${fmt(Math.abs(rate))}</b> a second${['fo', 'ma', 'cr', 'en', 'ex'].includes(k) ? `, stores hold ${fmt(store(c))}` : ''}.` : ''}`); },
  term: k => `<h3>${GLOSS[k][0]}</h3><p>${GLOSS[k][1]}</p>`,
  nation: () => { const c = civ(); return `<h3>${esc(c.n)}</h3><p>${GOVTS[c.gv].n}. ${c.s.tiles} territories on ${c.s.worlds} ${c.s.worlds === 1 ? 'world' : 'worlds'}. ${infamy(c.bad)} in the eyes of the world.</p>${c.ox > 2 ? `<div class="line"><span>Land taken too fast</span><b class="num low">−${Math.min(35, Math.round(c.ox * 1.5))} stability</b></div>` : ''}<small>Press to open the realm.</small>`; },
  age: () => { const c = civ(), n = AGES[c.age + 1], g = WONDERS[c.age].gate; return `<h3>${ageName(c)}</h3><p>${ageText(c)}</p>${n ? `<div class="line"><span>Discoveries of this age</span><b class="num">${Math.min(4, techDone(c, c.age))} of 4</b></div>${g ? `<div class="line"><span>${wonderName(c, c.age)}</span><b>${c.won.includes(c.age) ? 'Built' : 'Not built'}</b></div>` : ''}<div class="line"><span>To advance</span>${cost(c, ageCost(c))}</div><small>Next: the ${n.n}.</small>` : '<p>There is nothing after this but the end you choose.</p>'}`; },
  army: id => { const a = W.armies.find(a => a.id === +id); return a ? `<h3>${esc(a.n || 'Army')}</h3><p>${units(a)}</p><div class="line"><span>Strength</span><b class="num">${fmt(strength(W, a))}</b></div><div class="line"><span>Organisation</span><b class="num">${Math.round(a.or * 100)}%</b></div><div class="line"><span>Supply</span><b class="num ${a.su < .5 ? 'low' : ''}">${Math.round(a.su * 100)}%</b></div><small>${rankOf(a)}. ${armyState(a)}. ${tileName(a.p, a.at)}, ${W.sys[a.p].n}.</small>` : ''; },
  staff: a => { const [id, k] = a.split(','), x = W.armies.find(x => x.id === +id), o = ORDERS.find(o => o.k === k), no = x && noOrder(W, x, o); return `<h3>${o.n}</h3><p>${o.t}.</p><div class="line"><span>Command points</span><b class="num">${o.cp}, you have ${(civ().cp || 0).toFixed(1)}</b></div>${no ? `<small class="low">${esc(no)}.</small>` : ''}`; },
};
Object.assign(typeof TIPS === 'object' ? TIPS : (window.TIPS = {}), { ...TIP_, ...(typeof TIPS === 'object' ? TIPS : {}) });
let tipEl = null, tipT = 0, tipShown = false, pressed = false, pressAt = 0;
const tipHtml = e => { if (e.dataset.tip) return e.dataset.tip; const [f, ...a] = (e.dataset.tipf || '').split(':'); try { return TIPS[f] ? TIPS[f](a.join(':')) : ''; } catch (x) { console.error(x); return ''; } };
function hideTip() { clearTimeout(tipT); tipEl = null; if (tipShown) { tipShown = false; $('tipbox').hidden = true; } }
function showTip(e) {
  const h = tipHtml(e), b = $('tipbox'); if (!h || !e.isConnected) return hideTip(); (document.querySelector('dialog[open]') || document.body).append(b); set(b, h.startsWith('<') ? h : `<p>${h}</p>`); b.hidden = false; tipShown = true;
  const r = e.getBoundingClientRect(), w = b.offsetWidth, t = b.offsetHeight, x = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)), up = r.top - t - 8, y = r.bottom + 8 + t < innerHeight && (r.top < innerHeight / 2 || up < 8) ? r.bottom + 8 : Math.max(8, up); b.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
}
const tipFor = (t, wait) => { const e = t?.closest?.('[data-tip],[data-tipf]'); if (e === tipEl) return; const near = tipShown; hideTip(); if (!e || performance.now() - pressAt < 900) return; tipEl = e; tipT = setTimeout(() => showTip(e), near ? 40 : wait); };
document.addEventListener('pointerover', e => { if (e.pointerType === 'mouse' && !e.buttons) tipFor(e.target, 320); });
document.addEventListener('focusin', e => { if (e.target.matches?.(':focus-visible')) tipFor(e.target, 500); }); document.addEventListener('focusout', () => hideTip());
document.addEventListener('pointerdown', e => { pressed = false; pressAt = performance.now(); hideTip(); if (e.pointerType === 'mouse') return; const n = e.target.closest?.('[data-alert]'), u = e.target.closest?.('[data-unit]'); if (n || u) { tipT = setTimeout(() => { pressed = true; navigator.vibrate?.(12); if (n) return setAside(n.dataset.alert); sel = { armies: [+u.dataset.unit] }; tab = 'army'; held = false; refresh(); }, 480); return; } const at = e.target.closest?.('[data-tip],[data-tipf]'); if (at) { tipEl = at; tipT = setTimeout(() => { pressed = true; showTip(at); }, 480); } });
for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, e => { if (e.pointerType !== 'mouse' && !tipShown) hideTip(); });
document.addEventListener('scroll', () => { if (tipEl) hideTip(); else clearTimeout(tipT); }, true);

// ---- Refresh. The frame and the open screen are drawn on alternate beats, so that no beat is long ----
let trayOpen = store_('t3-tray') === '1', moreOpen = false, needsAll = false;
const signed = n => (n < 0 ? '−' : '+') + fmt(Math.abs(n));
function cell(k) {
  const c = civ(), [n, v, r, , u = ''] = RESOURCE[k], x = v ? v(c) : null, rate = r ? r(c) : null, num = typeof rate === 'number', low = (num && rate < 0 && x !== null && x < -rate * 40) || (k === 'sb' && x < 35) || (k === 'ws' && x < 20);
  return `<button class="cell${low ? ' low' : ''}" data-key="${k}" data-tab="stores" data-tipf="res:${k}" aria-label="${n}">${icon(k, 24)}<span class="nm">${n}</span><b class="num">${x === null ? signed(rate) : fmt(x) + u}</b>${x === null ? '<i class="num">per s</i>' : rate === null ? '' : `<i class="num ${num ? rate < 0 ? 'low' : 'up' : ''}">${num ? signed(rate) : rate}</i>`}</button>`;
}
const armyState = a => plight(a)[0];
const PLAN_ = { hold: ['Hold the line', 'hold', 'Spread along the border and dig in.', 'Hold'], push: ['General advance', 'move', 'Press forward everywhere, resting where needed.', 'Advance'], spear: ['Spearhead', 'attack', 'Mass on one point. You pick the target.', 'Spearhead'], pincer: ['Pincers', 'support', 'Two arms close around a point you pick.', 'Pincers'], bleed: ['Bleed them', 'skull', 'Only fights at better than two to one.', 'Bleed'], raid: ['Raid', 'horse', 'Goes for towns and workshops, not for ground.', 'Raid'], depth: ['Defence in depth', 'dig', 'Digs in, gives ground, takes back only what was yours.', 'In depth'] };
const STAFF_ = { rally: 'star', fire: 'gun', reserve: 'foot', feint: 'spies', dash: 'speed', dig: 'dig', smoke: 'move', duel: 'skull', air: 'attack' };
const NAV = [['view'], ['realm', 'realm', 'Realm', 'T'], ['research', 'research', 'Research', 'R'], ['build', 'build', 'Build', 'B'], ['forces', 'forces', 'Forces', 'G'], ['nations', 'diplomacy', 'Nations', 'P'], ['powers', 'powers', 'Powers', 'O'], ['story', 'story', 'Story', 'L'], ['more', 'more', 'More', 'M']];
const offered = ([k]) => !(k === 'space' && civ().age < 6);
const home = g => (GROUPS[g].find(offered) || [])[0];
function navDots(c) { return { realm: c.bp || c.oo || (!c.fo && Object.keys(FOCUS).some(f => canFocus(c, f))), research: !c.res && !c.autoR, story: c.xr || c.ev || c.qs.some(q => ready(c, q)), nations: c.offers.length || (W.vote && c.age > 4 && !W.vote.v[me]), forces: c.cm.some(m => m.pick) }; }
function frameHud() {
  const c = civ(), space = GFX.at === 'galaxy', slim = narrow(), n = Math.min(4, techDone(c, c.age)), g = tab && groupOf(tab), dots = navDots(c);
  document.documentElement.style.setProperty('--me', c.c);
  set($('crest'), `${flag(c, 40)}<span>${esc(c.n)}</span>`);
  set($('age'), `<span><b>${ageName(c)}</b><i class="num">${year(c)}</i></span>${bar(n / 4, canAge(c) ? 'gold' : '')}`);
  const main = ['pop', 'fo', 'ma', 'cr', ...(c.age > 4 ? ['en'] : []), 'sci'], rest = ['inf', 'sb', 'ws', 'mp', ...(c.age > 6 ? ['ex'] : []), 'ae', 'ax', 'cp'], warn = c.sb < 35 || c.r.inf < 0;
  set($('res'), main.map(cell).join('') + `<button id="trayB" class="${warn ? 'low' : ''}" data-act="tray" aria-expanded="${trayOpen}" aria-label="Every other store" data-tip="Influence, stability, war support, manpower, aether and more">${icon('chevron', 16)}</button>`); $('tray').hidden = !trayOpen; if (trayOpen) set($('tray'), rest.map(cell).join(''));
  set($('clock'), (net ? `<span class="room">Room ${esc(net.code)}</span>` : SPEEDS.map((v, x) => `<button data-speed="${v}" aria-pressed="${(holds.has('lesson') ? 0 : speed) === v}" aria-label="${v ? `Speed ${v}` : 'Pause'}" data-tip="${v ? `Run at ${v}x (key ${x})` : 'Pause and go on (space)'}">${v ? v + 'x' : icon('pause')}</button>`).join('')) + `<button data-tab="menu" aria-label="Menu" aria-pressed="${tab === 'menu'}" data-tip="Menu">${icon('gear')}</button>`);
  set($('nav'), NAV.map(([t, i, l, k]) => t === 'view' ? ['view', space ? 'planet' : 'galaxy', space ? 'World' : 'Galaxy', 'V'] : [t, i, l, k]).filter(([t]) => t === 'view' || t === 'more' || home(t)).map(([t, i, l, k]) => `<button data-key="${t}" data-nav="${t}" aria-pressed="${t === 'more' ? moreOpen || g === 'more' : g === t}" class="${dots[t] ? 'dot' : ''} n-${t}" data-tip="${l}, key ${k}">${icon(i, 24)}<span>${l}</span></button>`).join(''));
  $('more').hidden = !moreOpen; if (moreOpen) set($('more'), [...(slim ? GROUPS.powers.concat(GROUPS.story, GROUPS.realm.slice(1), GROUPS.forces.slice(1), GROUPS.nations.slice(1)) : []), ...GROUPS.more].filter(offered).map(([k, l]) => `<button data-key="${k}" data-tab="${k}">${icon({ stores: 'ma', menu: 'gear', space: 'fleet' }[k] || k, 24)}<span>${l}</span></button>`).join('') + `<button data-key="help" data-act="help">${icon('story', 24)}<span>How to play</span></button>${teach ? `<button data-key="teach" data-act="lessons">${icon('star', 24)}<span>Lessons</span></button>` : ''}`);
  const al = teach.on && !teach.needs ? [] : needs(), most = needsAll ? 20 : slim || document.body.dataset.panel === 'card' ? 1 : 3, burn = al.filter(n => n.w > 1).length; $('right').classList.toggle('busy', !!going);
  set($('needs'), al.length ? `<h3 data-key="nh"><span>${burn ? 'Needs you' : 'Next for you'}</span>${al.length > most || needsAll ? `<button data-act="allNeeds" aria-expanded="${needsAll}">${needsAll ? 'Fewer' : `${al.length - most} more`}</button>` : ''}</h3>${al.slice(0, most).map(needCard).join('')}` : '');
  set($('side'), sideBar(c)); ribbons($('side'));
  set($('tools'), `<div>${btn('zoom', icon('zoomin'), { args: [.8], aria: 'Closer' })}${btn('zoom', icon('zoomout'), { args: [1.25], aria: 'Further out' })}</div><div>${btn('home', icon('settlement'), { aria: 'Go to your capital' })}${space ? '' : btn('flat', icon(GFX.isFlat ? 'planet' : 'flat', 20), { aria: GFX.isFlat ? 'Back to the globe' : 'Lay the world flat' })}${space || slim ? '' : btn('north', icon('north', 20), { aria: 'Turn north up' })}${space ? '' : `<button data-act="modes" aria-expanded="${modesOpen}" aria-label="Map views and legend" data-tip="Map views and what the colours mean">${icon('maps', 20)}</button>`}</div>`);
  set($('modes'), space ? '' : modes()); pointers();
  const aim = sel.aim ? sel.aim === 'spear' || sel.aim === 'pincer' ? '#e0574a' : PATHS[POWERS[sel.aim].p].c : ui.brush ? '#d9b36c' : null, land = sel.landing && !sel.aim; $('aim').hidden = !aim && !land;
  if (aim || land) set($('aim'), `<span>${land ? '<b>Landing.</b> Press the territory to land in.' : ui.brush && !sel.aim ? `<b>${brushName(ui.brush)}.</b> Press territories one after another to add them to the queue.` : sel.aim === 'spear' ? '<b>Spearhead.</b> Pick the point to break through.' : sel.aim === 'pincer' ? '<b>Pincers.</b> Pick the point to surround.' : `<b>${POWERS[sel.aim].n}.</b> Pick ${{ own: 'your own land', foe: 'an enemy’s land', ley: 'a ley node', any: 'any place you can see' }[POWERS[sel.aim].tg]}.`}</span>${btn('unaim', ui.brush && !sel.aim ? 'Finish' : 'Cancel')}`);
  GFX.select({ tile: sel.tile, armies: sel.armies, sys: sel.sys, fleet: sel.fleet, aim, map: ui.view, grid: ui.grid, odds: oddsMap() });
}
const brushName = w => w === 'claim' ? 'Claiming land' : w === 'up' ? 'Growing territories' : w === 'work' ? 'Farms, mines and quarries' : BUILD[w] ? BUILD[w].n[era(civ().age)] : 'Building';
// What is under way needs nobody: one button for each kind of work with how much there is of it, and a list behind it.
let going = null;
function ongoing(c) {
  const row = (key, i, n, d, k, a, args, cls = '') => `<button class="out ${cls}" data-key="${key}" data-act="${a}" data-args="${esc(JSON.stringify(args))}">${i ? icon(i, 20) : ''}<span>${n}</span><small class="num">${d}</small>${k === null ? '' : `<i class="bar"><i style="width:${Math.max(0, Math.min(1, k)) * 100}%"></i></i>`}</button>`;
  const P = [...c.s.at].flatMap(([p, l]) => l.filter(i => W.sys[p].tiles[i].j).map(i => [p, i, W.sys[p].tiles[i].j])), claims = []; for (const p of new Set([c.home, GFX.p])) if (W.sys[p]) W.sys[p].tiles.forEach((t, i) => { if (t.j && t.j.o === me && t.o !== me) claims.push([p, i, t.j]); });
  const t = c.res && TECH[c.res], need = FOCUS_SEC * Math.min(4, W.pace) ** .6, away = W.armies.filter(a => a.o === me && (GFX.at !== 'planet' || a.p !== GFX.p));
  return [
    ['study', 'Realm', 'research', [t && row('res', 'research', t.n, clock((techCost(W, c, c.res) - (c.pr[c.res] || 0)) / Math.max(.01, c.rate.sci)), (c.pr[c.res] || 0) / techCost(W, c, c.res), 'open', ['research']), c.fo && row('foc', 'focus', FOCUS[c.fo].n, clock(need - c.fp), c.fp / need, 'open', ['focus']), c.wo && row('won', 'star', wonderName(c, c.wo.k), `${c.wo.st} of ${WONDERS[c.wo.k].st}`, c.wo.st / WONDERS[c.wo.k].st, 'open', ['realm', 'wonders'])].filter(Boolean)],
    ['works', 'Building', 'build', [...P, ...claims].map(([p, i, j]) => row(`w${p}-${i}`, '', j.k === 'claim' ? 'Settling ' + TERR[W.sys[p].tiles[i].t].n.toLowerCase() : j.k === 'up' ? tileName(p, i) + ' grows' : shopName(j.b, W.sys[p].tiles[i], c.age), clock(Math.max(0, j.d - j.p)), j.p / j.d, 'goto', [p, i])).concat((c.wq || []).map((q, x) => row(`q${x}`, '', q.w === 'claim' ? 'Settle ' + TERR[W.sys[q.p].tiles[q.i].t].n.toLowerCase() : q.w === 'up' ? tileName(q.p, q.i) + ' grows' : shopName(q.w, W.sys[q.p].tiles[q.i], c.age), 'Waiting', null, 'goto', [q.p, q.i], 'dim')))],
    ['training', 'Training', 'recruit', c.q.map((l, x) => row('t' + x, '', l.k === 'u' ? esc(c.tp[l.i]?.n || 'Division') : SHIPS[l.i].n, l.n < 0 ? 'Repeating' : l.n > 1 ? `×${l.n}` : '', l.p / (l.k === 'u' ? unitTime(l.u || c.tp[l.i]?.u || force(1)) : SHIPS[l.i].s), 'open', [l.k === 'u' ? 'recruit' : 'space']))],
    ['armies', 'Armies elsewhere', 'forces', away.map(a => row('a' + a.id, '', esc(a.n || 'Army'), `${plight(a)[0]}, ${W.sys[a.p].n}`, a.or, 'pickArmy', [a.id], a.f ? 'bad' : ''))],
    ['fleets', 'Fleets', 'fleet', W.fleets.filter(f => f.o === me).map(f => row('f' + f.id, '', `Fleet, ${fmt(fleetPower(W, f))}`, f.f ? 'In battle' : f.path.length ? 'Under way' : W.sys[f.at].n, null, 'pickFleet', [f.id], f.f ? 'bad' : ''))],
  ].filter(x => x[3].length);
}
function sideBar(c) {
  const l = ongoing(c), slim = narrow(), n = sum(l.map(x => x[3].length)), on = l.find(x => x[0] === going) || (going && slim && l[0]); if (!l.length) return '';
  const chips = slim ? `<button class="chip_" data-key="all" data-act="going" data-args='["${on ? on[0] : 'all'}"]' aria-expanded="${!!on}" aria-label="Under way: ${n}">${icon('ledger', 24)}<b class="num">${n}</b></button>` : l.map(([k, t, i, r]) => `<button class="chip_" data-key="${k}" data-act="going" data-args='["${k}"]' aria-expanded="${on?.[0] === k}" aria-label="${t}: ${r.length}" data-tip="${t}: ${r.length} under way">${icon(i, 24)}<b class="num">${r.length}</b></button>`).join('');
  return `<div class="chipsB" data-key="chips">${chips}</div>${on ? `<div class="outs" data-key="outs">${slim ? strip(l.map(([k, t, , r]) => [k, t, r.length]), on[0], v => `data-act="going" data-args='["${v}",1]'`) : `<h3>${on[1]}</h3>`}<div>${on[3].slice(0, 40).join('')}${on[3].length > 40 ? `<small class="rest">and ${on[3].length - 40} more</small>` : ''}</div></div>` : ''}`;
}
// ---- The armies on this world. Up to four stand as cards; more are gathered by front, so the bar says where the fighting is ----
// A fight at more than four to one is over in seconds: nothing to point at.
const easy = (p, i) => W.armies.some(a => a.o === me && a.p === p && a.at === i && a.ez === 1);
const oddsAt = (p, i) => odds(W.armies.filter(a => a.o === me && a.p === p && a.at === i), p, i), oddsText = x => { const r = x < 1 ? 1 / Math.max(.01, x) : x; return r > 9.95 ? '10+' : r.toFixed(1); };
// The state of an army in a word: [word, tone, icon]. Trouble comes first.
function plight(a) {
  if (a.f) { const x = oddsAt(a.p, a.at); return x < .8 ? ['Losing', 'bad', 'battle'] : x > 1.4 ? ['Winning', 'good', 'battle'] : ['Fighting', 'warn', 'battle']; }
  if (a.ret) return ['Falling back', 'bad', 'back']; if (a.su < .35) return ['Starving', 'bad', 'supply']; if (a.or < .35) return ['Worn out', 'warn', 'down']; if (a.path.length) return ['Marching', '', 'move']; if (a.su < .7) return ['Short of food', 'warn', 'supply'];
  if (a.or < .85) return ['Resting', '', 'pause']; if (a.pl) { const m = civ().plan[a.p]?.m; return [{ hold: 'Holding', push: 'Advancing', spear: 'Spearhead', pincer: 'Pincers', bleed: 'Lying in wait', raid: 'Raiding', depth: 'In depth' }[m] || 'On the plan', '', PLAN_[m]?.[1] || 'plans']; } return a.en > .1 ? ['Dug in', '', 'dig'] : ['Ready', '', 'shield'];
}
const WORRY = ['Losing', 'Starving', 'Falling back', 'Worn out', 'Fighting', 'Winning', 'Short of food', 'Marching'], worry = w => (WORRY.indexOf(w) + 99) % 99, shortNo = (a, x) => /^\d+\w+/.exec(a.n || '')?.[0] || ordinal(x + 1), bareName = a => esc((a.n || 'Army').replace(/^\d+\w+ /, ''));
// Which front an army stands on: the battle it is in, the enemy within two steps of it, or none.
let frontsAt = {};
function fronts(p) {
  if (frontsAt.W === W && frontsAt.p === p && Math.abs(W.t - frontsAt.t) < 1 && frontsAt.n === W.armies.length) return frontsAt.l; const S = W.sys[p], nb = sphere(S.f).nb, o = new Map(), foes = new Map(); for (const a of W.armies) if (a.p === p && a.o !== me && hostile(W, a.o, me) && GFX.sees(a.at) === 2) foes.set(a.at, a.o);
  const near = i => { for (const l of [[i], nb[i], nb[i].flatMap(j => nb[j])]) for (const j of l) { const q = foes.get(j) ?? S.tiles[j].o; if (q >= 0 && q !== me && hostile(W, me, q)) return q; } return -1; };
  for (const a of W.armies.filter(a => a.o === me && a.p === p).sort((a, b) => a.id - b.id)) { const e = a.f ? [foes.get(a.at), S.tiles[a.at].o].find(q => q >= 0 && q !== me) ?? -2 : near(a.at), k = 'f' + e; if (!o.has(k)) o.set(k, { k, foe: e, l: [] }); o.get(k).l.push(a); }
  const l = [...o.values()].sort((a, b) => b.l.some(x => x.f) - a.l.some(x => x.f) || b.foe - a.foe); for (const f of l) f.hot = [...new Set(f.l.filter(a => a.f).map(a => a.at))].sort((a, b) => oddsAt(p, a) - oddsAt(p, b)); frontsAt = { W, p, t: W.t, n: W.armies.length, l }; return l;
}
const ARMS = [['Foot', '#a9b57e'], ['Riders and armour', '#d9b36c'], ['Guns', '#c8705a'], ['Support', '#7f98a8']];
const arms = u => { const v = [0, 0, 0, 0]; u.forEach((n, k) => { if (n > 0) v[UNITS[k].line ? UNITS[k].g || 0 : 3] += n * (UNITS[k].line ? UNITS[k].v : 1); }); return v; }, armsBar = u => { const v = arms(u), s = sum(v) || 1; return `<i class="arms" aria-hidden="true">${v.map((n, k) => n ? `<i style="flex:${(n / s).toFixed(3)};background:${ARMS[k][1]}"></i>` : '').join('')}</i>`; };
const mostly = u => u.map((n, k) => [UNITS[k].line ? n * UNITS[k].v : 0, k]).sort((a, b) => b[0] - a[0])[0][1];
function dock(c) {
  if (GFX.at !== 'planet') return ''; const p = GFX.p, F = fronts(p), all = F.flatMap(f => f.l); if (!all.length) return ''; const m = leader(c, 'p', p), P = c.plan[p], on = all.filter(a => sel.armies.includes(a.id)), one = on.length === 1 ? on[0] : null, tier = era(c.age), slim = narrow(), byId = [...all].sort((a, b) => a.id - b.id), many = all.length > 4;
  const card = a => { const [w, tone, i] = plight(a); return `<button class="unit ${tone}" data-key="u${a.id}" data-unit="${a.id}" aria-pressed="${sel.armies.includes(a.id)}" aria-label="${esc(a.n || 'Army')}, ${w}, strength ${fmt(strength(W, a))}" data-tipf="army:${a.id}"><img alt="" src="${GFX.thumb('u', mostly(a.u), tier, c.c)}"><span class="u-n"><b>${shortNo(a, byId.indexOf(a))}</b> <i>${bareName(a)}</i></span><span class="u-s">${icon(i, 16)}<i>${w}${a.f && !slim ? `, ${tileName(p, a.at)}` : ''}</i></span><b class="num">${fmt(strength(W, a))}</b>${armsBar(a.u)}<i class="bar ${a.or < .35 ? 'bad' : 'good'}"><i style="width:${a.or * 100}%"></i></i></button>`; };
  const stack = f => {
    if (f.l.length < 2) return card(f.l[0]); const [w, tone, i] = f.l.map(plight).sort((a, b) => worry(a[0]) - worry(b[0]))[0], foe = W.civs[f.foe], n = f.l.length, b = f.hot.length, name = foe ? `Facing ${esc(NATURE[foe.f].land)}` : b ? 'Against free folk' : 'In reserve', say = b > 1 ? `${b} battles, ${w.toLowerCase()}` : w;
    return `<button class="unit front ${tone}" data-key="s${f.k}" data-front="${f.k}" aria-label="${name}: ${n} armies. ${say}"><span class="mk">${foe ? flag(foe, 34) : icon(b ? 'battle' : 'shield', 32)}<i class="pin num" aria-hidden="true">${n}</i></span><span class="u-n"><b>${name}</b></span><span class="u-s">${icon(i, 16)}<i>${say}</i></span><b class="num">${fmt(sum(f.l.map(a => strength(W, a))))}</b></button>`; };
  const shown = many ? F.filter(f => f.l.some(a => sel.armies.includes(a.id))) : F;
  return `${on.length ? orderBar(c, p, P, on, one) : ''}<div class="cards" data-key="cards">${m && !slim ? `<button class="boss" data-key="boss" data-act="open" data-args='["plans","staff"]' aria-label="${esc(named(m))}, who commands here" data-tip="${esc(`<h3>${esc(named(m))}</h3><p>Leads every army on ${W.sys[p].n}. Rank ${m.lv}.</p>`)}">${portrait(m, c, 62)}</button>` : ''}${shown.flatMap(f => f.l.map(card)).join('')}${many ? F.filter(f => !shown.includes(f)).map(stack).join('') : ''}</div>`;
}
// Orders for whatever is selected, and only then. A plan is the whole front's, staff orders are for one army in a fight.
function orderBar(c, p, P, on, one) {
  const hot = one && one.f, ord = (key, a, args, i, n, tip, o = '') => `<button class="ord" data-key="${key}" data-act="${a}" data-args="${esc(JSON.stringify(args))}" data-tip="${esc(tip)}" ${o}>${icon(i, 24)}<span>${n}</span></button>`;
  const plan = Object.entries(PLAN_).map(([k, [n, i, t, s]]) => ord('p-' + k, k === 'spear' || k === 'pincer' ? k : 'planAll', k === 'spear' || k === 'pincer' ? [] : [k], i, s, `<h3>${n}</h3><p>${t}</p><small>A war plan for ${W.sys[p].n}. The selected armies follow it.</small>`, `aria-pressed="${P?.m === k && on.some(a => a.pl)}" aria-label="${n}"`)).join('');
  const staff_ = hot ? ORDERS.filter(o => c.age >= (o.age || 0) && !noOrder(W, one, o)).slice(0, 4).map(o => `<button class="ord" data-key="s-${o.k}" data-act="staff" data-args='[${one.id},"${o.k}"]' aria-label="${o.n}, ${o.cp} command points" data-tipf="staff:${one.id},${o.k}">${icon(STAFF_[o.k] || 'star', 24)}<span>${o.n}</span><b class="num">${o.cp}</b></button>`).join('') : '';
  return `<div class="orders plate lite" data-key="orders"><p><b>${one ? esc(one.n || 'Army') : on.length + ' armies'}</b><small>${hot ? `In battle, ${plight(one)[0].toLowerCase()}` : narrow() ? 'Tap land to march' : 'Press land to march there'}</small></p><div class="ords_" data-key="ol">${hot ? ord('fight', 'clash', [p, one.at], 'battle', 'Battle', '<h3>The battle</h3><p>Tactics, odds and the choice to take the field yourself.</p>') : ''}${staff_}${hot ? '' : plan}${one ? ord('more', 'armyMore', [], 'more', 'Details', '<h3>Details</h3><p>Make-up, tactic, supply and history of this army.</p>') : ''}</div>${btn('done', icon('close'), { cls: 'x bare', aria: 'Let go' })}</div>`;
}
// ---- Battles away from the eye: a pointer at the edge of the view that travels there when pressed ----
const PTS = document.createElement('div'); PTS.id = 'points'; let pts = [];
function pointers() { // which there are; frame() keeps them in place
  $('hud').prepend(PTS); pts = document.body.dataset.panel && document.body.dataset.panel !== 'card' ? [] : [...battlesNow().filter(([p, i]) => !easy(p, i)).map(([p, i]) => ({ k: `b${p}-${i}`, p, i, n: tileName(p, i), i_: 'battle', x: oddsAt(p, i) })).sort((a, b) => a.x - b.x), ...W.strikes.filter(s => s.k !== undefined && s.d === me).map(s => ({ k: 's' + s.id, p: s.p, i: s.i, n: BOMBS[s.k].n, i_: 'nuke', x: 0 })), ...(civ().rd && civ().rd.till > W.t ? [{ k: 'raid', p: civ().rd.p, i: civ().rd.i, n: 'Raiders', i_: 'skull', x: 0 }] : [])].slice(0, 6);
  set(PTS, pts.map(q => { const far = GFX.at !== 'planet' || q.p !== GFX.p; return `<button data-key="${q.k}" class="${q.x < .8 ? 'bad' : q.x > 1.4 ? 'good' : 'warn'}${far ? ' far' : ''}" data-act="travel" data-args="[${q.p},${q.i}]" aria-label="${esc(q.n)}${far ? ` on ${W.sys[q.p].n}` : ''}. Go there" data-tip="${esc(`<h3>${q.n}</h3><p>${far ? `On ${W.sys[q.p].n}. ` : ''}${q.i_ === 'battle' ? `${q.x < 1 ? `${oddsText(q.x)} to 1 against you` : `${oddsText(q.x)} to 1 for you`}. ` : ''}Press to go there.</p>`)}"><i class="tip_"></i>${icon(q.i_, 24)}${far ? `<span>${W.sys[q.p].n}</span>` : ''}</button>`; }).join('')); placePointers();
}
function placePointers() {
  if (!pts.length || !GFX.where) { if (!GFX.where) PTS.hidden = true; return; } PTS.hidden = false; const slim = narrow(), R = { l: inTo.l + 30, r: innerWidth - (slim ? 34 + (inTo.r || 0) : 34 + (inTo.r || $('right').offsetWidth + 12)), t: inTo.t + 30, b: innerHeight - inTo.b - 34 }, cx = (R.l + R.r) / 2, cy = (R.t + R.b) / 2; let k = 0;
  const at = [];
  for (const [n, q] of pts.entries()) {
    const e = PTS.children[n]; if (!e) continue; if (GFX.at !== 'planet' || q.p !== GFX.p) { e.hidden = false; e.style.transform = `translate(${R.r - e.offsetWidth + 22}px,${R.t + 60 + 52 * k++}px)`; continue; }
    const w = GFX.where(q.i); if (!w) { e.hidden = true; continue; } const dx = w.x - cx, dy = w.y - cy, out_ = w.behind || w.x < R.l - 26 || w.x > R.r + 26 || w.y < R.t - 26 || w.y > R.b + 20; e.hidden = !out_; if (!out_) continue;
    const s = Math.min(dx ? (dx > 0 ? R.r - cx : R.l - cx) / dx : 1e9, dy ? (dy > 0 ? R.b - cy : R.t - cy) / dy : 1e9), x = cx + dx * s, y = cy + dy * s; if (at.some(([u, v]) => Math.hypot(u - x, v - y) < 46)) { e.hidden = true; continue; } at.push([x, y]); e.style.transform = `translate(${Math.round(x - 22)}px,${Math.round(y - 22)}px)`; e.firstChild.style.transform = `rotate(${Math.atan2(dy, dx)}rad) translateX(27px)`;
  }
}
// The small card of one battle: who, how it goes, and the two or three things that change it.
function clashCard() {
  const [p, i] = sel.clash || [], s = W.sys[p], t = s?.tiles[i], c = civ(), mine_ = W.armies.filter(a => a.o === me && a.p === p && a.at === i && a.f), foes = W.armies.filter(a => a.p === p && a.at === i && hostile(W, a.o, me)); if (!mine_.length) return null;
  const a = mine_[0], b = foes[0], D = W.civs[b ? b.o : t.o], x = oddsAt(p, i), m = leader(c, 'p', p), n = D && b ? leader(D, 'p', p) : null, can = ORDERS.filter(o => c.age >= (o.age || 0)), two = twins([[m, c], [n, D]]), org = l => l.length ? sum(l.map(q => q.or)) / l.length : 1;
  const side = (C, l, who, g) => `<div>${who && C ? portrait(who, C, 52, C !== c && two(who, C)) : C ? flag(C, 44) : icon('garrison', 40)}<span><b>${C ? C === c ? 'You' : esc(C.n) : 'The defenders'}</b><small class="num">${fmt(sum(l.map(q => strength(W, q))) + g)} strong</small><i class="bar ${org(l) < .35 ? 'bad' : 'good'}"><i style="width:${org(l) * 100}%"></i></i></span></div>`;
  return [`Battle: ${tileName(p, i)}`, `<div class="clash"><div class="sides_">${side(c, mine_, m, 0)}${side(D, foes, n, b ? 0 : t.g)}</div><div class="tug" style="--a:${c.c};--b:${D ? D.c : '#a89878'}" role="img" aria-label="${oddsWord(x)}"><i style="width:${Math.max(4, Math.min(96, x / (1 + x) * 100))}%"></i></div><p class="${x < .8 ? 'low' : x > 1.4 ? 'fx' : ''}"><b>${oddsWord(x)}</b>, ${x < 1 ? `${oddsText(x)} to 1 against you` : `${oddsText(x)} to 1`}. ${x < .8 ? 'Bring another army from a second side, spend a staff order, or change the tactic.' : x > 1.4 ? 'They will break if nothing changes.' : 'It can go either way.'}</p>
    ${!net && !easy(p, i) && pitched(W, p, i, me) ? `<button class="k-primary" data-act="takeField" data-args="[${p},${i}]">Command it yourself</button>` : ''}<div class="ords_">${can.map(o => `<button class="ord" data-key="c-${o.k}" data-act="staff" data-args='[${a.id},"${o.k}"]' ${noOrder(W, a, o) ? 'disabled' : ''} data-tipf="staff:${a.id},${o.k}">${icon(STAFF_[o.k] || 'star', 24)}<span>${o.n}</span><b class="num">${o.cp}</b></button>`).join('')}</div><div class="row"><button data-act="open" data-args='["battle","${p}:${i}"]'>Tactics and details</button><button data-act="pickAll" data-args='${JSON.stringify([mine_.map(a => a.id)])}'>Select ${mine_.length > 1 ? 'the armies' : 'the army'}</button></div></div>`, 'card'];
}
PANELS.clash = clashCard;

// ---- What the map shows: the four everyday views, the rest behind More, and what the colours mean ----
const VIEW_ = { land: ['The land', 'leaf'], terrain: ['Terrain', 'mine'], political: ['Political', 'territory'], nations: ['Nations', 'territory'], relations: ['Relations', 'diplomacy'], economy: ['Economy', 'cr'], supply: ['Supply', 'support'], growth: ['Growth', 'housing'], order: ['Order', 'sb'], paths: ['Paths', 'p1'], elements: ['Elements', 'p9'], yields: ['Yields', 'fo'] };
const mainViews = () => { const v = GFX.views, l = ['political', 'terrain', 'economy', 'supply'].filter(k => v.includes(k)); return l.length === 4 ? l : ['land', 'nations', 'yields', 'supply'].filter(k => v.includes(k)); }, viewName = v => VIEW_[v]?.[0] || v[0].toUpperCase() + v.slice(1);
let modesOpen = false, modesMore = false;
function legend(v) { let l = []; try { l = GFX.legend?.(v) || []; } catch (x) { console.error(x); } return l.length ? `<div class="keys">${l.map(k => `<span><i style="background:${esc(k.colour)}"></i>${esc(k.label)}</span>`).join('')}</div>` : ''; }
function modes() {
  const v = ui.view, M = mainViews(), rest = GFX.views.filter(k => !M.includes(k)), b = k => `<button data-key="v-${k}" data-act="mapView" data-args='["${k}"]' aria-pressed="${v === k}">${icon(VIEW_[k]?.[1] || 'maps', 24)}<span>${viewName(k)}</span></button>`, away = v !== M[0], key = legend(v);
  if (!modesOpen) return away ? `<div class="legend"><button class="bare nm_" data-act="modes" aria-label="${viewName(v)}: what the colours mean">${viewName(v)}</button>${away ? `<button class="bare" data-act="mapView" data-args='["${M[0]}"]' aria-label="Back to ${viewName(M[0])}">${icon('close', 16)}</button>` : ''}${key}</div>` : '';
  return `<div class="plate lite modes_"><div class="head"><b>Map</b><button class="bare" data-act="modes" aria-label="Close">${icon('close')}</button></div><div class="grid4">${M.map(b).join('')}</div>${modesMore ? `<div class="grid4">${rest.map(b).join('')}</div>` : ''}<button class="plain" data-act="modesMore" aria-expanded="${modesMore}">${modesMore ? 'Fewer views' : 'More views'}</button>${key}</div>`;
}
function screen() {
  let p = null; try { p = tab && PANELS[tab] ? PANELS[tab]() : null; } catch (x) { console.error(x); p = ['Something is wrong', '<p>This screen could not be drawn. Close it and try again.</p>']; }
  if (tab && !p) { tab = null; pickNone(); } const el = $('panel'); el.hidden = !p; const size = !p ? '' : p[2] === true ? 'wide' : p[2] || (CARDS_ON_MAP.includes(tab) ? 'card' : ''); document.body.dataset.panel = size || (p ? 'drawer' : ''); document.body.dataset.tab = p ? tab : ''; GFX.rest?.(size === 'full'); if (!p) { drawn = ''; return; }
  const key = tab + (ui.sub[tab] || ''), fresh = drawn !== key, l = GROUPS[groupOf(tab)]; el.className = 'plate ' + size; set($('title'), p[0]);
  set($('group'), l && l.length > 1 && groupOf(tab) !== 'more' ? strip(l.filter(offered), tab, v => `data-tab="${v}"`) : '');
  set($('first'), ui.first && ui.first[0] === key ? `<p>${ui.first[1]}</p><button class="bare" data-act="gotIt" aria-label="Understood">${icon('check')}</button>` : ''); set($('body'), `<div class="gap">${p[1]}</div>`); if (fresh) { drawn = key; $('body').scrollTop = 0; const n = $('body').querySelector('.node.now, .node.k-sel'), tr = n && n.closest('[data-pan]'); if (tr) { tr.scrollTop = n.offsetTop - (narrow() ? 10 : tr.clientHeight / 2 - 60); tr.scrollLeft = n.offsetLeft - tr.clientWidth / 2 + 60; } for (const on of $('body').querySelectorAll('.tabs [aria-pressed=true]')) if (!on.closest('.ribbon')) on.parentElement.scrollLeft = on.offsetLeft - 90; } ribbons(el);
}
function refresh(part) {
  if (!W || battle || !$('start').hidden) return; const c = civ(); if (!c || !c.s) return; if (!c.s.at) lands(W); if (held) return;
  if (part !== 1) frameHud(); if (part !== 0) { screen(); set($('dock'), dock(c)); } if (tipShown && tipEl) { const h = tipHtml(tipEl); if (tipEl.isConnected && h) set($('tipbox'), h.startsWith('<') ? h : `<p>${h}</p>`); else hideTip(); } insets(); mini();
}
// Which territories each people holds, for a world that arrived in pieces. census() does this too, with everything else.
function lands(W) { for (const c of W.civs) if (c.s) Object.defineProperty(c.s, 'at', { value: new Map(), enumerable: false, configurable: true }); W.sys.forEach((s, p) => s.tiles.forEach((t, i) => { const m = t.o >= 0 && W.civs[t.o].s?.at; if (m) { const l = m.get(p); l ? l.push(i) : m.set(p, [i]); } })); }
// Beside a selected army: how each attack it could make would go.
function oddsMap() {
  const l = W.armies.filter(a => a.o === me && sel.armies.includes(a.id)); if (!l.length || GFX.at !== 'planet' || sel.aim) return null; const p = l[0].p, o = []; if (p !== GFX.p) return null; const s = W.sys[p], nb = sphere(s.f).nb;
  for (const j of new Set(l.flatMap(a => nb[a.at]))) { const t = s.tiles[j], c = civ(); if (c.who && !seenTile(c, p, j)) continue; if ((t.o !== WILD && t.o !== me && hostile(W, me, t.o)) || W.armies.some(b => b.p === p && b.at === j && hostile(W, b.o, me))) o.push([j, odds(l.filter(a => nb[a.at].includes(j)), p, j)]); } return o;
}
// The camera's centre slides over when something covers a side of the map; whole-screen pages leave it where it was.
const inset = { l: 0, r: 0, t: 0, b: 0, x: 0 }; let inTo = { ...inset }, slid = '';
function insets(now) { const z = document.body.dataset.panel, low = 64, dk = $('dock').offsetParent ? $('dock').offsetHeight + 8 : 0, h = $('panel').hidden || z === 'full' ? 0 : $('panel').offsetHeight; if (z !== 'full') inTo = narrow() ? { l: 56, r: innerHeight < 520 ? h ? 396 : 282 : 0, t: innerWidth < 760 && innerHeight > 519 ? 106 + ($('needs').offsetParent ? $('needs').offsetHeight : 0) : 52, b: h && innerWidth < innerHeight ? h + low : low + dk } : { l: z === 'drawer' ? 456 : z === 'wide' ? 440 : 262, r: z === 'card' ? 424 : z !== 'wide' ? 308 : 0, t: 56, b: low + dk }; inTo.x = narrow() ? 0 : inTo.r - inTo.l; if (now) slide(1); }
function slide(k) { for (const s in inset) inset[s] += (inTo[s] - inset[s]) * k; const key = Object.values(inset).map(Math.round).join(); if (key !== slid) { slid = key; GFX.inset({ ...inset }); } }

// ---- The small map ----
const atlas = {}, MW = 232, MH = 116; let miniT = 0;
// For every pixel of a flat map, the territory under it. Walking from the last answer to the next is nearly free.
function chartOf(f) {
  if (atlas[f]) return atlas[f]; const { pts, nb } = sphere(f), out = new Uint16Array(MW * MH); let at = 0, row = 0;
  for (let y = 0; y < MH; y++) { const la = Math.PI / 2 - (y + .5) / MH * Math.PI, ca = Math.cos(la), sa = Math.sin(la); at = row; for (let x = 0; x < MW; x++) { const lo = Math.PI - (x + .5) / MW * 2 * Math.PI, vx = ca * Math.cos(lo), vz = ca * Math.sin(lo), d = i => pts[i][0] * vx + pts[i][1] * sa + pts[i][2] * vz; let best = d(at), go = true; while (go) { go = false; for (const j of nb[at]) { const q = d(j); if (q > best) { best = q; at = j; go = true; } } } if (!x) row = at; out[y * MW + x] = at; } } return atlas[f] = out;
}
const rgb = {}, rgbOf = h => rgb[h] ||= [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const starAt = s => [MW / 2 + s.x * 1.05, MH / 2 + s.y * .52], flatAt = ([a, b, z]) => [(Math.PI - Math.atan2(z, a)) / (2 * Math.PI) * MW, (Math.PI / 2 - Math.asin(b)) / Math.PI * MH];
function mini(force) {
  const cv = $('mini'); if (!W || !cv.offsetParent || (!force && performance.now() - miniT < 1000)) return; miniT = performance.now(); const x = cv.getContext('2d'), c = civ();
  if (GFX.at === 'galaxy') { x.fillStyle = '#0a0d10'; x.fillRect(0, 0, MW, MH); for (const [i, s] of W.sys.entries()) { const [a, b] = starAt(s), o = s.o >= 0 && c.seen.includes(i) ? W.civs[s.o] : null; x.fillStyle = o ? o.c : '#5d625f'; x.fillRect(a - (o ? 1.5 : .5), b - (o ? 1.5 : .5), o ? 3 : 1, o ? 3 : 1); } const h = starAt(W.sys[c.home]); x.strokeStyle = '#f1e6c8'; x.strokeRect(h[0] - 4, h[1] - 4, 8, 8); return; }
  const s = W.sys[GFX.p]; if (!s || !s.tiles.length) return; const m = chartOf(s.f), im = x.createImageData(MW, MH), d = im.data;
  for (let k = 0; k < m.length; k++) { const i = m[k], t = s.tiles[i], u = s.tiles[m[k % MW === MW - 1 ? k : k + 1]], v = s.tiles[m[Math.min(m.length - 1, k + MW)]], seen = !c.who || seenTile(c, GFX.p, i), q = !seen ? [16, 19, 22] : t.o >= 0 ? rgbOf(W.civs[t.o].c) : t.t ? [74, 76, 62] : [20, 38, 52], g = seen && (u.o !== t.o || v.o !== t.o) && (t.o >= 0 || u.o >= 0 || v.o >= 0) ? .4 : t.o >= 0 ? t.t ? .82 : .5 : 1; d[k * 4] = q[0] * g; d[k * 4 + 1] = q[1] * g; d[k * 4 + 2] = q[2] * g; d[k * 4 + 3] = 255; }
  x.putImageData(im, 0, 0); const P = sphere(s.f).pts;
  for (const a of W.armies) if (a.p === GFX.p && (a.o === me || GFX.sees(a.at) === 2)) { const [u, v] = flatAt(P[a.at]); x.fillStyle = a.f ? '#ff6a55' : a.o === me ? '#fff8e4' : '#0b0d0f'; x.fillRect(u - 1.5, v - 1.5, 3, 3); }
  const f = GFX.focus?.(); if (f) { const [u, v] = flatAt(f), w = Math.min(MW, Math.max(16, (f[3] || 20) * 2.2)), h = w * .55; x.strokeStyle = '#f1e6c8'; for (const o of [-MW, 0, MW]) x.strokeRect(Math.round(u - w / 2 + o) + .5, Math.round(v - h / 2) + .5, Math.round(w), Math.round(h)); }
}
$('mini').addEventListener('pointerdown', e => {
  const r = $('mini').getBoundingClientRect(), x = clamp((e.clientX - r.left) / r.width * MW | 0, 0, MW - 1), y = clamp((e.clientY - r.top) / r.height * MH | 0, 0, MH - 1);
  if (GFX.at === 'galaxy') { let b = 0, bd = 1e9; W.sys.forEach((s, i) => { const [u, v] = starAt(s), q = (u - x) ** 2 + (v - y) ** 2; if (q < bd) { bd = q; b = i; } }); GFX.look(b); } else GFX.look(chartOf(W.sys[GFX.p].f)[y * MW + x]); setTimeout(() => mini(true), 700);
});

// ---- Things that happen ----
// Moments that come once in a world, whatever else is saved about it.
const worldKey = () => W.sys[0].n + W.sys.at(-1).n + me, onceDone = (() => { try { return JSON.parse(store_('t3-once')) || {}; } catch { return {}; } })();
function once(k) { const w = worldKey(); if ((onceDone[w] ||= []).includes(k)) return false; onceDone[w].push(k); for (const old of Object.keys(onceDone).slice(0, -12)) delete onceDone[old]; store_('t3-once', JSON.stringify(onceDone)); return true; }
// A painted scene belongs to its time: no knights in the space age. Eras: 0 ancient, 1 medieval, 2 industrial, 3 orbital.
const ERA_ = { settlement: [0, 1], council: [0, 1], battle: [1], siege: [1], launch: [2, 3], colony: [3], contact: [3], crisis: [3] };
const plate = k => { const u = scene(k, narrow()), at = u && ERA_[/scenes\/(.+?)(-s)?\.webp/.exec(u)[1]]; return u && (!at || !W || at.includes(eraOf(civ()))) ? `<div class="art" role="img" aria-label="${esc(PLATES[k] || '')}" style="background-image:url('${u}')"></div>` : ''; };
// ---- Milestones: the first time a great thing happens, the world holds its breath for it. What happened comes from W.mile; each is shown once ----
// key: [small line, title, what it means, sound, scene (or a function giving one)]. A scene is used only where it fits; otherwise the camera goes to the real place.
const MOMENT = {
  start: (m, c) => [`The first fire of ${esc(c.n)}`, esc(FACTIONS[c.f].cap), esc(m.x), 'age', 'settlement'],
  held: (m, c) => ['The first raid', 'They were beaten off', `Raiders came for ${esc(m.x)} and went home with nothing. They will be back, stronger, wherever nobody stands guard.`, 'good'],
  burned: (m, c) => ['The first raid', 'They came at night', `Raiders have plundered ${esc(m.x)}. A few soldiers standing there would have turned them away.`, 'war'],
  age: (m, c) => ['A new age begins', `The ${ageName(c).replace(/^The /, '')}`, ageText(c), 'age'],
  contact: (m, c) => m.n ? ['A voice from another star', esc(W.civs[m.f]?.n || m.x), 'For all of history the sky was silent. Now it has answered, in a language nobody here has ever heard. They can be traded with, courted, or fought.', 'good'] : ['First contact', 'You are not alone', `Scouts have found the borders of ${esc(W.civs[m.f]?.n || 'another people')}. They have fires, laws and plans of their own. From now on, whatever you do, somebody is watching.`, 'good'],
  war: (m, c) => ['The first war', esc(m.x), 'Until today your quarrels ended at the border. Weariness will grow with every month of it, so know what you want before you march.', 'war', eraOf(c) === 1 ? 'battle' : ''],
  battle: (m, c) => ['The first victory', esc(m.x), 'The songs about today will be longer than the battle was. Those who fought are harder now, and their commander has learned something.', 'good', eraOf(c) === 1 ? 'battle' : ''],
  ground: (m, c) => ['The first conquest', esc(m.x), 'The people there did not ask for you. Resistance fades with time, soldiers and a light hand.', 'good', eraOf(c) === 1 ? 'siege' : ''],
  capital: (m, c) => ['A capital falls', esc(m.x), 'Their banners come down in front of a silent crowd. Whoever is left of them is nearly beaten, and every other people has taken note.', 'good', eraOf(c) === 1 ? 'siege' : ''],
  colony: (m, c) => ['The first colony', `A home on ${esc(W.sys[m.p]?.n || 'another world')}`, 'A few hundred people, one door against the vacuum, and a sky with the wrong stars. Whatever happens to the old world now, it is no longer the only one.', 'age', [1, 2, 6].includes(W.sys[m.p]?.b) ? 'colony' : ''],
  wonder: (m, c) => ['The first wonder', esc(m.x), 'Nobody who carried its stones will be remembered by name, and everybody will remember the stones.', 'age'],
  atom: (m, c) => ['Nuclear dawn', esc(m.x), 'Every war from now on has a different ending in it. Count warheads before you count armies.', 'siren'],
  nuke: (m, c) => ['The first warhead is used', esc(m.x), 'The light was seen on three continents. It cannot be unseen.', 'nuke'],
  league: (m, c) => ['The world against you', esc(m.x), 'You frightened them into friendship with each other. They march in a little over a minute. Make peace with one of them, or make ready for all.', 'war', eraOf(c) < 2 ? 'council' : ''],
  crisis: (m, c) => ['A crisis for every people', esc(m.x), 'This does not care about borders. Nobody will end it alone.', 'siren', W.cris && !CRISES[W.cris.i].cure ? 'crisis' : ''],
  saved: (m, c) => ['The crisis is over', esc(m.x), 'You are still here, all of you, blinking at each other over the wreckage. For a moment nobody remembers what the wars were about.', 'good'],
  lost: (m, c) => ['The crisis has passed', esc(m.x), 'It took what it came for. What is left has to be enough to begin again.', 'war'],
  loom: (m, c) => ['The last great work', esc(m.x), 'If it is finished, history has a winner. Everybody can see it from everywhere.', 'age'],
  launch: (m, c) => ['The first launch', 'Upwards', `The whole of ${esc(W.sys[c.home].n)} stopped to watch. ${esc(c.n)} is no longer a people of one world. Press Galaxy to see where the road leads.`, 'age', 'launch'],
};
let moments = [], since = 0, showing = null;
function gather() {
  for (const m of W.mile || []) if (m.t > since && (m.c === me || m.c < 0) && MOMENT[m.k] && once(`m-${m.k}${m.n ?? ''}`)) moments.push(m); const c = civ();
  if (c.age >= 6 && (c.age >= 7 || W.fleets.some(f => f.o === me)) && once('launch')) moments.push({ k: 'launch', t: W.t, p: c.home, i: c.cap });
  // Never over a battle, a window, a screen or a half-given order; the lessons come first too.
  if (!showing && moments.length && !battle && !$('dlg').open && !held && !teach.on && !document.getElementById('banner') && !sel.aim && !sel.landing && !ui.brush && !sel.armies.length && (!tab || CARDS_ON_MAP.includes(tab)) && !moreOpen) showMoment(moments.shift());
}
function showMoment(m) {
  const c = civ(), [over_, title, text, snd, art_] = MOMENT[m.k](m, c), pic = art_ && scene(art_, narrow()), foe = m.f !== undefined ? W.civs[m.f] : null, goal = c.age < 4 && GOALS[c.goal], to = AGES[c.age + 1], calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  if (m.p !== undefined && W.sys[m.p]?.tiles.length) travel(m.p, m.i, 7); const b = showing = document.createElement('section'); b.id = 'moment'; b.className = `${pic ? 'art_' : ''} m-${m.k}`; b.setAttribute('role', 'dialog'); b.setAttribute('aria-labelledby', 'mTitle'); b.tabIndex = -1;
  b.innerHTML = `${pic ? `<div class="pic_" style="background-image:url('${pic}')" role="img" aria-label="${esc(PLATES[art_] || '')}"></div>` : ''}<div class="say_"><div class="arms_">${banner(c, 84)}${foe && foe !== c ? banner(foe, 84) : ''}</div><small>${over_}. ${year(c)}</small><h1 id="mTitle">${title}</h1><p>${text}</p>${goal ? `<p class="next_">Next: ${goal.t}.</p>` : to ? `<p class="next_">Next: the ${to.n}. ${Math.min(4, techDone(c, c.age))} of 4 discoveries made.</p>` : ''}<button class="k-primary">Go on</button></div>`;
  document.body.append(b); $('hud').classList.add('hush'); $('hud').inert = true; hold('moment', true); hideTip(); Snd.play(snd); b.focus({ preventScroll: true });
  let t = 0; const close = () => { clearTimeout(t); if (!b.isConnected) return; b.classList.add('off'); setTimeout(() => b.remove(), calm ? 0 : 350); showing = null; $('hud').classList.remove('hush'); $('hud').inert = false; hold('moment', false); refresh(); }, wait = () => { clearTimeout(t); if (!calm) t = setTimeout(close, 16000); };
  b.addEventListener('click', close); b.addEventListener('keydown', e => { if (['Escape', 'Enter', ' '].includes(e.key)) { e.preventDefault(); close(); } e.stopPropagation(); }); b.addEventListener('pointerenter', () => clearTimeout(t)); b.addEventListener('pointerleave', wait); wait(); b.end = close;
}
const LOUD = [[/declared war on you|declares war on you/i, 'War'], [/A League/i, 'A League forms']];
function news() {
  const c = civ(); if (!c) return; gather();
  for (const m of c.msg) if (m.id > lastMsg) {
    lastMsg = m.id; if (W.t < 1 && m.k === 'info') continue; const at = m.p !== undefined && (m.i === undefined || W.sys[m.p]?.tiles.length) && (m.i === undefined || seenTile(c, m.p, m.i)) ? m : null, loud = LOUD.find(([r]) => r.test(m.x)); toast(m.x, m.k, at || {});
    if (loud && !moments.length && !showing) herald(loud[1], esc(m.x), 'war'); if (m.k !== 'info') Snd.play(m.k === 'nuke' ? 'siren' : m.k === 'foe' || m.x.includes('declared war') ? 'war' : m.k === 'good' ? 'good' : 'bad');
  }
   if (c.dead && !over) { over = true; end(false, 'Your last city has fallen. History will remember the name, perhaps.'); }
  if (W.over && !over) { over = true; const w = W.civs[W.over.c], mine_ = W.over.c === me; if (mine_) { mark('win', W.over.k + (W.over.p ?? '')); witness(); } end(mine_, W.over.k === 'loom' ? `${w.n} finished ${wonderName(w, 10)} and became a Type III civilisation.` : W.over.k === 'heaven' ? `Five gods stood up for ${w.n} at once. The sky opened, and it was full of friends.` : W.over.k === 'accord' ? `Every people alive calls ${w.n} friend. There is nobody left to fight, and nobody misses it.` : `${w.n} is the only free people left under the stars.`); }
}
// A window. A leading <h2> becomes its title; a scene name puts a picture under it. Answers with the data-v of the button pressed, or null.
function dialog(html, wide, pic) {
  const d = $('dlg'), t = /^\s*<h2>([\s\S]*?)<\/h2>/.exec(html); if (d.open) d.close(); hideTip(); const shown = pic ? plate(pic) : ''; d.className = `plate ${wide === true ? shown || html.includes('"three"') ? 'wide' : 'mid' : wide || ''}`; d.innerHTML = `${t ? `<header><h2>${t[1]}</h2></header>` : ''}${shown}<div class="gap">${t ? html.slice(t[0].length) : html}</div>`; d.showModal(); d.tabIndex = -1; d.focus(); hold('dialog', true);
  return new Promise(done => { d.onclose = () => { hold('dialog', false); hideTip(); done(null); }; d.onclick = e => { const b = e.target.closest('[data-v]'); if (b && !b.disabled) { done(b.dataset.v); d.close(); } }; });
}
const ART_ = [[/plague|sick|fever|quarantine/i, 'plague'], [/ship drifts|harbour|sail|fleet|port\b/i, 'harbour'], [/harvest|farm|seed|grain|silo|winter|field/i, 'farm'], [/temple|god|heretic|prophet|saint|miracle|choir/i, 'temple'], [/comet|storm|flood|earthquake|volcan|sky/i, 'omen'], [/ruin|buried|tomb|ancient|dig/i, 'ruins'], [/market|merchant|trade|bank|wealth|guild/i, 'market'], [/soldier|army|general|battle|war\b|duel/i, 'battle'], [/crown|queen|king|heir|throne/i, 'coronation'], [/reactor|bomb|warhead/i, 'nuke'], [/star|orbit|moon|signal|probe|colony/i, 'space'], [/machine|laborator|scientist|experiment|engine|computer/i, 'lab'], [/family|village|elder|stranger|child/i, 'village']];
const artFor = t => (ART_.find(([r]) => r.test(t)) || [0, 'council'])[1];
const change = (n, u) => `<b class="${n < 0 ? 'low' : 'fx'}">${n < 0 ? '−' : '+'}${fmt(Math.abs(n))}</b> ${u}`;
const temper = o => o > 60 ? 'Devoted' : o > 25 ? 'Friendly' : o > -10 ? 'Measured' : o > -40 ? 'Cold' : 'Hostile';
const relation = (o, v = Math.round(clamp(o, -100, 100))) => `<div class="relation"><span>Relations</span><b class="num ${o < 0 ? 'low' : 'fx'}">${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}</b><div class="scale"><i style="left:${50 + v / 2}%"></i></div></div>`;
// What an answer to a letter would do, in the simulation's own numbers where it offers them. [text, good 1 / bad -1 / 0]
function results(o, yes) {
  return consequences(W, civ(), o, yes).lines.map(x => [x.replace(/\.$/, ''), /pay|lose|−|to attack|at war|against you/.test(x) ? -1 : /gain|learn|\+|truce|no wish|home|allies|pact/.test(x) ? 1 : 0]);
}
const CARDS_ = {
  async eventCard() { const ev = civ().ev; if (!ev) return; const e = EVENTS[ev.i], k = COST(civ().age), v = await dialog(`<h2>${e.n}</h2><p class="lead">${esc(told(W, civ(), e.t, ev))}</p>${e.o.map((o, i) => `<button class="choice" data-v="${i}">${o[0]}<small>${[...Object.entries(o[1]).map(([r, n]) => change(n * (r === 'inf' || r === 'ae' ? Math.min(1, k) : k), (RES[r] || r).toLowerCase())), ...(o[2] ? [fxText(o[2]) + ' for a while'] : []), ...boons(W, civ(), o[3], ev)].join(', ') || 'Nothing changes'}</small></button>`).join('')}`, true, e.scene || artFor(e.n + ' ' + e.t)); if (v !== null) act('event', +v); },
  async offerCard(x) {
    const o = civ().offers[x]; if (!o) return; const d = W.civs[o.f], op = W.op[o.f][me], bad = o.k === 'demand', items = l => list(l.map(itemText)), g = (o.g || []).filter(i => i[0] !== 'treaty' && i[0] !== 'st'), both = (o.g || []).filter(i => i[0] === 'treaty' || i[0] === 'st');
    const pic = leaderArt(d), say_ = NATURE[d.f].hail[op >= 0 ? 0 : 1];
    const text = bad ? `They demand ${items(o.w)}.` : o.k === 'deal' ? [g.length && `They give ${items(g)}.`, o.w.length && `They want ${items(o.w)}.`, both.length && `You would both sign ${items(both)}.`].filter(Boolean).join(' ') : { peace: 'They ask to end the war. Every territory stays with whoever holds it now.', pact: 'They offer a pact between your two peoples.', ally: 'They offer an alliance, in good weather and bad.' }[o.k];
    const no = consequences(W, civ(), o, true).no, choice_ = (v, cls, i, t) => `<button class="k-choice ${cls}" data-v="${v}" ${v === '1' && no ? 'disabled' : ''}>${icon(i, 56)}<span><b>${t}</b><small>${v === '1' && no ? esc(no) + '.' : results(o, v === '1').map(([x, k]) => `<span class="${k > 0 ? 'fx' : k < 0 ? 'low' : ''}">${x}</span>`).join('')}</small></span></button>`;
    const before = { op: Math.round(clamp(op, -100, 100)), r: { ...civ().r }, st: W.st[me][o.f] }, v = await dialog(`<div class="face_">${pic}</div><div class="talk"><div class="who">${banner(d, 64)}<div><h2>${esc(d.n)}</h2><span class="mood ${bad ? 'low' : ''}">${bad ? 'Demanding' : temper(op)}</span></div>${relation(op)}</div><h1>${bad ? 'An ultimatum' : { peace: 'An offer of peace', pact: 'An offer of a pact', ally: 'An offer of alliance' }[o.k] || 'A sealed letter'}</h1><div class="k-rule">${icon('laurel')}</div><p class="lead">${text} ${because(W, o)}</p><p class="quote">“${say_}”</p>${choice_('1', 'go', 'diplomacy', bad ? 'Give way' : 'Accept')}${choice_('0', bad ? 'war' : '', bad ? 'battle' : 'close', 'Refuse')}<div class="row foot"><small>${clock(Math.max(0, o.till - W.t))} to answer. Time stands still while you read.</small>${o.k === 'deal' ? '<button data-v="table">Answer with another deal</button>' : ''}<button class="plain" data-v="">Decide later</button></div></div>`, 'encounter');
    if (v === 'table') return LOCAL.table(o.f); if (!v) return; const j = civ().offers.findIndex(x => x.f === o.f && x.k === o.k); if (j < 0) return hint('That letter is no longer open.'); if (await act('answer', j, v === '1')) return;
    if (net) await new Promise(r => setTimeout(r, 900)); const c = civ(), now = W.op[o.f][me], diff = Object.keys(RES).concat('ae').map(k => [k, c.r[k] - before.r[k]]).filter(([k, n]) => Math.abs(n) > Math.max(2, net ? Math.abs(c.rate[k] || 0) * 2 : 0)), st = W.st[me][o.f];
    herald(v === '1' ? bad ? 'You gave way' : 'Signed and sealed' : bad ? 'You refused' : 'You declined', [`Relations with ${esc(d.n)}: ${before.op} to ${Math.round(clamp(now, -100, 100))}`, ...diff.map(([k, n]) => change(n, (RES[k] || 'aether').toLowerCase())), st !== before.st ? ['You are at peace', 'You are at war', 'You have a pact', 'You are allies'][st] : bad && v === '0' ? 'They have a just cause for war' : ''].filter(Boolean).join('. ') + '.', v === '0' && bad ? 'war' : '', 6000);
  },
  async originCard() { const c = civ(); if (!c.oo) return; const v = await dialog(`<h2>Before the first fire</h2><p class="lead">Your people tell the story of where they came from. Which version is true?</p><div class="three">${c.oo.map((o, k) => { const O = ORIGINS[o]; return `<button data-v="${k}" class="card choice" style="--p:${O.path !== undefined ? PATHS[O.path].c : 'var(--gold)'}"><b>${O.n}</b><small>${O.t}</small><small class="fx">${fxText(O.fx)}</small><small>${[O.path !== undefined ? `Leans towards ${PATHS[O.path].n}` : '', O.relic ? 'Begins with a relic' : '', O.units ? 'Begins with an army' : ''].filter(Boolean).join('. ')}</small></button>`; }).join('')}</div><small>The omens of this world: ${list(W.om.map(o => OMENS[o].n.toLowerCase()))}.</small>`, true); if (v !== null) act('origin', +v); },
  async branchCard() { const c = civ(); if (!c.bp) return; const v = await dialog(`<h2>What will your people care about?</h2><p class="lead">Choose one branch of focuses. The others close to you for good.</p><div class="three">${c.bp.map((b, k) => { const l = Object.values(FOCUS).filter(f => f.br === b); return `<button data-v="${k}" class="card choice" style="--p:var(--gold)"><b>${BRANCH[b]}</b><small>${l.length} focuses: ${l.slice(0, 3).map(f => f.n).join(', ')} and more</small><small class="fx">Begins with ${fxText(l[0].fx)}</small></button>`; }).join('')}</div>`, true, 'council'); if (v !== null) act('branch', +v); },
  async crossCard() { const c = civ(); if (!c.xr) return; const q = CROSS[c.xr.i], v = await dialog(`<h2>${q.n}</h2><p class="lead">${q.t}</p><div class="three">${q.o.map((o, k) => { const no = c.shut.includes(o[3]), [a, n] = o[5]; return `<button data-v="${k}" class="card choice" style="--p:${PATHS[o[3]].c}" ${no ? 'disabled' : ''}><b>${o[0]}</b>${no ? `<small class="low">Closed: your people already turned away from ${PATHS[o[3]].n}.</small>` : ''}<small>${o[1]}</small><small class="fx">${fxText(o[2])}</small><small>${pathTag(o[3])} opens wider${o[4].filter(p => !c.shut.includes(p)).length ? `. <span class="low">Closes ${list(o[4].filter(p => !c.shut.includes(p)).map(p => PATHS[p].n))} for good</span>` : ''}</small><small>Your people grow more ${ETHOS[a].n[n > 0 ? 1 : 0].toLowerCase()}${(o[6] || []).length ? `. The focus branch ${list(o[6].map(b => '“' + BRANCH[b] + '”'))} is lost` : ''}</small></button>`; }).join('')}</div><small>${clock(Math.max(0, c.xr.till - W.t))} before your council decides without you.</small>`, true, q.scene || artFor(q.n + ' ' + q.t)); if (v !== null) act('cross', +v); },
};
async function end(won, text) { Snd.play(won ? 'age' : 'war'); if (!net) drop(slot); const c = civ(), [n, all] = codexPct(), v = await dialog(`<h2>${won ? 'The end, and you wrote it' : 'The end of an age'}</h2><p class="lead">${esc(text)}</p><div class="stats big">${[['Reached', ageName(c)], ['Kardashev', c.k.toFixed(2)], ['Territories', c.s.tiles], ['Discoveries', c.tech.length], ['Meetings', c.cx.length], ['Quests', c.end.length], ['Wonders', c.won.length], ['Lands taken', c.conq]].map(([k, x]) => `<div><small>${k}</small><b class="num">${x}</b></div>`).join('')}</div><p>Codex: ${n} of ${all} seen so far. The next world will deal you different cards.</p><div class="row"><button data-v="0">Keep looking around</button><button class="k-primary" data-v="1">Return to the start</button></div>`, true, won ? 'coronation' : 'ruins'); if (v === '1') leave(); }
const help = () => dialog(`<h2>How to play</h2>${[['Grow', 'Tap a territory beside yours and send settlers. Farms on plains, mines on mountains, and mind the good neighbours when you build. Press your stores at the top to trade.'], ['Discover', 'Each age deals you seven cards from twelve paths. Four open the next age. What you study decides which powers, halls, units and wonders you will ever have.'], ['Choose', 'Origins, crossroads, branches and vows open some doors and close others for good. No two games deal the same hand.'], ['Use the world', 'Rain puts out fire, storms wake ley nodes, frost lets armies walk over the sea, the dead of old battles rise. Powers, armies, buildings and weather all act on each other.'], ['Fight', 'Train divisions in Forces. Tap an army, then a territory, or draw a war plan and let your commanders run the front. Watch organisation and supply. Rival land needs a declaration of war first.'], ['Command', 'Give an army a tactic, spend command points on staff orders, or take the field yourself. Every tactic is beaten by others. Attack from two sides when you can.'], ['Remember', 'Enemy commanders you beat come back scarred, and those who beat you earn a name. Prisoners can be ransomed, turned, freed or not.'], ['Deal', 'The deal table trades anything for anything: wealth, secrets, land, treaties, wars. Break your word too often and a League forms. Envoys win free peoples over. Pacts, spies, puppets and the Congress do the rest.'], ['Look', 'Zoom out for the globe, then the galaxy. Zoom in and the globe unrolls into a flat map. You can only come close to what your people can see.'], ['Win', 'Raise the ring, the swarm and the last great work of your path; or outlast everyone; or be friend to all; or win the love of five gods.']].map(([a, b]) => `<p><b>${a}.</b> ${b}</p>`).join('')}<p class="soft">On a computer: drag to turn, scroll to zoom, Q and E to twist, Shift-drag to select armies, right-click to give an order or to set a notice aside. Space pauses, 1 to 3 set the speed, F lays the map flat, V goes to the stars, H goes home. T realm, R research, B build, G forces, P nations, O powers, L story. Shift and a number changes the map view.</p><button class="k-primary" data-v="1">Close</button>`, true);

// ---- Commanded fleet battles ----
let group = -1, quick = 1;
function command(p) {
  const f = W.fleets.find(f => f.at === p && f.o === me && f.f); if (!f || battle) return; const { mine, foes } = fl(f); if (!foes.length) return hint('That battle is over.');
  const add = l => l.reduce((a, f) => a.map((n, k) => n + f.s[k]), [0, 0, 0, 0, 0, 0]), bat = batteries(W, p), o = foes[0].o, side = (i, s, st, c) => ({ o: i, s, st, c, fit: [0, 1, 2, 3, 4, 5].map(k => Object.fromEntries(['dmg', 'hp', 'range', 'speed'].map(q => [q, i < 0 ? 1 : fit(W.civs[i], k, q)]))), dmg: fleetTech(W, i) * (1 + (i < 0 ? 0 : mod(W.civs[i], 'dmg'))), hp: fleetTech(W, i) * (1 + (i < 0 ? 0 : mod(W.civs[i], 'hp'))), speed: 1 + (i < 0 ? 0 : mod(W.civs[i], 'speed') * .4) });
  battle = createBattle([side(me, add(mine), bat[me] || 0, civ().c), side(o, add(foes), sum(Object.entries(bat).filter(([i]) => hostile(W, +i, me)).map(x => x[1])), o < 0 ? '#ff9a7a' : W.civs[o].c)]);
  Object.assign(battle, { p, biome: W.sys[p].b, mine, foes, wait: 0 }); stage(battle, o < 0 ? 'Drifters' : W.civs[o].n, [0, 1, 2, 3, 4, 5].filter(k => battle.units.some(u => u.side === 0 && u.k === k)), k => SHIPS[k].n + 's');
}
// Taking a land battle in person: the same fight screen, other verbs.
function takeField(p, i) {
  if (battle || net) return; const f = pitched(W, p, i, me); if (!f) return hint('That battle is over.'); f.sides.forEach(s => { const c = W.civs[s.o]; s.path = c && c.main >= 0 ? c.main : Math.max(0, CHAMP.findIndex((_, x) => W.armies.some(a => s.l.includes(a.id) && a.u[CHAMP0 + x] > 0))); });
  battle = createField(f.sides, f.ground); Object.assign(battle, { p, i, biome: W.sys[p].b, wait: 0 }); const O = f.sides[1]; stage(battle, O.o < 0 ? 'Free people' : W.civs[O.o].n, f.sides[0].s.map((n, k) => n ? k : -1).filter(k => k >= 0), k => k === 7 ? 'Militia' : k === 8 ? CHAMP[f.sides[0].path].n : unitName(civ(), FIELD[k].u)); if (O.who && W.civs[O.o].cm.some(m => m.at?.[1] === p && hates(m, me))) toast(`${O.who} is on the far hill, and has seen your banner.`, 'foe');
}
function stage(B, foe, kinds, name) {
  hold('battle', true); group = -1; $('hud').hidden = true; $('fight').hidden = $('score').hidden = false; $('meN').textContent = 'You'; $('foeN').textContent = foe; $('meB').style.background = B.sides[0].c; $('foeB').style.background = B.sides[1].c; $('groups').innerHTML = [-1, ...kinds].map(k => `<button data-g="${k}" aria-pressed="${k < 0}">${k < 0 ? 'All' : name(k)}</button>`).join('');
  $('forms').hidden = $('rally').hidden = !B.land; $('forms').innerHTML = B.land ? FORMS.map((f, k) => `<button data-f="${k}" aria-pressed="${!k}" title="${f.t}">${f.n}</button>`).join('') : ''; $('salvo').firstChild.data = B.land ? 'Volley' : 'Salvo'; $('shield').firstChild.data = B.land ? 'Hold fast' : 'Shields'; $('free').textContent = B.land ? 'Free hand' : 'Free fire'; GFX.battle(B); GFX.select({ mark: null, group: -1 }); GFX.inset({ b: $('fight').offsetHeight * .7, t: 50 }); Snd.play('war'); if (B.land) { Snd.play('march'); const f = firstLook('field'); if (f) toast(f[1], 'info', {}, 14000); }
}
const order = o => { for (let k = 0; k < (battle.land ? 9 : 6); k++) if (group < 0 || group === k) battle.orders[0][k] = o; };
function fightFrame(dt) {
  const B = battle; for (let i = 0; i < quick && !B.over; i++) { autoAbilities(B, 1); stepBattle(B, Math.min(.05, dt)); }
  const hp = [0, 0]; for (const u of B.units) if (!u.drone) hp[u.side] += u.hp; $('meB').style.width = hp[0] / B.start[0] * 100 + '%'; $('foeB').style.width = hp[1] / B.start[1] * 100 + '%'; $('left').textContent = clock(Math.max(0, (B.land ? FIELD_LIMIT : BATTLE_LIMIT) - B.t));
  for (const a of B.land ? ['salvo', 'shield', 'rally'] : ['salvo', 'shield']) { const v = B.ab[0][a + 'Cd']; $(a).disabled = v > 0; $(a).lastChild.style.transform = `scaleX(${v / (a === 'rally' ? 40 : 20)})`; }
  if (B.over && (B.wait += dt) > 2) finishBattle();
}
// The fight is written back to the world by whoever runs it.
async function finishBattle(fled) {
  const B = battle, r = battleReport(B, fled), at = W.sys[B.p].n; battle = null; const o = solo ? await solo.settle(r) : settleBattle(W, me, r); hold('battle', false); if (!W) return;
  if (!o || typeof o === 'string') hint(o || 'That battle was already over.'); else toast(fled ? B.land ? 'Your army leaves the field in order.' : 'Your fleet withdraws.' : o.won === 1 ? `Victory on ${at}. You lost ${fmt(o.lost)}, they lost ${fmt(o.theirs)}.` : o.won === 0 ? `Defeat on ${at}. You lost ${fmt(o.lost)}.` : `Neither side breaks at ${at}.`, o.won === 1 ? 'good' : 'info', {});
  $('hud').hidden = false; $('fight').hidden = $('score').hidden = true; slid = ''; if (B.land) { GFX.planet(B.p, me); GFX.look(B.i, 8); } else { GFX.galaxy(me); GFX.look(B.p, 34); } refresh();
}
$('groups').onclick = e => { const b = e.target.closest('button'); if (!b) return; group = +b.dataset.g; GFX.select({ group }); if (battle?.land) for (const x of $('forms').children) x.setAttribute('aria-pressed', +x.dataset.f === (battle.form[0][Math.max(0, group)] || 0)); for (const x of $('groups').children) x.setAttribute('aria-pressed', x === b); };
$('forms').onclick = e => { const b = e.target.closest('button'); if (!b || !battle) return; for (let k = 0; k < 9; k++) if (group < 0 || group === k) battle.form[0][k] = +b.dataset.f; for (const x of $('forms').children) x.setAttribute('aria-pressed', x === b); };
$('rally').onclick = () => { if (rally(battle, 0)) Snd.play('march'); };
$('salvo').onclick = () => ability(battle, 0, 'salvo'); $('shield').onclick = () => ability(battle, 0, 'shield'); $('free').onclick = () => order(null);
$('fast').onclick = () => { quick = quick === 1 ? 2 : 1; $('fast').textContent = `Speed ${quick}x`; $('fast').setAttribute('aria-pressed', quick === 2); };
$('finish').onclick = () => { const B = battle; if (!B || B.over) return; while (!B.over) { autoAbilities(B, 0); autoAbilities(B, 1); stepBattle(B, 1 / 12, true); } B.wait = 1.2; };
$('flee').onclick = () => { if (!battle || battle.over) return; battle.over = outcome(battle); finishBattle(true); };


// ---- Clicks ----
const LOCAL = {
  open: (t, s) => open(t, s), done: () => { pickNone(); tab = null; refresh(); }, help, sound: () => { Snd.toggle(); refresh(); }, level: n => { store_('t3-level', n); GFX.level(n); refresh(); }, cap: n => { store_('t3-cap', String(n)); GFX.cap?.(n); refresh(); }, full: () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => toast('Full screen is not available here.', 'bad')); }, leave: () => leave(), grid: () => { ui.grid = ui.grid === false; refresh(); },
  mapView: v => { ui.view = v; store_('t3-view', v); if (narrow()) modesOpen = false; refresh(); }, flat: () => { GFX.flat(!GFX.isFlat); refresh(); }, north: () => GFX.north(), home: () => { const c = civ(); focusOn(c.home, c.cap, 10); }, goto: (p, i) => { travel(p, i, 8); going = null; if (narrow()) tab = null; refresh(); }, burning: () => { const c = civ(); for (const [p, l] of c.s.at) { const i = l.find(i => W.sys[p].tiles[i].e === 'fire'); if (i !== undefined) return focusOn(p, i); } },
  aim: k => { pickNone(); if (GFX.at !== 'planet') { GFX.planet(civ().home, me); GFX.look(civ().cap, 14); } sel.aim = k; tab = null; refresh(); }, unaim: () => { if (sel.aim || sel.landing) pickNone(); else ui.brush = null; refresh(); }, spear: () => LOCAL.aim('spear'), pincer: () => LOCAL.aim('pincer'), takeField, preset: r => { ui.design.u = shape(civ(), r); if (/^(New division|Division)$/.test(ui.design.n) || ROLES.some(R => R.n === ui.design.n)) ui.design.n = ROLES[r].n; refresh(); },
  table: d => { ui.with = d; open('nations', 'deal'); }, put: (s, i) => { const l = ui.deal[s], k = JSON.stringify(i), x = l.findIndex(q => JSON.stringify(q) === k); if (x >= 0) l.splice(x, 1); else if (l.length < 6) { if (i[0] === 'res') ui.deal[s] = l.filter(q => q[0] !== 'res' || q[1] !== i[1]); ui.deal[s].push(i); } refresh(); }, clearDeal: () => { ui.deal = null; refresh(); },
  sendDeal: async () => { const D = ui.deal; if (!await act('deal', D.d, D.g, D.w)) ui.deal = null; news(); refresh(); }, sendDemand: async () => { const D = ui.deal; if (!await act('demand', D.d, D.w[0])) ui.deal = null; news(); refresh(); },
  askLaunch: async (k, p, i) => { const d = W.civs[W.sys[p].tiles[i].o]; if (d && await dialog(`<h2>${BOMBS[k].n}</h2><p>Target: ${tileName(p, i)}, ${esc(d.n)}. ${BOMBS[k].t}. ${d.atom >= 100 ? '<b class="low">They have the bomb too, and twelve seconds to use it.</b>' : 'They cannot answer in kind.'} The whole world will see who did it.</p><div class="row"><button class="war" data-v="1">Launch</button><button data-v="">Stand down</button></div>`)) act('launch', k, p, i); }, ...CARDS_,
  pickArmy: id => { const a = W.armies.find(a => a.id === id); if (!a) return; travel(a.p, a.at, 9); sel = { armies: [id] }; tab = narrow() ? null : 'army'; refresh(); }, allArmies: () => { const p = GFX.p; sel.armies = W.armies.filter(a => a.o === me && a.p === p).map(a => a.id); refresh(); }, assignAll: on => { for (const id of sel.armies) act('assign', id, on); },
  pickFleet: id => { const f = W.fleets.find(f => f.id === id); if (!f) return; GFX.galaxy(me); GFX.look(f.at, 40); sel = { armies: [], fleet: id }; tab = 'fleet'; refresh(); }, visit: p => { if (!W.sys[p].tiles.length) { if (net || solo) return void Promise.resolve(act('survey', p)).then(async no => { for (let k = 0; !no && k < 20 && !W.sys[p].tiles.length; k++) await new Promise(r => setTimeout(r, 150)); if (W.sys[p].tiles.length) LOCAL.visit(p); }); discover(W, p); } GFX.planet(p, me); const i = W.sys[p].tiles.findIndex(t => own(t)); GFX.look(Math.max(0, i), 24); pickNone(); tab = null; refresh(); },
  landing: (p, id) => { LOCAL.visit(p); sel = { armies: [], landing: id }; toast('Tap the territory to land in.', 'info'); refresh(); }, command,
  askWar: async d => { const c = civ(), just = c.cb[d] > W.t; if (await dialog(`<h2>War with the ${esc(W.civs[d].n)}?</h2><p>Their allies will join them. ${just ? 'You have a just cause, and your people know it.' : 'You have no just cause: it will cost 12 stability and 10 war support, and others will trust you less.'}</p><div class="row"><button class="war" data-v="1">Declare war</button><button data-v="">Hold</button></div>`)) act('war', d); },
  pickDesign: x => { const d = civ().tp[x]; ui.design = { x, n: d ? d.n : 'New division', u: force(...(d ? d.u : [2])) }; refresh(); }, designStep: (k, n) => { ui.design.u[k] += n; refresh(); }, saveDesign: () => act('design', ui.design.x, $('dname').value || ui.design.n, ui.design.u),
  labStep: (k, n) => { ui.lab ||= [...civ().lab]; ui.lab[k] += n; refresh(); }, labSave: async () => { if (!await act('labour', ui.lab)) ui.lab = null; refresh(); }, agentStep: (d, n) => act('agents', d, (civ().ag[d] || 0) + n),
  term: k => { ui.terms = ui.terms.includes(k) ? ui.terms.filter(x => x !== k) : k === 'annex' ? [k] : [...ui.terms, k]; refresh(); }, sign: () => { const F = W.conf.find(f => f.w === me), l = ui.terms; ui.terms = []; if (F) act('terms', F.d, l); },
  gotIt: () => { ui.first = null; refresh(1); }, tray: () => { trayOpen = !trayOpen; store_('t3-tray', trayOpen ? '1' : '0'); refresh(0); }, allNeeds: () => { needsAll = !needsAll; if (needsAll) going = null; refresh(0); }, going: (k, stay) => { going = going === k && !stay ? null : k; if (going) needsAll = modesOpen = false; refresh(0); }, modes: () => { modesOpen = !modesOpen; if (modesOpen) going = null; refresh(0); }, modesMore: () => { modesMore = !modesMore; refresh(0); },
  review: k => { sel = { armies: [], fore: k }; tab = 'review'; $('body').scrollTop = 0; refresh(); }, advise: async (a, p, i) => { if (await act(...a)) return; if (p !== undefined && p !== null) travel(p, i, 8); hint(''); toast('Ordered.', 'good', p !== undefined && p !== null ? { p, i } : {}, 3000); }, clash: (p, i) => LOCAL.travel(p, i), travel: (p, i) => { travel(p, i, 7); if (W.armies.some(a => a.o === me && a.f && a.p === p && a.at === i)) { sel = { armies: [], clash: [p, i] }; tab = 'clash'; } else { sel = { armies: [], tile: i }; tab = 'tile'; } refresh(); }, pickAll: l => { sel = { armies: l }; tab = null; refresh(); }, focus: (p, i) => focusOn(p, i), zoom: k => GFX.zoom(k), armyMore: () => { tab = 'army'; refresh(); }, lessons: () => { moreOpen = false; teach.start(); },
  planAll: async k => { const p = GFX.p, l = [...sel.armies]; if (await act('plan', p, k, null)) return; for (const id of l) await act('assign', id, true); }, brush: w => { pickNone(); ui.brush = w; if (GFX.at !== 'planet') { GFX.planet(civ().home, me); GFX.look(civ().cap, 14); } if (narrow() || document.body.dataset.panel === 'full') tab = null; refresh(); },
};
function setSpeed(v) { if (net) return; if (v) was = v; speed = v; solo?.speed(v); if (W && !battle && $('start').hidden) refresh(0); }
// Reasons for time to stand still. It runs again when none is left.
const holds = new Set(); function hold(why, on) { on ? holds.add(why) : holds.delete(why); solo?.hold(why, on); }
const toView = () => { pickNone(); tab = null; const c = civ(); if (GFX.at === 'planet') { const p = GFX.p; GFX.galaxy(me); GFX.look(p, 95); } else { GFX.planet(c.home, me); GFX.look(c.cap, 22); } refresh(); };
function nav(g) { if (g === 'view') { moreOpen = false; return toView(); } if (g === 'more') { moreOpen = !moreOpen; return refresh(0); } if (tab && groupOf(tab) === g) { tab = null; moreOpen = false; return refresh(); } const h = home(g); if (h) open(h); }
document.addEventListener('click', e => { if (pressed) { pressed = false; e.stopPropagation(); e.preventDefault(); } }, true); // the end of a long press is not a press
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (b?.dataset.ribbon) { const t = b.parentElement.firstElementChild; return t.scrollBy({ left: b.dataset.ribbon * t.clientWidth * .7, behavior: 'smooth' }); } if (!b || b.disabled) { if (moreOpen && !e.target.closest('#more')) { moreOpen = false; refresh(0); } return; } const d = b.dataset;
  if (d.unit) { const id = +d.unit, has = sel.armies.includes(id); sel = { armies: e.shiftKey || e.ctrlKey || e.metaKey ? has ? sel.armies.filter(x => x !== id) : [...sel.armies, id] : has && sel.armies.length === 1 ? [] : [id] }; tab = sel.armies.length && !narrow() ? 'army' : null; Snd.play('tap'); refresh(); }
  else if (d.front) { const f = fronts(GFX.p).find(f => f.k === d.front); if (f) { sel = { armies: f.l.map(a => a.id) }; tab = null; if (f.hot.length) travel(GFX.p, f.hot[0], 9); Snd.play('tap'); refresh(); } }
  else if (d.act) { const a = JSON.parse(d.args || '[]'), n = d.act; LOCAL[n] ? LOCAL[n](...a) : act(n, ...a); }
  else if (d.nav) nav(d.nav); else if (d.tab) open(d.tab); else if (d.speed) setSpeed(+d.speed);
  else if (d.sub) { ui.sub[d.sub] = d.v; ui.first = d.sub === tab ? firstLook(tab, d.v) : null; refresh(1); } else if (d.set) { ui[d.set] = d.n !== undefined ? +d.n : d.v; refresh(1); } else if (b.id === 'shut' || b.id === 'back') { tab = null; pickNone(); refresh(); }
});
document.addEventListener('dblclick', e => { const u = e.target.closest('[data-unit]'), a = u && W && W.armies.find(a => a.id === +u.dataset.unit); if (a) { sel = { armies: [a.id] }; GFX.look(a.at, 9); refresh(); } });
document.addEventListener('contextmenu', e => { const a = e.target.closest('[data-alert]'); if (a) { e.preventDefault(); hideTip(); if (!pressed) setAside(a.dataset.alert); } else if (e.target.closest('#hud')) e.preventDefault(); });
document.addEventListener('change', e => { const d = e.target.dataset; e.target.blur(); if (d.pick) { ui[d.pick] = +e.target.value; refresh(); } if ('amt' in d) { ui.amt = +e.target.value; refresh(); } if (d.post) { const [k, x] = e.target.value.split(':'); act('post', +d.post, k === 'none' ? null : k, +x); } if (d.title) act('title', +d.title, e.target.value); if (e.target.id === 'dname') ui.design.n = e.target.value; });
// Panels never redraw under a pressed finger, or the press would be lost.
$('hud').addEventListener('pointerdown', () => held = true); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { if (held) setTimeout(() => { held = false; }, 0); });
addEventListener('keydown', e => {
  if (e.target.closest('input,select,dialog[open]') || !W || !$('start').hidden) return; const k = e.key.toLowerCase(), n = /^Digit(\d)$/.exec(e.code)?.[1];
  if (k === ' ' && !e.target.closest('button')) { e.preventDefault(); return setSpeed(speed ? 0 : was); } if (k === 'escape') { if (moreOpen) moreOpen = false; else if (modesOpen) modesOpen = false; else if (going) going = null; else if (ui.brush) ui.brush = null; else if (!tab && !sel.armies.length && !sel.aim && !sel.fleet) return open('menu'); else { pickNone(); tab = null; } hideTip(); return refresh(); }
  if (k === 'pageup') return GFX.zoom(.85); if (k === 'pagedown') return GFX.zoom(1.18); if (k === 'tab' || battle || e.ctrlKey || e.metaKey || e.altKey) return;
  if (n && e.shiftKey) { if (GFX.views[n - 1]) LOCAL.mapView(GFX.views[n - 1]); } else if (n && n < 4) setSpeed(SPEEDS[n]); else if (k === '+' || k === '=') setSpeed(SPEEDS[Math.min(3, SPEEDS.indexOf(speed) + 1)]); else if (k === '-') setSpeed(SPEEDS[Math.max(0, SPEEDS.indexOf(speed) - 1)]);
  else if (k === 'f' && GFX.at === 'planet') LOCAL.flat(); else if (k === 'v') nav('view'); else if (k === 'h') LOCAL.home(); else if (k === 'n') GFX.north(); else { const t = { g: 'forces', r: 'research', t: 'realm', p: 'nations', o: 'powers', l: 'story', b: 'build' }[k]; if (t) nav(t); else if (k === 'm') open('menu'); }
});

// ---- Saves: whole worlds in IndexedDB, so a long game always fits ----
let slot = 0, savedOk = true, shelf = [], attic = [];
const base = fn => new Promise((ok, no) => { const r = indexedDB.open(KEY, 1); r.onupgradeneeded = () => r.result.createObjectStore('w'); r.onerror = () => no(r.error); r.onsuccess = () => { const t = r.result.transaction('w', 'readwrite'), q = fn(t.objectStore('w')); t.oncomplete = () => { r.result.close(); ok(q && q.result); }; t.onerror = t.onabort = () => no(t.error); }; });
const sheet = async () => { shelf = []; attic = []; const l = []; try { await base(s => { for (let i = 0; i < 4; i++) l.push(s.get('m' + i), s.get('oldm' + i)); }); l.forEach(({ result: m }, k) => { if (k % 2) { if (m) attic[k >> 1] = m; } else if (m && m.v === 3) shelf[k >> 1] = m; }); } catch { savedOk = false; } };
const save = async () => {
  if (!W || net || battle || over || !$('start').hidden) return; const c = civ(), n = slot, m = { v: W.v, n: c.n, a: ageName(c), t: W.t, c: c.c, f: c.f, y: year(c), d: doingNow(c), pic: shelf[n]?.at && shotOf === n ? shot_ : shelf[n]?.pic, at: Date.now() }; shelf[n] = m;
  const w = solo ? await solo.save() : W; if (!w) return; await base(s => { s.put(w, 'w' + n); s.put(m, 'm' + n); }).then(() => { savedOk = true; }, () => { savedOk = false; });
};
// What the title says about a world: whom you fight, what you work on.
const doingNow = c => { const w = W.civs.filter(d => d !== c && !d.dead && W.st[me][d.i] === WAR && met(W, me, d.i)), b = battlesNow().length, l = [w.length ? `At war with ${w.length > 2 ? `${w.length} peoples` : list(w.map(d => NATURE[d.f].land))}${b ? `, ${b === 1 ? 'one battle' : b + ' battles'} under way` : ''}` : 'At peace', c.res ? `Studying ${TECH[c.res].n.toLowerCase()}` : '', c.wo ? `Raising ${wonderName(c, c.wo.k)}` : ''].filter(Boolean); return l.join('. ') + '.'; };
// A small picture of the world for the title, taken right after a frame is drawn, once a minute at most.
let shot_ = '', shotOf = -1, shotAt = -1e9;
function snap() {
  if (net || document.hidden || document.body.dataset.panel === 'full' || performance.now() - shotAt < 60000) return; shotAt = performance.now(); const n = slot;
  requestAnimationFrame(() => { try { const cv = document.createElement('canvas'), g = $('gl'), w = 640, h = 300, k = Math.max(w / g.width, h / g.height); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(g, (w - g.width * k) / 2, (h - g.height * k) / 2, g.width * k, g.height * k); const d = cv.toDataURL('image/jpeg', .72); if (d.length > 6000) { shot_ = d; shotOf = n; } } catch { } });
}
const drop = i => { delete shelf[i]; return base(s => { s.delete('w' + i); s.delete('m' + i); }).catch(() => {}); };

// A world from the older rules is copied once, untouched, before anything newer is written over it. False: there was no room.
const ancient = w => typeof w === 'object' && !w.civs[0].wq;
const keepOld = async (i, w) => { if (!ancient(w) || attic[i]) return true; const m = shelf[i] || { v: 3, n: w.civs[0].n, a: '', t: w.t, c: w.civs[0].c, at: Date.now() }; try { await base(s => { s.put(w, 'old' + i); s.put(m, 'oldm' + i); }); attic[i] = m; return true; } catch { return false; } };

// ---- The start screen ----
// One line for each difficulty; the whole of it is in DIFFS, which the simulation keeps true.
const LEVEL_ = ['Rivals earn 30% less, plan badly and rarely attack.', 'The same income and rules for everyone. Rivals look for weak neighbours.', 'The same income, sharper rulers. They strike when you are busy and unite against the leader.', 'Rivals earn 15% more, and wars start early.', 'Rivals earn 35% more and fight from the first villages on. Not meant to be fair.'];
const SIZES = [[150, 'Small', '150 stars'], [400, 'Large', '400 stars'], [1000, 'Vast', '1,000 stars']], PACES = [[1, 'Swift', 'about an hour'], [3, 'Full', 'about 2½ hours'], [8, 'Epic', 'about 4½ hours'], [20, 'Eternal', 'many evenings']];
let choice = { f: 0, diff: 1, size: 400, pace: 3, speed: 1 }, lobby = null, served = false, pick_ = { tag: 'start', vs: null, step: 0, tale: false };
const nationOf = f => ({ i: f, f, c: FACTIONS[f].c || COLOURS[f % COLOURS.length], n: FACTIONS[f].n, age: 0, main: -1, cm: [], id: f });
const START_ = { easy: 'Good first choice', fair: 'For any player', hard: 'For experienced players' }, SKILL = [['war', 'War'], ['wealth', 'Wealth'], ['faith', 'Faith'], ['craft', 'Craft'], ['reach', 'Reach']], TAG_ICON = { Warlord: 'battle', Trader: 'cr', Mystic: 'ae', Builder: 'build', Settler: 'territory', Scholar: 'research', Defender: 'shield' };
// A people's own painting, or the first settlement in its colours under its arms. Never somebody else's face.
const portraitOf = f => { const me_ = nationOf(f), p = PAINTED.find(p => p.p === f && p.e.includes(0)); return p ? `<div class="face_"><img src="art/people/${p.k}.webp" alt="${esc(p.alt)}" style="object-position:${p.x * 100}% ${p.y * 60}%"></div>` : `<div class="face_ land_" style="--c:${me_.c};background-image:url('${scene('settlement', narrow())}')">${flag(me_, 110)}</div>`; };
const pipsOf = (v, w) => `<span class="pips_" role="img" aria-label="${v} of 5${w === undefined ? '' : `, against ${w}`}">${[1, 2, 3, 4, 5].map(k => `<i class="${k <= v ? 'on_' : ''}${w !== undefined && k <= w ? ' vs_' : ''}"></i>`).join('')}</span>`;
function peopleList() {
  const S = FACTIONS.map((_, f) => styleOf(f)), tags = [...new Set(S.flatMap(s => s.tags))].sort(), ok = f => pick_.tag === 'all' || (pick_.tag === 'start' ? S[f].start === 'easy' : S[f].tags.includes(pick_.tag)), l = FACTIONS.map((_, f) => f).filter(ok);
  return `<section class="pick plate"><header><h2>Choose your people</h2><button data-go="any">Surprise me</button></header>${strip([['start', 'Good first choice'], ...tags.map(t => [t, t]), ['all', 'All 32']], pick_.tag, v => `data-tag="${v}"`)}
    <div class="people" role="group" aria-label="Peoples">${l.map(f => `<button data-key="n${f}" data-pickv="f" data-x="${f}" aria-pressed="${choice.f === f}">${flag(nationOf(f), 44)}<span><b>${FACTIONS[f].n}</b><small>${FACTIONS[f].t}</small><em>${S[f].tags.map(t => `${icon(TAG_ICON[t] || 'star', 16)}${t}`).join('')}</em></span></button>`).join('')}</div></section>`;
}
function peopleCard() {
  const f = choice.f, F = FACTIONS[f], N = NATURE[f], s = styleOf(f), v = pick_.vs !== null && pick_.vs !== f ? pick_.vs : null, V = v === null ? null : styleOf(v), own_ = Object.values(FOCUS).filter(x => x.fac === f), lean = N.eth.map((n, a) => Math.abs(n) >= 10 ? ETHOS[a].n[n > 0 ? 1 : 0].toLowerCase() : 0).filter(Boolean);
  return `<section class="who_ plate" data-key="who">${portraitOf(f)}<div class="gap"><div class="duel">${flag(nationOf(f), 52)}<div><h2>${F.n}</h2><small>${START_[s.start]}</small></div></div><p class="lead">${s.line}</p>
    <div class="skills ${V ? 'two' : ''}">${V ? `<div class="vsh"><span></span><b>${F.n}</b><b>${FACTIONS[v].n}</b></div>` : ''}${SKILL.map(([k, n]) => `<div><span>${n}</span>${pipsOf(s[k])}${V ? pipsOf(V[k]) : ''}</div>`).join('')}<div><span>Path</span><b>${pathTag(s.path)}</b>${V ? `<b>${pathTag(V.path)}</b>` : ''}</div><div><span>Gift</span><b class="fx">${fxText(F.fx)}</b>${V ? `<b class="fx">${fxText(FACTIONS[v].fx)}</b>` : ''}</div></div>
    <div class="row wrap">${v === null ? `<button data-go="versus">Compare with another</button>` : `<button data-go="unversus">Stop comparing</button><button data-go="swap">Take the ${FACTIONS[v].n}</button>`}<button class="plain" data-go="tale" aria-expanded="${pick_.tale}">${pick_.tale ? 'Less' : 'Their story'}</button></div>
    ${pick_.vs === f ? '<p class="soft">Now press the people to compare with.</p>' : ''}${pick_.tale ? `<div class="tale"><p>${F.t} Their first city is ${F.cap}.${lean.length ? ` They are a ${list(lean)} people.` : ''} They lean towards ${PATHS[N.path].n}: ${PATHS[N.path].t.charAt(0).toLowerCase() + PATHS[N.path].t.slice(1)}</p><p class="quote">“${N.hail[0]}”</p>${own_.length ? `<p><b>Focuses only they have:</b> ${list(own_.map(x => x.n))}.</p>` : ''}</div>` : ''}</div></section>`;
}
function worldCard(page) {
  const seg = (k, l, n, line) => `<fieldset class="opts" data-key="${k}"><legend>${n}</legend><div class="seg_">${l.map(([v, t]) => `<button data-pickv="${k}" data-x="${v}" aria-pressed="${choice[k] === v}">${t}</button>`).join('')}</div><small>${line}</small></fieldset>`, of = l => l.find(x => x[0] === choice[l === SIZES ? 'size' : 'pace'])[2];
  return `<section class="rules plate"><h2>The world</h2>${seg('diff', DIFFS.map((d, i) => [i, d.n]), 'Difficulty', LEVEL_[choice.diff] + (choice.diff === 0 && !store_('t3-teach') ? ' Chosen for you, because the lessons run in your first world.' : ''))}${seg('size', SIZES, 'Galaxy', of(SIZES))}${seg('pace', PACES, 'Pace', `First farm to last age: ${of(PACES)}`)}${page === 'host' && served ? seg('speed', [[1, '1x'], [2, '2x'], [4, '4x']], 'Speed', 'The same for everybody in the room') : ''}${page === 'new' && shelf.filter(Boolean).length > 3 ? '<small class="low">All four places are full, so this replaces your oldest world.</small>' : ''}</section>`;
}
const summary = () => `${FACTIONS[choice.f].n}. ${DIFFS[choice.diff].n}, ${SIZES.find(x => x[0] === choice.size)[1].toLowerCase()} galaxy, ${PACES.find(x => x[0] === choice.pace)[1].toLowerCase()} pace`;
const ago = t => { const s = (Date.now() - t) / 1000; return s < 90 ? 'just now' : s < 5400 ? `${Math.round(s / 60)} min ago` : s < 129600 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} days ago`; };
const flagOf = (m, n) => m.f !== undefined ? flag({ ...nationOf(m.f), c: m.c }, n) : `<i class="swatch" style="background:${m.c}"></i>`;
// The last world stands in front with its picture; the others wait in a row under it. What cannot be undone is behind the three dots.
function saveCards() {
  const l = shelf.map((m, i) => [m, i]).filter(x => x[0]).sort((a, b) => (b[0].at || 0) - (a[0].at || 0)), dots = (i, n) => `<button class="dots" data-go="manage" data-slot="${i}" aria-label="More for ${esc(n)}">•••</button>`, lost = attic.map((m, i) => [m, i]).filter(([m, i]) => m && !shelf[i]);
  const [first, ...rest] = l; let h = '';
  if (first) { const [m, i] = first; h += `<article class="last plate" data-key="s${i}"><div class="shot_" ${m.pic ? `style="background-image:url('${esc(m.pic)}')"` : `style="background-image:url('${scene('settlement', 1)}')"`}>${flagOf(m, 64)}</div><div class="gap"><div><h2>${esc(m.n)}</h2><small>${esc(m.a)}${m.y ? `, ${esc(m.y)}` : ''}. Played ${ago(m.at)}</small></div>${m.d ? `<p>${esc(m.d)}</p>` : ''}<div class="row"><button class="k-primary grow" data-go="continue" data-slot="${i}">Continue</button>${dots(i, m.n)}</div></div></article>`; }
  h += [...rest.map(([m, i]) => `<div class="save plate lite" data-key="s${i}">${flagOf(m, 40)}<button class="grow" data-go="continue" data-slot="${i}"><b>${esc(m.n)}</b><small>${esc(m.a)}. Played ${ago(m.at)}</small></button>${dots(i, m.n)}</div>`), ...lost.map(([m, i]) => `<div class="save plate lite" data-key="old${i}">${flagOf(m, 40)}<span class="grow"><b>${esc(m.n)}</b><small>A copy from before the new rules</small></span>${dots(i, m.n)}</div>`)].join(''); return h;
}
async function manageSave(i) {
  const m = shelf[i], o = attic[i], n = esc((m || o).n), v = await dialog(`<h2>${n}</h2>${o ? `<button class="choice" data-v="restore">Go back to the old copy<small>As it was before the new rules, ${clock(o.t)} in.${m ? ' It takes the place of the world as it is now.' : ''}</small></button><button class="choice" data-v="dropOld">Delete the old copy<small>${m ? 'The world you play now stays.' : 'Nothing of this world is left after that.'}</small></button>` : ''}${m ? `<button class="choice" data-v="drop">Delete this world<small>${esc(m.a)}, ${clock(m.t)} in.</small></button>` : ''}<button data-v="">Leave everything as it is</button>`); if (!v) return;
  if (!(v === 'restore' && !m) && !await dialog(`<h2>${v === 'restore' ? 'Replace the world?' : 'Delete for good?'}</h2><p class="lead">${v === 'restore' ? `${n} as you play it now is lost, and the old copy takes its place.` : v === 'dropOld' ? `The old copy of ${n} cannot be brought back.` : `${n}, ${clock(m.t)} of history, cannot be brought back.`}</p><div class="row"><button data-v="">Keep it</button><button class="war" data-v="1">${v === 'restore' ? 'Replace it' : 'Delete it'}</button></div>`)) return;
  if (v === 'drop') await drop(i); else if (v === 'dropOld') { delete attic[i]; await base(s => { s.delete('old' + i); s.delete('oldm' + i); }).catch(() => {}); }
  else try { const w = await base(s => s.get('old' + i)); if (!w) throw 0; await base(s => { s.put(w, 'w' + i); s.put(o, 'm' + i); }); shelf[i] = o; } catch { return menu('main', 'The old save could not be brought back.'); } menu('main');
}
function menu(page = menuPage, err = '') {
  const slim = narrow(); menuPage = page; const set_up = page === 'new' || page === 'host'; $('start').className = set_up ? 'setup' : page;
  const keep = $('name')?.value ?? store_('t3-name') ?? '', code = $('code')?.value ?? '', [cn, ca] = codexPct(), go = page === 'host' ? ['open', 'Open world'] : ['begin', 'Begin'], back_ = page === 'host' ? 'online' : 'main', st = slim ? pick_.step : 3;
  const setup = () => `${st === 0 || st === 3 ? peopleList() : ''}${st === 1 || st === 3 ? `<div class="right_">${peopleCard()}${st === 3 ? worldCard(page) : ''}</div>` : ''}${st === 2 ? `<div class="right_"><section class="plate brief">${flag(nationOf(choice.f), 52)}<div><h2>${FACTIONS[choice.f].n}</h2><small>${styleOf(choice.f).line}</small></div></section>${worldCard(page)}</div>` : ''}
    <footer class="foot"><button data-go="${st === 1 || st === 2 ? 'prev' : back_}">Back</button><p id="err" role="alert">${esc(err)}</p>${st < 2 ? `<span class="steps">${st + 1} of 3</span><button class="k-primary" data-go="next">${st ? 'The world' : FACTIONS[choice.f].n}</button>` : `<small class="sum_">${summary()}</small><button class="k-primary" data-go="${go[0]}">${go[1]}</button>`}</footer>`;
  const pages = { main: () => { const s = saveCards(); return `${s ? '' : '<p class="lead">Plant the first seed. Outlast stone, steam and the atom. Then take the sun apart.</p>'}${s}<button class="${s ? '' : 'k-primary'} main" data-go="new">New world</button><div class="row"><button data-go="online">Play online</button><button data-go="help">How to play</button></div>${cn ? `<small>Codex: ${cn} of ${ca} seen in ${codex.g} ${codex.g === 1 ? 'game' : 'games'}.</small>` : ''}<p id="err" role="alert">${esc(err)}</p>`; }, new: setup, host: setup,
    online: () => `${served || lobby ? `<label>Your name<input id="name" maxlength="18" autocomplete="nickname" value="${esc(keep)}"></label><label>Room code<input id="code" maxlength="5" autocapitalize="characters" autocomplete="off" value="${esc(code)}"></label><button class="k-primary main" data-go="join">Join a friend’s world</button><button class="main" data-go="host">Open a new world</button><small>${served ? 'The world runs on this server and keeps going while you are away for a moment.' : 'The world runs on the host’s device and closes when they leave. Everyone needs this page open.'}</small>` : '<p>Online play needs a server or a shared page. From the project folder, run <b>node space/server.js</b> and open the address it prints.</p>'}<button class="main" data-go="main">Back</button><p id="err" role="alert">${esc(err)}</p>` };
  set($('menu'), `<div class="page" data-key="${page}">${pages[page]()}</div>`); ribbons($('menu'));
}
const wire = { world(w) { const first = !W; W = w; lands(W); if (!first) GFX.world(W); }, link(ok) { if (linked !== ok) { linked = ok; toast(ok ? 'Connected again.' : 'Connection lost. Trying again…', ok ? 'good' : 'bad', {}); } }, ended(t) { if (net) { leave(); menu('online', t); } } };
// A world of your own: in a worker where the browser allows one, on this page where it does not.
async function begin(from, fresh, who = 0) {
  W = null; const on = { world(w) { if (solo) { W = w; lands(W); GFX.world(W); } }, error(t, stopped) { if (stopped) { hint('The world has stopped. Your last save is safe.'); setSpeed(0); } } };
  const link = typeof localLink === 'function' ? await localLink(from, on, who) : null; if (link) return enter(link.W, who, fresh, link);
  enter(from.make ? newWorld(from.make) : typeof from.W === 'string' ? JSON.parse(from.W) : from.W, who, fresh);
}
$('menu').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return; if (b.dataset.ribbon) return; if (b.dataset.tag) { pick_.tag = b.dataset.tag; menu(); $('menu').querySelector('.people').scrollTop = 0; return; }
  if (b.dataset.pickv) { const x = +b.dataset.x, k = b.dataset.pickv; Snd.play('tap'); if (k === 'f' && pick_.vs === choice.f && x !== choice.f) { pick_.vs = x; if (narrow()) pick_.step = 1; return menu(); } if (k === 'f' && pick_.vs === x) pick_.vs = null; choice[k] = x; if (k === 'f' && narrow()) { pick_.step = 1; $('start').scrollTop = 0; } return menu(); }
  const go = b.dataset.go, name = $('name')?.value.trim() || store_('t3-name') || 'Player', busy = t => { $('menu').querySelectorAll('button').forEach(x => x.disabled = true); $('err').textContent = t; }, idle = () => $('menu').querySelectorAll('button').forEach(x => x.disabled = false); if ($('name')) store_('t3-name', name);
  if (go === 'help') return help(); if (go === 'manage') return manageSave(+b.dataset.slot);
  if (go === 'any') { const l = FACTIONS.map((_, f) => f).filter(f => f !== choice.f); choice.f = pick(l); pick_.vs = null; pick_.tag = 'all'; if (narrow()) pick_.step = 1; menu(); $('menu').querySelector('.people [aria-pressed=true]')?.scrollIntoView({ block: 'nearest' }); return; }
  if (go === 'next' || go === 'prev') { pick_.step += go === 'next' ? 1 : -1; menu(); $('start').scrollTop = 0; $('menu').querySelector('.right_,.people')?.scrollTo(0, 0); return; }
  if (go === 'versus') { pick_.vs = choice.f; pick_.tag = 'all'; if (narrow()) pick_.step = 0; return menu(); } if (go === 'unversus') { pick_.vs = null; return menu(); } if (go === 'swap') { [choice.f, pick_.vs] = [pick_.vs, choice.f]; return menu(); } if (go === 'tale') { pick_.tale = !pick_.tale; return menu(); }
  if (go === 'continue') { const i = +b.dataset.slot; busy('Opening your world…'); const w = await base(s => s.get('w' + i)).catch(() => null); idle(); if (!w) { await drop(i); return menu('main', 'That world could not be opened.'); } slot = i; if (!await keepOld(i, w) && !await dialog(`<h2>No room for a copy</h2><p>This world comes from the older rules, and this device has no room to keep a copy of it. If you go on, it is changed for good.</p><div class="row"><button data-v="">Leave it as it is</button><button class="war" data-v="1">Go on</button></div>`)) return; try { return await begin({ W: w }, false); } catch (x) { console.error(x); return menu('main', 'That world could not be opened.'); } }
  if (go === 'begin') { busy('Shaping continents…'); await new Promise(r => setTimeout(r, 40)); slot = [0, 1, 2, 3].find(i => !shelf[i]) ?? shelf.map((m, i) => [m.at, i]).sort((a, b) => a[0] - b[0])[0][1]; try { await begin({ make: { seats: [{ n: 'You', f: choice.f }], diff: choice.diff, size: choice.size, pace: choice.pace } }, true); } catch (x) { console.error(x); menu('new', 'The world could not be made. Try again.'); } return idle(); }
  if (go === 'new' || go === 'host') { pick_.step = 0; pick_.vs = null; } if (go === 'new' && !store_('t3-teach')) choice.diff = 0;
  if (go === 'open' || go === 'join') {
    const code = ($('code')?.value || '').trim().toUpperCase(); if (go === 'join' && !/^[A-Z]{5}$/.test(code)) return menu('online', 'Enter the five letters of the room code.');
    busy('Connecting…');
    try {
      W = null; if (served) { const n = await joinServer({ code: go === 'join' ? code : undefined, name, make: go === 'open' ? choice : {} }, wire); const w = await new Promise((ok, no) => { let k = 0; const t = setInterval(() => { if (W) { clearInterval(t); ok(W); } else if (++k > 100) { clearInterval(t); n.close(); no(Error('The server did not send the world.')); } }, 100); }); enter(w, n.me, go === 'open', n); }
      else if (go === 'open') { const w = newWorld({ seats: [{ n: name, f: choice.f }], diff: choice.diff, size: choice.size, pace: choice.pace }); enter(w, 0, true, await hostRoom(lobby, w)); }
      else { const n = await joinRoom(lobby, { code, name }, wire); const w = await new Promise((ok, no) => { let k = 0; const t = setInterval(() => { if (W) { clearInterval(t); ok(W); } else { $('err').textContent = 'Receiving the world…'; if (++k > 900) { clearInterval(t); n.close(); no(Error('The world did not arrive.')); } } }, 100); }); enter(w, n.me, false, n); }
      if (net) toast(`Room code ${net.code}. Share it with friends.`, 'good', null, 20000);
    } catch (x) { net = null; idle(); menu(go === 'join' ? 'online' : 'host', x.message); } return idle();
  }
  menu(go);
});
function enter(w, who, fresh, link = null) {
  if (!w) return menu(); if (!link) enlistWorld(w); solo = link?.local ? link : null; net = link && !link.local ? link : null; W = w; me = who; speed = was = 1; acc = 0; over = false; linked = true; dismissed = new Set(); holds.clear(); since = fresh ? 0 : W.t; moments = []; showing?.end(); lastMsg = fresh ? 0 : Math.max(0, ...W.civs[me].msg.map(m => m.id)); pickNone(); tab = null; moreOpen = false; slid = drawn = ''; $('toasts').innerHTML = ''; $('start').hidden = true; $('hud').hidden = false; GFX.bare = false; GFX.spin(0); GFX.omni = false; if (link) lands(W); else census(W); ui.design = ui.lab = ui.brush = null; ui.sub = {}; going = null; needsAll = modesOpen = false; { const v = store_('t3-view'); ui.view = GFX.views.includes(v) ? v : mainViews()[0]; } if (fresh) codex.g++; if (!fresh && (W.civs[me].age >= 7 || (W.civs[me].age === 6 && W.fleets.some(f => f.o === me)))) once('launch');
  const c = civ(); GFX.world(W); GFX.planet(c.home, me); GFX.look(c.cap, 34, true); GFX.look(c.cap, 7.5); saved = performance.now(); if (fresh && !narrow()) { sel.tile = c.cap; tab = 'tile'; } refresh(); insets(true); save(); if (fresh && c.oo) setTimeout(async () => { while (showing || (moments.length && !tab)) await new Promise(r => setTimeout(r, 300)); if (W && civ()?.oo && !$('dlg').open) { await CARDS_.originCard(); teach.offer(true); } }, 2600); else teach.offer();
}
async function leave() { moments = []; showing?.end(); teach.stop(true); witness(); $('hud').hidden = true; const n = net, s = solo; if (!n) { $('hud').hidden = false; await save(); $('hud').hidden = true; } net = solo = null; n?.close(); s?.close(); battle = null; W = demo; me = 0; tab = null; ui.brush = null; holds.clear(); $('fight').hidden = $('score').hidden = true; $('start').hidden = false; show(); menu('main'); }
function show() { GFX.bare = GFX.omni = true; GFX.flat(false); GFX.select({ map: 'land', tile: undefined, hover: -1, aim: null }); GFX.world(demo); GFX.planet(demo.civs[0].home, -1); GFX.look(demo.civs[0].cap, 25, true); GFX.spin(.045); GFX.inset(innerWidth < 900 ? { b: innerHeight * .5, r: 0, t: 0 } : { b: 0, r: -innerWidth * .36, t: 0 }); }

// ---- The loop ----
let beat = 0, odd = 0;
function frame(dt) {
  if (!$('start').hidden) return; if (battle) return fightFrame(dt); if (!W) return; slide(1 - .0004 ** dt); placePointers();
  if (!solo && (!net || net.host)) { acc += holds.size && !net ? 0 : dt * (net ? 1 : speed); let n = 0; const t0 = performance.now(); while (acc >= STEP && n++ < 14 && performance.now() - t0 < 22) { acc -= STEP; tick(W); } if (acc > 3 * STEP * speed + 1) acc = 0; }
  codex.s += document.hidden || !speed ? 0 : dt;
  if ((beat += dt) > .2) { beat = 0; odd ^= 1; if (odd) news(); refresh(odd); teach.look(); } if (performance.now() - saved > 18000) snap(); if (performance.now() - saved > 20000) { saved = performance.now(); witness(); save(); }
}
addEventListener('visibilitychange', () => { if (document.hidden) save(); }); addEventListener('pagehide', save); addEventListener('resize', () => { if (!$('start').hidden && demo) { show(); menu(); } else if (!battle && W) { refresh(); insets(); } });
// The keyboard of a phone covers the lower half: make room for it and bring the field into view.
window.visualViewport?.addEventListener('resize', () => { const v = visualViewport, kb = Math.max(0, innerHeight - v.height * v.scale); document.documentElement.style.setProperty('--kb', kb > 120 ? kb + 'px' : '0px'); const e = document.activeElement; if (kb > 120 && e?.matches('input,textarea')) setTimeout(() => e.scrollIntoView({ block: 'center' }), 60); });

const shelved = sheet(); // read before the first frame is drawn: on a slow device every answer waits behind one
setTimeout(() => { // let the title paint before the heavy work
  try {
    GFX.init($('gl'), $('ov'), { models: () => { $('dock')._h = $('body')._h = null; if (W && $('start').hidden) refresh(); }, tap: tapped, frame, sound: k => Snd.play(k), hover(r) { if (!battle && $('start').hidden) GFX.select({ hover: GFX.at === 'planet' ? r.tile ?? -1 : -1 }); }, out() { if ($('start').hidden && !battle) { const p = GFX.p; GFX.galaxy(me); GFX.look(p, 14, true); GFX.look(p, 80); pickNone(); tab = null; refresh(); } }, enter(p) { if (civ().seen.includes(p) && W.sys[p].tiles.length) { LOCAL.visit(p); GFX.dist(43); } },
      box(b, screen) { if (GFX.at !== 'planet') return; const l = GFX.within(b); if (l.length) { sel = { armies: l.filter(id => W.armies.some(a => a.id === id && a.o === me)) }; tab = sel.armies.length ? 'army' : null; refresh(); } } });
  } catch (e) { console.error(e); $('wait').textContent = 'This device or browser could not start WebGL, which the game needs.'; return; }
  GFX.level(store_('t3-level') || (store_('t3-fast') ? 'low' : 'auto')); GFX.cap?.(+store_('t3-cap') || 0); demo = newWorld({ seats: [], size: 24 }); { // a world some thousands of years on, for the title screen
    const s = demo.sys[demo.civs[0].home], S_ = sphere(s.f), q = []; for (const c of demo.civs) { c.age = [3, 6, 8, 9][c.i % 4]; if (c.home === demo.civs[0].home) q.push(c.cap); }
    for (const i of q) for (const j of S_.nb[i]) if (s.tiles[j].t && s.tiles[j].o < 0 && Math.random() < .995) { s.tiles[j].o = s.tiles[i].o; delete s.tiles[j].mi; q.push(j); }
    for (const i of q) { const t = s.tiles[i]; t.l = 1 + rnd(3); t.b = pick(['work', 'work', 'market', 'shop', 'school', 'temple', 'power', 'foundry', 'tower', 'clinic', 'grove', null]); } for (const e of ['rain', 'storm', 'fire', 'frost', 'bloom']) for (let k = 0; k < 5; k++) touch(demo, demo.civs[0].home, rnd(s.tiles.length), e); census(demo); for (const c of demo.civs) recalc(demo, c);
  } $('wait').hidden = true; show(); shelved.then(() => menu());
}, 60);
if (location.protocol.startsWith('http')) fetch('api/ping').then(r => r.ok ? r.json() : null).then(r => { if (r && r.type3) { served = true; if (menuPage === 'online') menu(); } }).catch(() => {});
window.claude?.use?.('room').then(r => { lobby = r; if (r && menuPage === 'online' && !$('start').hidden) menu(); }).catch(() => {});
if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !window.claude) navigator.serviceWorker.register('sw.js').catch(() => {});
window.T3 = { enter, begin, get W() { return W; }, get battle() { return battle; }, get solo() { return solo; }, command, act, focusOn, refresh: () => refresh(), set speed(v) { setSpeed(v); }, get speed() { return speed; }, get tab() { return tab; }, get sel() { return sel; }, open, ui, codex, set, kids };

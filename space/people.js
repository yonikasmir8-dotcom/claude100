// The people and places you see: painted portraits of leaders and commanders, and plates for events. Pictures come from tools/people.py.
// <art> written by tools/people.py, do not edit between these marks
const PAINTED = [
  {"k": "cmdr-e0-01", "e": [0], "x": 0.562, "y": 0.252, "cmd": 1, "sex": "f", "alt": "A short-haired field commander in a dented bronze shoulder guard and rough linen"},
  {"k": "cmdr-e0-02", "e": [0], "x": 0.598, "y": 0.309, "cmd": 1, "sex": "m", "alt": "A scarred horse-lord in a plumed helm, with furs over laced leather"},
  {"k": "cmdr-e1-01", "e": [1], "x": 0.545, "y": 0.229, "cmd": 1, "sex": "f", "alt": "A silver-haired veteran in battered steel armour and a red wool scarf"},
  {"k": "cmdr-e1-02", "e": [1], "x": 0.582, "y": 0.223, "cmd": 1, "sex": "m", "alt": "A young captain with loose dark hair, in a studded coat with a helmet on the shoulder"},
  {"k": "cmdr-e2-01", "e": [2], "x": 0.557, "y": 0.249, "cmd": 1, "sex": "f", "alt": "A tired, unbending officer with greying hair, in a heavy dark greatcoat"},
  {"k": "cmdr-e2-02", "e": [2], "x": 0.548, "y": 0.287, "cmd": 1, "sex": "m", "alt": "A broad, weathered officer with a scarred brow, in a cloth cap and field coat"},
  {"k": "cmdr-e2-03", "e": [2], "x": 0.504, "y": 0.2, "cmd": 1, "n": 3, "sex": "m", "alt": "A young officer with short dark hair, in a grey-green greatcoat with bronze buttons"},
  {"k": "cmdr-e2-04", "e": [2], "x": 0.549, "y": 0.211, "cmd": 1, "n": 3, "sex": "f", "alt": "A freckled officer with auburn hair pinned back, in a dark tunic with leather straps"},
  {"k": "cmdr-e3-01", "e": [3], "x": 0.568, "y": 0.241, "cmd": 1, "sex": "f", "alt": "A shaven-headed commander with a scarred cheek, in scuffed powered armour with amber lights"},
  {"k": "cmdr-e3-02", "e": [3], "x": 0.578, "y": 0.26, "cmd": 1, "sex": "f", "alt": "A freckled, fair-haired commander in a worn ivory pressure suit"},
  {"k": "cmdr-e3-03", "e": [3], "x": 0.567, "y": 0.228, "cmd": 1, "n": 2, "sex": "m", "alt": "A close-cropped commander with a scarred cheek, in a blue-grey uniform edged with worn bronze"},
  {"k": "cmdr-e3-04", "e": [3], "x": 0.511, "y": 0.258, "cmd": 1, "n": 2, "sex": "m", "alt": "A silver-haired admiral with a heavy moustache and a scarred brow, in a high-collared greatcoat"},
  {"k": "early-clan-leader", "e": [0], "x": 0.556, "y": 0.208, "sex": "f", "alt": "A broad-shouldered woman with long dark curls, a woven shawl and a necklace of teeth, before thatched huts at dusk"},
  {"k": "industrial-statesman", "e": [2], "x": 0.557, "y": 0.232, "sex": "m", "alt": "A grey-bearded man in a black frock coat and high collar, before a window on factory chimneys"},
  {"k": "leader-e0-02", "e": [0], "x": 0.571, "y": 0.283, "sex": "m", "alt": "An old king with a grey beard, in a bronze helm with a red crest and a bronze collar"},
  {"k": "leader-e0-03", "e": [0], "x": 0.543, "y": 0.231, "sex": "f", "alt": "A young woman with long dark braids, a bronze headband and undyed linen"},
  {"k": "leader-e0-04", "e": [0], "x": 0.549, "y": 0.207, "sex": "m", "alt": "A red-bearded war chief with a scar across one eye, in heavy furs"},
  {"k": "leader-e1-01", "e": [1], "x": 0.562, "y": 0.244, "sex": "f", "alt": "A dark-haired queen in a plain steel crown and a black velvet cloak bordered with gold leaves"},
  {"k": "leader-e1-02", "e": [1], "x": 0.537, "y": 0.204, "sex": "m", "alt": "A bearded marshal with a scarred cheek, in polished shoulder armour over undyed cloth"},
  {"k": "leader-e1-03", "e": [1], "x": 0.55, "y": 0.209, "sex": "m", "alt": "A young merchant prince in a feathered black cap and a gold chain, before a hazy harbour"},
  {"k": "leader-e1-04", "e": [1], "x": 0.572, "y": 0.201, "sex": "f", "alt": "A stern grey-haired abbess in a dark veil, holding books and scrolls"},
  {"k": "leader-e1-05", "e": [1], "x": 0.543, "y": 0.215, "sex": "f", "alt": "A young duchess with a jewelled hairpin and a dark cloak woven with pale flowers"},
  {"k": "leader-e1-06", "e": [1], "x": 0.52, "y": 0.257, "sex": "m", "alt": "A grey-bearded ruler in an ivory turban and a dark cloak held by a bronze brooch"},
  {"k": "leader-e2-02", "e": [2], "x": 0.524, "y": 0.208, "sex": "m", "alt": "A general with a short beard, in a grey greatcoat with brass buttons"},
  {"k": "leader-e2-03", "e": [2], "x": 0.531, "y": 0.257, "sex": "f", "alt": "A composed stateswoman with waved dark hair, in a grey suit and pearl earrings"},
  {"k": "leader-e3-01", "e": [3], "x": 0.537, "y": 0.242, "sex": "f", "alt": "A silver-streaked admiral in a dark suit with a metal sealing collar"},
  {"k": "leader-e3-02", "e": [3], "x": 0.545, "y": 0.24, "sex": "f", "alt": "An elderly woman with silver curls and slim glowing implants at her temples, in ivory and black robes"},
  {"k": "leader-e3-03", "e": [3], "x": 0.553, "y": 0.246, "alt": "A young person with short dark hair, in a high grey collar and an ivory wrap"},
  {"k": "leader-e3-04", "e": [3], "x": 0.525, "y": 0.227, "n": 3, "sex": "m", "alt": "A silver-haired man in round spectacles and a pale cloak traced with bronze circuits"},
  {"k": "leader-e3-05", "e": [3], "x": 0.505, "y": 0.227, "n": 3, "sex": "m", "alt": "A bearded man with cropped curls, in an ivory coat with plum lapels and bronze trim"},
  {"k": "orchard-director", "e": [2, 3], "x": 0.569, "y": 0.205, "p": 21, "sex": "m", "alt": "A stern grey-haired man in a high-collared green uniform stitched with a tree, before a glass garden dome"},
  {"k": "people-00-e0", "e": [0], "x": 0.518, "y": 0.19, "p": 0, "n": 3, "sex": "m", "alt": "A smiling trader with long dark curls, holding brass scales and a clay tally"},
  {"k": "people-00-e1", "e": [1], "x": 0.53, "y": 0.177, "p": 0, "n": 3, "sex": "f", "alt": "A merchant with a teal headscarf and a medallion of scales, holding a leather ledger"},
  {"k": "veyran-envoy", "e": [3], "x": 0.573, "y": 0.22, "p": 4, "sex": "f", "alt": "A dark-haired woman in crimson robes with gold sunbursts, before a window on a planet from orbit"},
];
const PLATES = {
  "battle": "Two armies meet in a misty valley at sunrise, watched by a leader on a hill",
  "colony": "Glass domes full of gardens under a red cliff, with a great planet rising",
  "contact": "Three envoys greet three tall strangers in a hall above a green world",
  "council": "Five councillors argue over a map by candlelight while someone stands at the window",
  "crisis": "People on a terrace watch dark angular ships cross the night sky over a harbour city",
  "launch": "A crowd on a hill watching the first rocket climb above a coastal city",
  "settlement": "People raising the first mud and timber houses beside a river at sunrise",
  "siege": "A walled city at night under the moon, with the tents of an army before its gate"
};
// </art>
const eraOf = c => typeof era === 'function' ? era(c.age) : c.age < 3 ? 0 : c.age < 5 ? 1 : c.age < 8 ? 2 : 3;
const seed_ = s => { let h = 2166136261; for (const x of s) h = Math.imul(h ^ x.codePointAt(0), 16777619); h = Math.imul(h ^ h >>> 15, 2246822507); return (h ^ h >>> 13) >>> 0; };
const text_ = s => String(s ?? '').replace(/[&<>"']/g, x => `&#${x.charCodeAt(0)};`), tint_ = c => /^#[\da-f]{3,8}$/i.test(c.c) ? c.c : '#b9985a';
// The paintings a world may use by itself: those that existed when it began (W.art), so nobody changes face because the list grew.
const deck_ = () => { const art = typeof W !== 'undefined' && W?.art || 1; return PAINTED.filter(p => (p.n || 1) <= art); };
const SHE = 'Dara Edda Gwen Inez Kira Mina Orla Petra Tove Ursa Yara'.split(' '), HE = 'Bram Cato Faro Hiro Leif Nils Rafe Zane'.split(' '), suits = (name, sex) => !sex || !(sex === 'f' ? HE : SHE).includes(name.split(' ')[0]);
// Every picture made for an era; if none exists yet, the nearest era lends its own.
function pool(e, ok) { for (const k of [e, e - 1, e + 1, e - 2, e + 2, e - 3, e + 3]) { const l = deck_().filter(p => p.e.includes(k) && ok(p)); if (l.length) return l; } return []; }
// The face of a nation. Its own people's portrait comes first; the rest go to whoever has none, you before the others and neighbours before strangers.
// While the pack is small a nation rather borrows a face of another era than share one, and it keeps its face until it enters a new era itself.
const faces = new Map(); let facesOf = '';
function faceOf(c) {
  const live = typeof W !== 'undefined' && W?.civs?.includes(c) ? W.civs : null, own = d => deck_().find(p => p.p === d.f && p.e.includes(eraOf(d))), gap = (p, e) => Math.min(...p.e.map(k => Math.abs(k - e)));
  const kept = c.faces && PAINTED.find(p => p.k === c.faces[eraOf(c)]); if (kept) return kept; // chosen by the world itself when this people entered the era
  if (!live) return own(c) || (l => l[seed_('f' + c.f) % l.length])(pool(eraOf(c), p => !p.cmd && p.p === undefined));
  const world = W.sys[0].n + W.sys.length; if (facesOf !== world) { facesOf = world; faces.clear(); } const mine = typeof me === 'number' ? me : -1;
  if (faces.get(c.i)?.e !== eraOf(c)) for (const d of [...live].sort((a, b) => (b.i === mine) - (a.i === mine) || a.i - b.i)) {
    const e = eraOf(d); if (faces.get(d.i)?.e === e) continue; faces.delete(d.i); const used = p => [...faces.values()].filter(x => x.p === p).length, taken = p => p.p !== undefined && live.some(x => x.f === p.p);
    faces.set(d.i, { e, p: own(d) || deck_().filter(p => !p.cmd && !taken(p)).sort((a, b) => used(a) - used(b) || gap(a, e) - gap(b, e) || seed_(world + a.k) - seed_(world + b.k))[0] });
  }
  return faces.get(c.i).p;
}
// A stand-in commander for the head of state, so the small portrait and the large one show the same person.
function leaderOf(c) {
  const p = faceOf(c), s = seed_(`${c.i}:${c.f}:${eraOf(c)}:${typeof W !== 'undefined' && W?.sys?.[0]?.n || ''}`), [first, last] = typeof CAPTAINS !== 'undefined' ? CAPTAINS : [['Asa'], ['Morrow']], l = first.filter(n => suits(n, p?.sex));
  return { id: `lead${c.i}`, n: `${l[s % l.length]} ${last[(s >>> 8) % last.length]}`, lead: 1, lv: 1, sc: [] };
}
function commanderArt(m, c) {
  const boss = faceOf(c); if (m.lead) return [boss, 0]; const own_ = m.face && PAINTED.find(p => p.k === m.face); if (own_) return [own_, seed_(m.n + m.id) >>> 9 & 1];
  // Officers are dealt faces in turn by the number they were commissioned under (m.no), so rivals differ and each keeps one face through an era, whoever they serve.
  if (m.tr) { const near = g => deck_().filter(p => p.p === undefined && Math.min(...p.e.map(k => Math.abs(k - eraOf(c)))) <= g).sort((a, b) => !!b.cmd - !!a.cmd), s = m.no ?? seed_(m.n + m.id), l = [near(0), near(1)].map(l => l.filter(p => suits(m.n, p.sex))).find(l => l.some(p => p !== boss)) || near(0); let p = l[s % l.length]; if (p === boss) p = l[(s + 1) % l.length]; if (p) return [p, seed_(m.n + m.id) >>> 9 & 1]; }
  // Heads of state are left out while there are faces enough; then the nearest eras lend theirs, so that a staff is not one man many times.
  const s = seed_(m.n + m.id), e = eraOf(c), busy = new Set([...faces.values()].map(x => x.p)), all = deck_().filter(p => p !== boss && p.p === undefined), by = g => all.filter(p => Math.min(...p.e.map(k => Math.abs(k - e))) <= g), free = by(1).filter(p => !busy.has(p)), l = free.length > 3 ? free : by(0).length > 5 ? by(0) : by(1).length > 3 ? by(1) : all, fit = l.filter(p => suits(m.n, p.sex)), n = fit.length ? fit : l;
  return [n[s % n.length] || boss, s >>> 9 & 1];
}
// Old wounds, engraved on small brass studs along the frame. Order as in SCARS (war.js).
const WOUNDS = ['one eye lost', 'an iron jaw', 'half a hand', 'a burned face', 'a limp', 'a voice like gravel', 'a missing ear', 'a scar from brow to chin'];
const STUDS = ['<path d="M2 7c4-4 8-4 12 0-4 4-8 4-12 0zM3 13 13 2"/>', '<path d="M3 4v4c0 4 10 4 10 0V4M3 7h10M6 7v4m4-4v4"/>', '<path d="M4 13V6m3 5V3m3 8V8m-6 5h7"/>', '<path d="M8 2c4 4 5 6 4 9a4 4 0 0 1-8 0c0-3 3-4 4-9z"/>', '<path d="M7 2v7l-3 4h4m4-11v12"/>', '<path d="M2 6v4h3l4 3V3L5 6zm9-1 3 6m0-6-3 6"/>', '<path d="M5 6c0-5 7-5 7 0 0 4-4 3-4 7M3 13 13 3"/>', '<path d="M11 2 5 14M5 5l4 2M5 9l3 1"/>'];
// Who on one screen would be a second copy of a face already there: they are shown by their colours and initials instead. Whoever comes first in [[commander, nation], ...] keeps the face.
function twins(l) { const had = new Map(), out = new Set(), id = (m, c) => c.i + ':' + m.id; for (const [m, c] of l) { if (!m || !c) continue; const k = commanderArt(m, c)[0]?.k, q = had.get(k); q === undefined ? had.set(k, id(m, c)) : q !== id(m, c) && out.add(id(m, c)); } return (m, c) => out.has(id(m, c)); }
const seal_ = (m, c) => `<span class="seal_">${typeof emblem === 'function' ? emblem(c, 200) : ''}<b>${text_(String(m.n).split(' ').map(x => x[0]).slice(0, 2).join(''))}</b></span>`;
// Rank as it is worn: up to three chevrons, and a bar above them from the fourth rank on.
const rank_ = lv => `<svg class="rk" viewBox="0 0 20 20" aria-hidden="true">${[...Array((lv - 1) % 3 + 1)].map((_, k) => `<path d="M3 ${17 - k * 4}l7-4 7 4"/>`).join('')}${lv > 3 ? '<path d="M3 3h14"/>' : ''}</svg>`;
function portrait(m, c, size = 64, seal) {
  const [p, turn] = seal ? [] : commanderArt(m, c), sc = [...new Set(m.sc || [])].filter(k => WOUNDS[k]), stud = Math.round(Math.max(13, Math.min(22, size * .2))), fit = size < 48 ? 0 : Math.max(1, Math.floor((size - 6) / (stud + 1))), show = fit ? sc.slice(-fit) : [], tale = sc.map(k => WOUNDS[k]).join(', ');
  return `<span class="pt" role="img" aria-label="${m.lead ? 'Leader' : 'Portrait of'} ${text_(m.n)}${tale ? `. Wounds: ${tale}` : ''}" style="--s:${+size}px;--c:${tint_(c)}"${tale ? ` data-tip="${text_(`<b>${text_(m.n)}</b><br>Old wounds: ${tale}`)}"` : ''}>${p ? `<img src="art/people/${p.k}-s.webp" alt="" width="${+size}" height="${+size}" loading="lazy" decoding="async"${turn ? ' class="turn"' : ''}>` : seal ? seal_(m, c) : ''}${show.length ? `<i class="studs" style="--w:${stud}px">${show.map(k => `<svg viewBox="0 0 16 16" aria-hidden="true">${STUDS[k]}</svg>`).join('')}</i>` : ''}${m.tr && size >= 48 ? rank_(m.lv) : ''}</span>`;
}
const wound = k => `<svg class="wd" viewBox="0 0 16 16" aria-hidden="true">${STUDS[k] || ''}</svg>`;
// Fills whatever holds it. The face keeps its place whether the box is tall or wide.
function personArt(m, c, seal) {
  const [p, turn] = commanderArt(m, c); if (seal || !p) return seal ? `<div class="leadart" style="--c:${tint_(c)}">${seal_(m, c)}</div>` : '';
  return `<div class="leadart" style="--c:${tint_(c)}"><img${turn ? ' class="turn"' : ''} src="art/people/${p.k}.webp" alt="${text_(`${m.n}${m.lead ? `, who leads ${c.n}` : ''}. ${p.alt}`)}" width="720" height="900" loading="lazy" decoding="async" style="object-position:${Math.round(p.x * 100)}% ${Math.round(p.y * 35)}%"></div>`;
}
const leaderArt = c => personArt(leaderOf(c), c);
// The picture for an event. Until its own plate is painted, a related one stands in. small: the 640 wide copy for phones and cards.
const STANDIN = { farm: 'settlement', village: 'settlement', space: 'launch' };
function scene(key, small) { const k = Object.hasOwn(PLATES, key) ? key : Object.hasOwn(PLATES, STANDIN[key]) ? STANDIN[key] : ''; return k && `art/scenes/${k}${small ? '-s' : ''}.webp`; }
if (typeof document !== 'undefined') document.head.insertAdjacentHTML('beforeend', `<style>
.pt{position:relative;display:inline-block;flex:none;width:var(--s);height:var(--s);overflow:hidden;border-radius:3px;background:radial-gradient(circle at 50% 38%,#3b3a34 0 24%,transparent 25%),radial-gradient(ellipse at 50% 108%,#3b3a34 0 48%,transparent 49%),#15181a;box-shadow:0 0 0 1px #0b0d0e,0 0 0 2px #8d7446,0 2px 6px #000a;border-bottom:3px solid var(--c);box-sizing:border-box;vertical-align:middle}
.pt img{display:block;width:100%;height:100%;object-fit:cover;object-position:50% 30%;color:transparent}.pt img.turn{transform:scaleX(-1)}
.pt::after{content:"";position:absolute;inset:0;box-shadow:inset 0 1px 0 #ffffff26,inset 0 0 calc(var(--s)*.16) #000a;pointer-events:none}
.studs{position:absolute;z-index:1;left:2px;bottom:2px;display:flex;flex-direction:column-reverse;gap:1px}.studs svg{width:var(--w);height:var(--w);flex:none;padding:2px;box-sizing:border-box;fill:none;stroke:#241a0a;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;border-radius:50%;background:radial-gradient(circle at 35% 28%,#f0dcae,#b9985a 55%,#6e5529);box-shadow:0 0 0 1px #0b0d0e,0 1px 2px #000}
.seal_{position:relative;display:grid;place-items:center;width:100%;height:100%;overflow:hidden;background:radial-gradient(circle at 50% 38%,color-mix(in srgb,var(--c) 62%,#0b0d0f),color-mix(in srgb,var(--c) 16%,#0b0d0f) 78%)}.seal_>img{width:62%!important;height:auto!important;margin-bottom:22%;filter:drop-shadow(0 2px 3px #000a)}.seal_>b{position:absolute;left:0;right:0;bottom:0;padding-left:7%;font:600 calc(var(--s,240px)*.21)/1.35 'Crimson Pro',Georgia,serif;letter-spacing:.08em;color:#f0d7a0;background:linear-gradient(#0b0d0f00,#0b0d0fe0 45%)}.rk{position:absolute;z-index:1;right:2px;bottom:2px;width:clamp(15px,calc(var(--s)*.24),24px);height:clamp(15px,calc(var(--s)*.24),24px);padding:1px;box-sizing:border-box;border-radius:2px;background:#0b0d0fd9;fill:none;stroke:#f0d7a0;stroke-width:2.2}
.leadart img.turn{transform:scaleX(-1)}.leadart{position:relative;width:100%;height:100%;min-height:0;overflow:hidden;background:#15181a}.leadart img{display:block;width:100%;height:100%;object-fit:cover}
.leadart::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(#0000 62%,#0d0f10d9),linear-gradient(0deg,color-mix(in srgb,var(--c) 22%,transparent),transparent 30%);border-bottom:3px solid var(--c)}
</style>`);
if (typeof module !== 'undefined') module.exports = { PAINTED, PLATES, portrait, leaderOf, leaderArt, scene, faceOf, twins, commanderArt };
if (typeof require !== 'undefined' && require.main === module) { // node people.js
  const ok = require('assert'), fs = require('fs'), civs = Array.from({ length: 16 }, (_, i) => ({ i, f: i, n: `<b>${i}`, c: '#aa3322', age: 9 })), l = pool(3, p => !p.cmd); globalThis.W = { civs, sys: [{ n: 'Test' }] };
  const faces = civs.map(c => faceOf(c).k); ok(new Set(faces).size >= Math.min(16, l.filter(p => p.p === undefined || p.p < 16).length)); civs[3].age = 1; ok.deepEqual(faces.filter((_, i) => i !== 3), civs.filter(c => c.i !== 3).map(c => faceOf(c).k));
  for (const p of PAINTED) ok(fs.existsSync(`${__dirname}/art/people/${p.k}.webp`) && fs.existsSync(`${__dirname}/art/people/${p.k}-s.webp`)); for (const k in PLATES) ok(fs.existsSync(`${__dirname}/${scene(k)}`) && fs.existsSync(`${__dirname}/${scene(k, 1)}`));
  { const c = { ...civs[5], age: 0 }, art = no => commanderArt({ id: 7, n: 'Bram Hale', tr: [], no }, c)[0], l = [1, 2, 3].map(art); ok(l.every(p => p.e.includes(0) && p !== faceOf(c)) && new Set(l).size > 1 && l.some(p => p.cmd)); civs[9].age = 5; faceOf(civs[9]); ok.equal(art(1), l[0]); }
  { const c = { ...civs[5], age: 0 }, m = { id: 1, n: 'Bram Hale', tr: [], lv: 5, face: 'cmdr-e2-02' }, n = { ...m, id: 2 }, two = twins([[m, c], [n, c]]); ok.equal(commanderArt(m, c)[0].k, m.face); ok(!two(m, c) && two(n, c)); ok(portrait(n, c, 64, true).includes('>BH</b>')); } // a face given for life is kept, and one screen shows it once
  ok(!/<b>\d|"[^"]*<script/.test(portrait({ id: 1, n: '"><script>', sc: [0, 7, 99] }, civs[0]) + leaderArt(civs[0]))); console.log('people.js: all good');
}

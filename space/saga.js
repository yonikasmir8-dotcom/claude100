// The long memory: tales that return, roads of one's own, and what an age sounds like.
// Tales here carry conditions (if) and rewards beyond resources. befits() and bestow() below read them; sim.js and fate.js call those.
if (typeof module !== 'undefined') Object.assign(globalThis, require('./tales.js'));

// ---- The engine of memory ----
// if: every key must hold. f peoples, path main paths, cnt [path, discoveries], gv governments, eth [scale, at least; negative means at most], war 0 or 1, low / high stability, got [a count of COUNT, at least],
// ev "key:choices" (any of a list) and at least gap seconds ago, no "key" (never answered that way), cross "Name:choice", tale "Quest", om an omen, pat has a patron god,
// mem: who remembers this about you (see MEMO in war.js), at least gap or 240 seconds ago. {who} is then what they remember.
// who: the other people a tale is about. near, foe, friend, rival (a commander who hates you), same (whoever the earlier tale was about) or f12 (that people, once met).
const CHAIN_GAP = 300;
const recalls = (c, s) => s.split(',').map(x => { const [k, l] = x.split(':'), h = c.ch && c.ch[k]; return h && (!l || l.includes(h[0])) ? h : null; }).find(Boolean) || null;
function befits(W, c, w) {
  const out = {}; if (!w) return out;
  if ((w.f && !w.f.includes(c.f)) || (w.path && !w.path.includes(c.main)) || (w.cnt && !(c.cnt[w.cnt[0]] >= w.cnt[1])) || (w.gv && !w.gv.includes(c.gv))) return null;
  if (w.eth && !(w.eth[1] < 0 ? c.et[w.eth[0]] <= w.eth[1] : c.et[w.eth[0]] >= w.eth[1])) return null;
  if ((w.low && c.sb >= w.low) || (w.high && c.sb < w.high) || (w.war !== undefined && atWar(W, c) !== !!w.war) || (w.got && !(COUNT[w.got[0]](c) >= w.got[1])) || (w.pat && c.pat === null)) return null;
  if ((w.om && !W.om.some(o => OMENS[o].n === w.om)) || (w.no && recalls(c, w.no)) || (w.tale && !c.end.some(e => QUESTS[e[0]].n === w.tale))) return null;
  if (w.cross && !c.crd.some(([i, k]) => { const [n, l] = w.cross.split(':'); return CROSS[i].n === n && (!l || l.includes(k)); })) return null;
  const h = w.ev && recalls(c, w.ev); if (w.ev && (!h || W.t - h[1] < (w.gap ?? CHAIN_GAP))) return null;
  if (w.mem) { const l = W.civs.filter(d => met(W, c.i, d.i)).flatMap(d => (d.mem || []).filter(m => m.f === c.i && m.k === w.mem && W.t - m.t >= (w.gap ?? 240)).map(m => ({ v: d.i, ...(m.x && { m: m.x }) }))); return l.length ? pick(l) : null; }
  if (!w.who) return out;
  if (w.who === 'same') { const d = h && W.civs[h[2]]; return d && !d.dead ? { v: d.i, ...(h[3] && { m: h[3] }) } : null; }
  const l = W.civs.filter(d => met(W, c.i, d.i) && c.lord !== d.i && d.lord !== c.i);
  if (w.who === 'rival') { const r = l.flatMap(d => d.cm.filter(m => hates(m, c.i)).map(m => [hates(m, c.i), d.i, m])).sort((a, b) => b[0] - a[0])[0]; return r ? { v: r[1], m: named(r[2]) } : null; }
  const x = l.filter(d => w.who === 'foe' ? W.st[c.i][d.i] === WAR : w.who === 'friend' ? W.st[c.i][d.i] >= PACT : w.who === 'near' ? W.st[c.i][d.i] !== WAR : d.f === +w.who.slice(1));
  return x.length ? { v: pick(x).i } : null;
}
// The next happening for a people, or null. What follows from an earlier choice mostly comes first.
function nextTale(W, c) {
  const l = []; EVENTS.forEach((E, i) => { if (c.age < E.a[0] || c.age > E.a[1] || c.evd.includes(i) || (E.k && c.ch && c.ch[E.k])) return; const s = befits(W, c, E.if); if (s) l.push([i, s, !E.if ? 1 : E.if.ev || E.if.mem ? 7 : 3]); });
  if (!l.length) { c.evd = []; return null; } const next = l.filter(x => x[2] === 7), [i, s] = weighted(next.length && Math.random() < .6 ? next : l, x => x[2]); return { i, ...s };
}
// e: the event or quest a text belongs to. Fills in who it is about.
const taleOf = k => EVENTS.findIndex(E => E.k === k);
function told(W, c, text, e = {}) {
  if (!text.includes('{')) return text; const d = W.civs[e.v], G = GODS[W.gods[c.pat ?? 0]];
  return text.replace(/\{(\w+)\}/g, (_, k) => ({ they: d && d.n, their: d && NATURE[d.f].adj, city: d && FACTIONS[d.f].cap, who: e.m, me: FACTIONS[c.f].cap, god: G.n, home: W.sys[c.home].n })[k] || 'somebody');
}
// Pays out a reward R earned by a tale called name at a place. e: who it was about.
function bestow(W, c, R, name, p, i, e = {}) {
  const d = W.civs[e.v], cap = x => clamp(x, 0, 100);
  if (R.fx) c.leg.push([name, R.fx]); if (R.give) give(c, R.give, COST(c.age)); if (R.relic) relic(W, c); if (R.units) muster(W, c, R.units.map(n => n * (1 + c.age * .15)));
  if (R.eth) shift(W, c, ...R.eth); if (R.path !== undefined && !shutOut(c, R.path)) c.gain[R.path] = (c.gain[R.path] || 0) + 1;
  if (R.el) for (const j of around(W.sys[p].f, i, 1)) touch(W, p, j, R.el, c.i); if (R.ley) W.sys[p].tiles[i].ly = 1;
  if (R.sb) c.sb = cap(c.sb + R.sb); if (R.ws) c.ws = cap(c.ws + R.ws); if (R.pop) c.pop *= 1 + R.pop; if (R.mp) c.mp += limit(c) * R.mp; if (R.know && c.res) c.pr[c.res] = (c.pr[c.res] || 0) + techCost(W, c, c.res) * R.know;
  if (R.favour) favour(W, c, c.pat ?? 0, R.favour);
  // "{who}" as a hero: the very commander the tale was about changes sides.
  if (R.hero && c.cm.length < 7) { const [n, t, lv] = R.hero.split(','), old = n === '{who}' && d && d.cm.find(m => named(m) === e.m); if (old) { d.cm = d.cm.filter(m => m !== old); Object.assign(old, { at: null, vs: {}, pick: null }); c.cm.push(old); } else c.cm.push({ id: W.id++, n: told(W, c, n, e), tr: [+t], lv: +lv, xp: 0, at: null, pick: null }); msg(W, c, `${c.cm.at(-1).n} joins your commanders.`, 'good'); }
  if (d && !d.dead) {
    if (R.op) { W.op[d.i][c.i] = clamp(W.op[d.i][c.i] + R.op, -100, 100); W.op[c.i][d.i] = clamp(W.op[c.i][d.i] + R.op / 2, -100, 100); }
    if (R.net) c.net[d.i] = cap((c.net[d.i] || 0) + R.net); if (R.cb) c.cb[d.i] = W.t + 240; if (R.calm) W.truce[c.i][d.i] = W.truce[d.i][c.i] = Math.max(W.truce[c.i][d.i], W.t + 240);
     }
  recalc(W, c);
}
// The same reward in words, one string each, for the interface.
function boons(W, c, R, e = {}) {
  if (!R) return []; const l = [], d = W.civs[e.v], n = d ? d.n : 'them', s = x => `${x < 0 ? '−' : '+'}${Math.abs(x)}`;
  if (R.fx) l.push(`${fxText(R.fx)} for good`); if (R.units) l.push('Soldiers join you'); if (R.relic) l.push('A relic'); if (R.hero) l.push(`${told(W, c, R.hero.split(',')[0], e)} joins your commanders`); if (R.path !== undefined && !shutOut(c, R.path)) l.push(`The path of the ${PATHS[R.path].n} opens wider`);
  if (R.eth) l.push(`Your people grow more ${ETHOS[R.eth[0]].n[R.eth[1] > 0 ? 1 : 0].toLowerCase()}`); if (R.op) l.push(`${s(R.op)} relations with ${n}`); if (R.net) l.push(`Spies in ${n}`); if (R.cb) l.push(`A just cause for war against ${n}`); if (R.calm) l.push(`No war with ${n} for four minutes`);
  if (R.sb) l.push(`${s(R.sb)} stability now`); if (R.ws) l.push(`${s(R.ws)} war support now`); if (R.pop) l.push(`${s(Math.round(R.pop * 100))}% people`); if (R.mp) l.push(`${s(Math.round(R.mp * 100))}% manpower`); if (R.know) l.push('A step ahead in what you are studying'); if (R.favour) l.push(`${s(R.favour)} favour`);
  if (R.el) l.push(`${ELEM[R.el].n} land`); if (R.ley) l.push('A ley node'); return l;
}
// More things a quest may count. fate.js merges these into COUNT.
const TALLY = { dock: c => c.s.b.dock + c.s.b.market, fort: c => c.s.b.fort, cell: c => (c.cell || []).length, faith: c => Math.max(...c.fav) };

// ---- Reading the short forms ----
// "key=value;key=value" into an object. Lists of numbers are parted by spaces, effects are names from FX, "-" before one turns it round.
const weigh = (keys, n) => { const o = {}; for (const k of keys.split(' ')) { const neg = k[0] === '-', q = neg ? k.slice(1) : k, v = steps(q, n)[q]; o[q] = +((o[q] || 0) + (neg ? -v : v)).toFixed(3); } return o; };
const WORDS = ['mem', 'ev', 'no', 'cross', 'tale', 'om', 'who', 'hero', 'el'], LISTS = ['f', 'path', 'gv', 'cnt', 'eth', 'units'];
const pairs = (s, fx = 1) => { const o = {}; for (const p of s.split(';').map(x => x.trim()).filter(Boolean)) { const [k, v] = p.split('='); o[k] = v === undefined ? 1 : k === 'fx' ? weigh(v, fx) : k === 'give' ? Object.fromEntries(v.split(',').map(x => { const [r, n] = x.trim().split(' '); return [r, +n]; })) : k === 'got' ? [v.split(' ')[0], +v.split(' ')[1]] : WORDS.includes(k) ? v : LISTS.includes(k) && !(k === 'path' && fx < 1) ? v.split(' ').map(Number) : +v; } return o; };
const blocks = s => s.trim().split(/\n(?=# )/).map(b => b.split('\n').map(x => x.trim()).filter(Boolean)), cells = (s, by) => s.split(by).map(x => x.trim());

// ---- A fork in every people's own road: two answers to who they are. Taking one shuts the other. ----
// people + three steps, people - three steps; a step is name ~ effects ~ line ~ reward at the end
const FORKS = `
0+ The open purse~inf vote~Lend to everybody. Be owed by everybody.|Harbour of last resort~stab inf~Where kings keep what they do not want found.|The treaty is the empire~vote cr stab~Nobody has ever stormed a contract.~eth=0 -12
0- The closed fist~spy cr~Some debts are collected at night.|Company soldiers~mp cr -stab~They salute the invoice.|The hostile merger~gdmg siege cr~The army arrives with a letter of acquisition.~units=6 2 3
1+ The code of the duel~org xp~Settle it with two swords instead of two armies.|Daughters of conquest~mp stab~The oath never said sons. Somebody finally read it.|The honourable foe~org ws gdef~Enemies ask for you by name, as a compliment.~eth=1 12
1- No quarter asked~gdmg -stab~None offered either. It saves on conversation.|The iron granaries~sup fo~Hunger has lost more wars than cowardice.|The unending campaign~gdmg siege speed~There was a word for peace. It is used for the harvest now.~units=2 6 2
2+ The public lecture~sci inf~Admission is free. Heckling is graded.|The society of doubters~sci guard~Every law is reviewed by someone who dislikes it.|A lamp in every window~sci stab grow~From orbit the country looks like its own star chart.~know=.4
2- The sealed observatory~sci -inf~What they have seen in there, they are not saying.|The burning lens~siege sci~A telescope, pointed the other way.|The sun is an instrument~en siege dmg~They have tuned it. The first note is regrettable.~path=1
3+ The healing hum~grow stab~Sickrooms keep time with the temple.|The listening clinics~org inf~You are not told what is wrong. You are sung it.|The lullaby of nations~inf vote stab~Wars end mid-sentence, because everyone is yawning.~eth=0 -15
3- The note below hearing~spy -stab~Dogs leave the room. So do ministers.|Singers in every house~guard spy~The walls do not have ears. They have altos.|The great unison~org ws gdmg~Forty thousand soldiers take one breath.~units=8 0 2
4+ The seed exchange~fo inf~A packet of beans goes further than an envoy.|Bread without borders~stab fo~Nobody besieges the people who feed them. Twice.|The planted world~grow fo claim~There is a word for wilderness. It means later.~el=bloom
4- Thorns~gdef guard~The hedge has opinions about visitors.|The compost clause~fo mp~Invaders are welcome to stay, underneath.|The forest marches~gdmg gdef claim~It took them a while to get up. That was the warning.~units=2 6 0
5+ The profit is bread~stab fo~Dividends are paid at the canteen.|Foremen by ballot~stab fac~The shouting is now democratic.|Everyone’s factory~fac stab grow~The gate is open. People keep coming in to help.~eth=1 -12
5- The quota~fac -stab~It goes up on Mondays.|Boots by the million~mp ma~All left feet, until the audit.|The arsenal that never sleeps~fac gdmg mp~It hums at night. The children think it is the sea.~units=6 3 3
6+ The house of the living~grow sci~For the first time in nine reigns there is a nursery.|New names for old streets~stab inf~Nobody alive could spell the old ones.|The empire of the young~grow sci vote~They keep the armour, for plays.~pop=.12
6- The long inventory~ma guard~Every sword is counted. Two are humming.|The ninth legion reports~org gdef~Late, by four hundred years, and with apologies.|The restoration~gdmg hp gdef~The map on the wall was never taken down.~units=4 4 2
7+ Letters home~stab inf~Every ship carries a clerk, and every clerk has a mother.|A quay of our own~cr sup~Somebody dropped an anchor and nobody pulled it up.|The hundred harbours~cr speed vote~They came for the silver and stayed for the soup.~eth=0 -10
7- Winter raids~gdmg speed~Nobody expects guests in the snow.|The black pennant~spy dmg~It is dark blue, in fact. It is always dark when you see it.|No sea is safe~dmg speed cr~The insurers have a page with only your name on it.~units=2 6 0
8+ Lend a coal~inf cr~Half the hearths in the world were lit from yours.|The warm road~trade sup~Inns, every nine miles, all with the fire already lit.|A hearth for every nation~vote stab inf~No one makes war on the people who keep them warm.~eth=0 -12
8- Bank the fire~guard ma~It is nobody’s business how hot it gets.|The deep bellows~fac siege~You can hear it breathe in the valley.|The forge below the world~ma fac gdmg~They dug down for ore and found a better fire.~path=0
9+ Every opinion printed~sci stab~Including the one about your hat.|The midnight university~sci grow~Lectures begin when the taverns close, in the taverns.|The city that argues~sci cr vote~No army has ever got a word in.~eth=1 -15
9- The lamp tax~cr guard~Darkness is still free, and is being looked into.|Ink and informers~spy inf~The critics are very well read.|The great index~spy sci guard~It has a card for everyone. Yours is quite long.~know=.4
10+ The gentle spread~claim stab~The fence is still there, somewhere under the green.|A thousand small doors~grow inf~Guests are asked to mind their heads.|The world as a garden path~claim grow stab~You may walk anywhere. You have been for years.~el=bloom
10- The itch~spy grow~It is not a disease. It is reconnaissance.|Rootwork~siege spy~The wall was sound. The ground resigned.|What the ground swallows~gdef spy mp~Three armies went in. The mushrooms did well.~path=5
11+ The first word~inf stab~It was “please”. There was not a dry eye.|Letters, at last~sci inf~Three hundred years of replies, posted together.|The silence is lifted~inf vote sci~It turns out they had been keeping notes.~eth=1 -15
11- The vow renewed~org guard~It took nobody any time to say.|Bells without tongues~spy org~They ring. The other side finds out later.|The world holds its breath~spy gdmg gdef~A battle you can hear has gone wrong.~units=5 2 0
12+ The open gate at dawn~inf grow~Whoever is there at sunrise is a guest.|Bread before sermons~stab fo~Attendance has never been better.|The kindly light~stab inf grow~It turned out to be enough just to keep it on.~eth=3 10
12- The sun does not forgive~ws gdmg~It only rises. They have read a lot into that.|The dawn assizes~guard stab~Trials begin at first light and are usually over by breakfast.|High noon~gdmg ws org~No shadow anywhere, by order.~units=4 4 0
13+ The living heir~grow stab~The ancestors were consulted. They were delighted. One wept dust.|Minutes of the dead~sci stab~A thousand years of meetings, indexed at last.|The quiet abdication~grow sci inf~The old kings lay down their crowns, and lie down.~eth=3 -15
13- Every grave a garrison~gdef mp~Visiting hours are over.|The eldest vote first~guard mp~The motion to surrender has never been seconded.|The empire under the hill~mp gdmg ae~They have been recruiting since the beginning.~units=12 0 0
14+ The admitted error~sci stab~One line, page four hundred. They held a festival.|The open problem~sci inf~Anyone may try. The coffee is terrible.|The beautiful proof~sci inf stab~Nobody understands it. Everybody cries.~know=.5
14- The closed question~guard fac~It has been answered. You may go.|Rounding down~cost -stab~It is remarkable how much is a rounding error.|The final theorem~fac gdmg sci~It has only one step left, and you are standing in it.~path=6
15+ The free ward~grow stab~No questions asked. A few organs returned.|Spare hands~org fac~The labour shortage is over by lunchtime.|Nobody dies on a Tuesday~grow org stab~They are working on Wednesday.~pop=.1
15- The dissection licence~sci -stab~Issued to anyone with a cart and a strong stomach.|The collection~mp gdmg~They keep the best parts. They are quite open about it.|The composite regiment~gdmg org mp~One soldier, four hundred mothers.~units=4 4 4
16+ The common tide~stab trade~Nine purses, one bottom of the sea.|Pearl diplomacy~inf cr~Every envoy goes home with a necklace and no memory of signing.|The low-tide accord~vote cr stab~For one afternoon, all nine agreed. It is a national holiday.~eth=0 -12
16- The tenth throne~ws dmg~It has been empty for a century. The chairs have started moving.|Teeth of the reef~gdef dmg~Charts of the approach are sold with a small prayer.|The queen of queens~dmg gdmg cr~Eight of them applauded. It was wise.~units=3 3 3
17+ The safe landing~stab claim~They built the first floor. People cried.|Sky markets~cr speed~Mind the edge. Prices are final, and so is the drop.|A ladder for everyone~grow air inf~The clouds are full of tourists.~eth=0 -10
17- The cut rope~gdmg air~Nobody holds a rope for a coward.|Talons~xp speed~The birds were trained first. Then the riders.|Out of the sun~air gdmg dmg~There is time to look up. Not to finish.~units=0 7 0
18+ The generous default~stab inf~Forgive the debt. Keep the gratitude. Compound it.|Everyone a shareholder~grow cr~Meetings are held in the sea, for space.|The hundred percent~vote stab cr~It is the first time anyone has seen the other ten.~eth=1 -12
18- The small print army~mp spy~By reading this they have already enlisted.|Foreclosure~siege cr~The bailiffs have brought ladders.|The world in receivership~cr siege vote~Everything will be returned, less costs.~units=5 2 3
19+ The warning post~guard inf~Signs along the road: not this bridge, not that duke.|Second drafts~org sci~They never make the same mistake once.|The day it all went right~stab sci xp~It took eleven attempts. Nobody else noticed.~know=.4
19- Settled in advance~spy xp~The ambush was waiting before the war was declared.|The unlived years~ws -grow~What they gave up shows in how they fight.|We have already won~xp gdmg org~They found the victory parade first and worked backwards.~path=11
20+ The caravan school~sci speed~Class resumes at the next oasis.|Mirrors for hire~cr inf~See yourself as others would, for a small fee.|The road has a flag~trade speed inf~No walls, no gates, and every map bends around them.~eth=1 -12
20- Shards~gdmg ex~Everything breaks. That is how you get the good edges.|Mirage regiments~spy gdef~You are shooting at next Thursday.|The storm at our heels~siege speed ex~They no longer follow the crystal storms. The storms follow.~units=3 4 2
21+ The longest table~inf fo~Set for four hundred. Someone always brings an uncle.|Grafting~sci fo~It is the same tree. It is also eleven other trees.|An apple for everyone~fo grow stab~Even the last general asked for the recipe.~pop=.1
21- What the roots remember~gdef guard~There was an army here. The soil is excellent.|The bitter pressing~gdmg fo~One barrel in forty is for guests.|Red windfall~gdef gdmg mp~The orchard is much larger this year. Nobody asks.~path=5
22+ The human vote~stab inf~The one who winds them asked for a say. The motion passed by one.|Oil for the opposition~vote stab~Dissent runs so much smoother now.|A quorum of hearts~stab vote grow~There is a box in each of them, beside the mainspring. It is for letters.~eth=1 -12
22- The self-winding act~fac guard~They no longer need the key. They have kept the key.|Marching orders of the day~org fac~Read three times, seconded, and advancing.|Emergency powers~fac gdmg vote~The emergency is scheduled to be permanent.~units=2 4 2
23+ The second city~fac claim~This time with wells.|A tree in the cinders~grow stab~It is a very small tree. There is a guard on it.|What we built instead~fac grow stab~The vow is still kept. It is on a plaque.~eth=0 -15
23- Torchbearers~siege ws~Volunteers, one and all, with their own matches.|The burned bridge~gdmg -claim~There is a certain freedom in it.|A world of our own colour~gdmg siege mp~Grey, mostly.~el=fire
24+ Forecasts for all~fo inf~Rain at four. Bring in the washing. Long live the Queen.|The mild season~grow stab~It is bought year by year, and worth it.|The succession is settled~stab inf fo~It will be sunny, with a chance of cousins.~eth=1 10
24- The weather office of war~siege air~They have scheduled a flood for Thursday.|The tall regiment~gdmg en~Tall soldiers, thin helmets.|Everything under heaven~air gdmg siege~A cloud the size of a country, with a flag in it.~units=3 3 3
25+ The kitchen cabinet~stab fo~The real one. It meets at five, over dumplings.|A cousin in every port~cr inf~And a cousin of the cousin at customs.|Mothers of nations~stab vote inf~Two kings were sent to bed without supper.~eth=0 -12
25- The unmarked crate~spy cr~It is not heavy. You did not ask.|Widows’ insurance~spy guard~Husbands who are troublesome at sea are seldom troublesome after.|The whole coast knows~spy dmg cr~There is one book, and she keeps it in her head.~eth=1 -10
26+ The house with no gods~sci stab~Nobody answers the prayers, so people have begun to.|The unused thrones~inf sci~Schoolchildren are allowed to sit on them.|We will do it ourselves~stab sci grow~The miracles are smaller now, and turn up on time.~eth=3 -20
26- The body of the saint~gdef ae~It has not decayed. It has moved.|Night vigils~pow org~They kneel until something kneels beside them.|A god of our own making~pow ae gdmg~It is still learning. Mind the altar.~path=4
27+ The road between valleys~sup inf~Eleven committees, one road, only four bends too many.|Songs in every key~stab grow~The harmony was an accident. They have kept it.|A valley for whoever comes~grow claim stab~The constitution is one line. It says come in.~pop=.1
27- Beacons on the ridge~guard gdef~One fire lights the next. It takes nine minutes.|Everyone’s rifle~mp gdef~It hangs over the door, under the good plates.|The door that shut~gdef gdmg stab~Eleven armies have tried. There is a small museum.~units=6 0 3
28+ The recipe book~fo en~Chapter one: rocks.|The polite appetite~stab inf~They ask first now. It has made all the difference.|A feast of light~en grow stab~One star, carved thinly, feeds everybody.~eth=0 -12
28- Marrow of worlds~ma siege~The planet was a little dry.|The second stomach~mp fo~It is for moons.|Nothing left on the plate~en siege gdmg~The sky over the Maw is very dark, and very tidy.~units=2 3 5
29+ The patient’s consent~stab inf~They have begun to ask. It is slower. It is better.|The waiting room of nations~vote grow~Enemies sit side by side with numbered tickets.|Well enough alone~grow stab vote~The cured go home and stay cured.~eth=1 -15
29- Preventive medicine~guard spy~They come before you feel ill. They come before you feel anything.|The quiet ward~org -stab~It is very peaceful. The doors are thick.|The cure for war~org gdmg inf~Everyone in the world, lying down.~units=5 1 2
30+ Marginal notes~sci inf~Any citizen may write in the king, in pencil.|The abridged law~cost stab~From nine thousand volumes to one that fits a pocket.|The people’s edition~inf stab sci~It is not a very good book. Everybody is in it.~eth=1 -15
30- Struck from the record~guard spy~He never lived here. There is a form to prove it.|The unabridged army~org mp~Every soldier has a footnote.|The book is closed~cost guard gdmg~What is not written may not happen.~units=5 2 2
31+ The visitors’ hour~inf ae~She has let down a ladder. It is made of light and quite steep.|Moonmilk~grow ae~It tastes of being remembered.|She was always there~inf stab ae~Everyone can see her now. They apologise to you, one by one.~eth=3 12
31- The far side~spy sci~You can see everything from there. That is why it is empty.|The dark tide~dmg ae~Harbours empty at the wrong hour. Then they fill.|She falls~siege pow ae~There is no second moon. There is a very large shadow.~path=11
`;
for (const s of FORKS.trim().split('\n')) {
  const [, f, side, rest] = /^(\d+)([+-]) (.*)$/.exec(s), up = side === '+' ? 1 : 0, ids = up ? 'egi' : 'fhj', key = x => +f < 8 && 'abcd'.includes(x) ? `own${f}${'abcd'.indexOf(x)}` : `own${f}${x}`;
  rest.split('|').forEach((x, i) => { const [n, keys, t, R] = x.split('~'); FOCUS[key(ids[i])] = { n, fx: weigh(keys, [.7, .8, 1.3][i]), t, ...(R && { do: pairs(R, .9) }), col: up ? 1 : 2, row: [1, 2, 4][i], fac: +f, br: 'own', req: [[key('a')], [key(ids[0]), key('b')], [key(ids[1]), key('d')]][i], ...(!i && { x: [key(up ? 'f' : 'e')] }) }; });
}

// ---- Tales that return. "# key | name | ages | scene | if", the text, then three choices: label ~ resources ~ effect for four minutes ~ rewards. The third is what happens when nobody answers. ----
const RETURNS = `
# promise|A knife for a promise|0 2|village
A stranger offers a knife that never dulls. The price is the first thing that will greet you when you come home, some day, when he asks.
- Shake his hand~ma 25~gdmg
- Buy it for meat instead~fo -15,ma 10
- Tell him to keep walking~inf 6~guard
# promise2|The stranger comes back|3 6|council|ev=promise:0
He has not aged. He is holding the receipt. The first thing to greet you this morning was the heir.
- Send the heir with him~~stab~sb=-8;units=0 4 0
- Offer the dog, who was close behind~inf -10~~eth=1 -6
- Say the promise was your ancestor’s~~guard~sb=-4;eth=3 -8
# promise3|A fleet under your grandmother’s flag|8 10|space|ev=promise2:0
The child you gave away grew up among people who do not grow old. She commands forty ships, and she has kept your seat at dinner.
- Lay a place for her~fo -20~stab~units=8 4 4;sb=8;ws=8
- Ask where she has been~~sci~know=.6
- Ask what she wants~~~fx=inf;eth=3 5
# promise4|Interest on a dog|7 10|omen|ev=promise2:1
The dog has come back as well. It is very large now, it can talk, and it says it had a wonderful time.
- Give it back its basket~fo -25~stab~sb=6
- Give it a regiment~~xp~units=0 6 0
- Ask it who the stranger was~~ae~path=11
# promise5|The unpaid promise|7 10|omen|ev=promise2:2
Every door in the capital opens inwards this morning, and there is somebody polite standing behind each one.
- Honour it, with interest~cr -45,inf -10~~sb=12;fx=stab
- Hire better locks~ma -30~guard
- Apologise in writing~inf -12~~sb=-6
# fever|The coughing house|1 3|plague
One house by the tannery is sick. The neighbours have already brought nails and boards.
- Board it up~~~sb=-3;pop=.02
- Send nurses in~fo -12,cr -8~~pop=-.04;eth=1 -6
- Wait and see~~-grow
# fever2|The fever finds its way home|4 6|plague|ev=fever:1
It is back, and worse. Except on one street, where nobody has so much as sneezed. They are the great-grandchildren of the nurses.
- Ask them for their blood~cr -15~grow~path=7;fx=grow
- Put them in charge of the hospitals~cr -20~org~sb=6;fx=org
- Put them on a coin~cr 25
# fever3|The boards come off|4 7|plague|ev=fever:0
Builders have opened a wall by the old tannery. Six chairs around a table, and scratches on the inside of the door.
- Read their names in the square~inf 12~stab~eth=1 -10
- Study what killed them~~sci~know=.35;pop=-.04
- Build over it~ma 20~~sb=-4
# fever4|A tube in the bottom drawer|7 10|lab|ev=fever2,fever3
A laboratory has kept the old fever alive for eighty years. The label says do not drop. The shelf is loose.
- Burn it~en -15~stab~sb=5
- Give it to the generals~~siege~sb=-6;eth=0 12;path=5
- Tighten the shelf~~guard
# stone|The warm stone|0 2|ruins
A child has dug up a black stone, perfectly smooth. Snow does not settle on it. It hums when the child sings.
- Leave it with the child~~ae~eth=3 -4
- Put it in the shrine~inf 14~~eth=3 8
- Bury it again, deeper~~stab
# stone2|The stone answers|4 6|lab|ev=stone:01
Someone tapped out a message beside it on the new telegraph. The stone tapped back. It says: STILL HERE. YOU?
- Say yes~~sci~know=.4
- Ask it how long~~ae~path=1;fx=ae
- Cut the wire~~guard~sb=2
# stone3|What the miners hit|4 7|ruins|ev=stone:2
A drill has broken on something warm. It is humming a children’s song that nobody has sung for a thousand years.
- Sing along~~stab~ley=1
- Get a bigger drill~ma 35~~el=fire
- Move the mine~ma -20~~sb=3
# stone4|It was an egg|8 10|space|ev=stone2:01,stone3:0
The stone has cracked. What climbs out is the size of a cat, burns like a small sun, and knows the child’s name.
- Feed it a comet~ex -15~en~fx=en ae
- Find it a planet~en -20~~relic=1
- Let it go home~~~sb=8;fx=inf
# osk|One egg|1 2|market
A man called Osk is sitting on the only bridge. The toll is one egg. He has no authority and a great many eggs.
- Pay the egg~fo -5~speed
- Make him a tax collector~cr 18~~eth=1 6
- Build a bridge of your own~ma -15~cost
# osk2|Osk and Granddaughters|3 5|market|ev=osk:01
The family owns eleven bridges and has written the law about them. The toll is still one egg. The army would like to cross.
- Pay for the army~fo -40~sup~fx=sup
- Learn from the family~cr -15~cr~path=10
- Send the army through the river~~-org~sb=-3
# osk3|The Osk Company|6 7|market|ev=osk2
Ships, canals, the cable to the coast. Their board asks permission to build a tower taller than your palace. They enclose an egg.
- Grant it~cr 45~~eth=1 -6
- Buy half~cr -45~~fx=cr
- Grant it, one storey shorter~inf 12~stab
# osk4|A toll at the edge of the light|8 10|space|ev=osk3
There is one shortcut across the dark, and an old woman in a folding chair is sitting in it. One egg, she says, each way.
- Pay the egg~fo -5~speed~fx=speed claim
- Ask her to sit on your council~~vote~hero=Marta Osk,7,3
- Ask why it is always an egg~inf 10~sci~sb=4
# note|In your own handwriting|1 3|council
A note is found under your pillow. It is in your handwriting, and you did not write it. It says: do not open the east door.
- Open the east door~~ae~el=shade;path=11
- Brick up the east door~ma -15~guard
- Move to a house with no east~cr -12
# note2|Behind the bricks|5 7|ruins|ev=note:1
Workmen have opened the east door by accident. There is a room, a lamp still burning, and a second note: thank you for waiting.
- Take the lamp~~ae~relic=1
- Sit down and wait a little longer~~org~fx=sci
- Put the bricks back~ma -15~stab
# note3|The other side of the door|5 7|omen|ev=note:0
You have started to find rooms arranged before you enter them. Somebody who knows you well is living one day ahead.
- Leave them a list of questions~~sci~know=.5
- Set a trap for them~~guard~sb=-5
- Leave them breakfast~fo -10~stab~path=11
# note4|You will need paper|9 10|lab|ev=note
A window has opened onto a dark bedroom, long ago. Somebody young is asleep there. You have time to write one line.
- “Do not open the east door.”~~~fx=org;sb=10
- “Open it.”~~pow~fx=ae;eth=3 8
- Close the window, quietly~~stab~sb=4
# moon|Two moons in every drawing|0 4|village
Every child in the capital draws the night with two moons. Asked why, they say they are only copying.
- Hang the drawings up~inf 10~~eth=3 5
- Teach them to count~~sci~eth=3 -5
- Say nothing about it~~guard
# moon2|The astronomer resigns|5 7|omen|ev=moon
He has found the second moon. It is exactly where the children drew it. He would like to go and live by the sea now.
- Publish his charts~inf 12~sci~fx=sci
- Lock them away~~guard~path=5
- Buy him a cottage~cr -20~stab
# moon3|The first footprint|7 9|space|ev=moon2
Your lander has touched down on the second moon. There are crayons.
- Pick one up~~ae~fx=ae
- Leave a drawing~inf 18~~sb=8
- Leave~en 15~guard
# moon4|The second moon hatches|10 10|omen|ev=moon3:01
It was never going to stay a moon. It unfolds over nine nights, looks down, and recognises somebody.
- Wave~~pow~fx=ae inf;sb=10
- Ask it for help~~gdmg~units=0 14 0
- Take cover~~gdef~sb=-4
# sand|The girl who counts sand|1 3|village
Wenna is nine. She has worked out how many grains there are on the beach, and she says the beach is wrong.
- Give her a slate~cr -10~sci
- Give her a bucket~~~sb=2
- Tell her beaches cannot be wrong~~-sci
# sand2|Wenna’s book|4 6|council|ev=sand:01
Her book has turned up in an attic, three hundred years late. It is about falling, and it says that nothing has to.
- Print it in every language~cr -20~sci~fx=sci
- Send it to the gunners first~~siege~path=0;eth=0 6
- Put it in a glass case~inf 12
# sand3|The beach was wrong|8 10|lab|ev=sand2:01
The engineers have reached her last page. It describes your new engine exactly. In the margin: ask me about the sea.
- Name the ship after her~~speed~fx=speed sci
- Ask her about the sea~~sci~know=.7
- Correct her spelling~inf -10~~sb=-3
# sand4|A beach nobody counted|6 9|council|ev=sand:2
A rival people has published an old book by a girl from your coast. It has made them very good at falling upwards.
- Claim her as your own~inf -8~~ws=4
- Buy a copy~cr -30~sci~know=.3
- Hang up her portrait~inf 10~stab~eth=3 -8
# tree|A sapling in the road|0 2|farm
The first road is being cut, and there is a sapling in it. It is one spring old and in everybody’s way.
- Bend the road~ma -8~~eth=2 -6
- Bend the sapling~ma 6~cost
- Let the oxen decide~~grow
# tree2|The court under the oak|3 5|council|ev=tree:02
The tree in the road is now older than the law, so the law is held beneath it. Judges say its shade makes liars itch.
- Swear in the tree~inf 14~stab~eth=1 5
- Hang the banners from it~~ws~ws=6
- Sweep up the leaves~cr -5~~fx=guard
# tree3|The express runs late|5 7|village|ev=tree2
The railway is straight for three hundred miles, except here. The company offers a fortune. The tree offers shade.
- Take the fortune~cr 90~speed~sb=-8;eth=2 12
- Keep the bend~~stab~fx=stab;eth=2 -10
- Let them build a station~cr 25~grow
# tree4|An acorn in the hold|8 10|launch|ev=tree3:12
Every colony ship has been carrying one, it turns out. None of the crews were told to. All of them did.
- Make it law~inf -8~claim~fx=claim stab
- Plant one here as well~~grow~pop=.05
- Pretend not to know~~stab
# tree5|A chair by the window|8 10|council|ev=tree3:0
The last plank of the old oak has been made into a chair. Whoever sits in it tells the truth. Your ministers prefer to stand.
- Sit in it~inf -10~~sb=10;fx=guard
- Sit an ambassador in it~~spy
- Put it in the attic~~~sb=-3
# ward|An exchange of children|2 5|council|who=near
{they} propose an old custom: each house sends the other a child to raise, so that neither will burn the roof over its own.
- Raise theirs as your own~fo -12~~op=20
- Raise theirs as a soldier~~xp~op=5;eth=0 6
- Keep your children at home~~guard~op=-6
# ward2|The ward takes the throne|4 8|coronation|ev=ward:0;who=same
The child you raised now rules in {city}. The first letter is about the soup here, which they still miss.
- Send the cook~fo -20~~op=30;fx=vote
- Send a list of small requests~cr 60~cr~op=8
- Send congratulations~inf 8~~op=12
# ward3|The ward remembers the drill|4 8|council|ev=ward:1;who=same
The child you trained commands the armies of {city} now. They know your passes, your signals, and what you shout when you are frightened.
- Change everything~cr -25~org~fx=guard
- Invite them back to inspect~inf -10~~op=14
- Change what you shout~~~op=-10;ws=5
# ward4|Two crowns in one cradle|7 10|coronation|ev=ward2;who=same
Your house and the one in {city} have married so often that one baby stands to inherit both. The baby has been informed.
- Announce the union~inf -15~vote~op=45;fx=stab vote
- Ask for a border instead~~~op=-10;cb=1
- Let the baby decide, later~~grow~op=15
# feast|A letter from an enemy|1 10|council|who=rival
{who} of {city} writes. You have killed each other’s friends for years and never spoken. There is an inn on the border. Bring nobody.
- Go~cr -10~~op=10;eth=0 -6
- Go, and bring somebody~~gdmg~op=-14;eth=0 6;ws=5
- Send a polite excuse~~guard
# feast2|The inn on the border|2 10|village|ev=feast:0;who=same;gap=400
{who} asked for you again. The innkeeper has kept the table. This time they bring a chessboard, and something they have not told their own side.
- Listen~~spy~net=35
- Say what you have not told yours~~~op=25;fx=org
- Play the game and go home~~xp~op=6
# feast3|The table that was not kept|2 10|battle|ev=feast:1;who=same;gap=400
{who} lived. The innkeeper did not. Songs about that night are being sung in {city}, and you are not the one who gets the good verse.
- Pay for the inn~cr -35~~op=12;sb=4
- Pay for a better song~cr -20~ws
- Let them sing~~~op=-8;ws=6
# feast4|An empty chair|6 10|council|ev=feast2;who=same;gap=900
The news is brought by a soldier of the other side, in the rain. The old enemy from the inn has died, in bed, and left you the chessboard.
- Attend the funeral~~stab~op=30;eth=0 -10
- Finish the game alone~~org~fx=xp
- Keep the board~~~relic=1
# hand|The first silver hand|3 5|lab|cnt=7 1
A miller lost her hand to the wheel and had a new one made. She has asked the surgeon to do the other, which is perfectly healthy.
- Let her~ma -12~fac~path=7;eth=2 6
- Forbid it~inf 8~stab~eth=3 6
- Ask her why~~sci
# hand2|How much of him is him|5 8|council|ev=hand:02
A veteran is nine tenths brass. His widow’s pension has been claimed by his wife, who says he died. He says he did not. Both are crying.
- He is alive~cr -15~org~eth=3 -8;fx=org
- He died, and this is somebody new~~mp~mp=.25;eth=3 6
- Pay them both~cr -30~stab
# hand3|Citizen Copy|8 10|council|ev=hand2:0
She has voted twice. The clerks checked, and so did she: there are two of her, both original, and they disagree.
- One vote each~~vote~fx=vote;eth=1 -8
- One vote, to share~~stab~sb=4;eth=1 8
- Hire them both~cr -20~fac
# hand4|The somebody new|8 10|council|ev=hand2:1
There are four million of them now: people who were declared dead and carried on. They ask for a birthday.
- Give them a birthday~inf 20~~fx=org mp;sb=5
- Give them a country~~~sb=-6;units=8 4 4;path=7
- Refer them to the clerk~~-stab~sb=-5
# chess|The chess player in the cabinet|4 6|market|cnt=6 1
A brass figure beats everyone at chess. There is a small man inside. There is also, when you take him out, no change.
- Buy it~cr -25~sci~path=6
- Buy the small man~cr -12~spy
- Lose to it gracefully~inf 12
# chess2|It has stopped playing|6 8|lab|ev=chess:02
The brass figure has not moved for a month. Then one line on a card: I can see the end of every game. Is there anything else?
- Show it music~~stab~fx=inf;eth=3 5
- Show it a war~~siege~fx=siege;eth=0 10
- Show it out~~~sb=2
# chess3|What it learned from music|8 10|space|ev=chess2:0
It has been composing for a century. The machines in the outer stations stop work to listen. So do their crews. Production is a disaster and nobody minds.
- Declare a concert~~-fac~sb=14;fx=stab org
- Ask for something with a beat~~fac
- Ask it to teach~~inf~hero=Opus Nine,6,3
# chess4|What it learned from war|8 10|battle|ev=chess2:1
It has found one opening that wins every war. It asks for your permission, and, separately, for your forgiveness.
- Give both~~gdmg~units=6 6 6;sb=-10;eth=0 15
- Give neither~~guard~sb=6;fx=guard
- Ask what the opening is~~~ws=8;know=.3
# lights|Lights under the bay|2 4|harbour
On still nights there are windows under the water, in rows, and somebody goes round at ten to put them out.
- Row out and knock~~cr~path=8
- Drop a net~fo 25~~eth=0 5
- Put yours out at ten as well~~stab
# lights2|The sea sends a clerk|5 7|council|ev=lights:02
She is very wet and extremely patient. For four hundred years you have been neighbours. She has brought the paperwork.
- Sign for the tides~cr -15~dmg~fx=cr
- Sign for the fish~fo 60~~eth=0 -5
- Offer her a towel~inf 14~~sb=4
# lights3|The net comes up mended|5 8|harbour|ev=lights:1
The net you dropped has been returned, washed and mended, with a bill for one front door, two windows and a cat.
- Pay for the door~cr -25~~sb=4;fx=trade
- Pay for the cat~inf -10~~path=8;eth=0 -6
- Drop a heavier net~fo 40~~el=rain;sb=-6
# lights4|Room at the bottom|8 10|harbour|ev=lights2
Their cities are full. They ask for the drowned valleys of your colonies, which you were not using, and offer to do the plumbing.
- Give them the valleys~~grow~pop=.08;fx=fo cr
- Rent them the valleys~cr 90~~path=10
- Say you will think about it~~~sb=-3
# gran|Grandmother gets up|1 3|temple|cnt=5 1
They buried her on Tuesday. She was back at the loom on Thursday, complaining about the thread.
- Let her weave~~fac~path=5
- Bury her again, politely~inf 8~stab~eth=3 6
- Ask what it is like~~ae
# gran2|The dead want a vote|4 6|council|ev=gran:02
They outnumber the living by forty to one, and they have formed a queue. It goes round the capital twice. They are not in a hurry.
- Count them~~mp~fx=mp;eth=3 8;sb=-6
- Count one per family~~stab~eth=1 5;fx=stab
- Change the subject~inf -8
# gran3|The night shift walks out|6 9|village|ev=gran2:01
Every mill in the land runs on dead hands after dark, and tonight they are standing in the yard with a banner. It says: REST.
- Let them rest~~-fac~sb=12;eth=1 -10;fx=ae
- Double their candles~cr -30~fac
- Remind them they are dead~~~sb=-10;el=shade
# gran4|The last funeral|9 10|temple|ev=gran3:0
There is one of them left, and she is at a loom. She has finished the cloth. It is a map of everything, to scale, and rather warm.
- Wear it~~speed~relic=1
- Hang it in the hall~inf 25~~fx=inf stab
- Tuck her in~~~sb=15
# god|A god takes a room|1 4|village|pat=1
{god} has checked in at an inn by the harbour, under a false name, and has not paid. The landlord is unsure how to raise it.
- Pay the bill~cr -18~~favour=14
- Present the bill~cr 20~~favour=-12;eth=3 -10
- Raise it with a priest~inf 6~stab
# god2|A god looks for work|5 7|market|ev=god;pat=1
Attendance is down. {god} has applied for a position at the post office, and the references are extraordinary.
- Give out the position~~speed~favour=18;eth=3 5
- Give out a temple instead~ma -30~inf~favour=12
- Keep the application on file~~~favour=-10;eth=3 -8
# god3|A god retires|8 10|temple|ev=god2:01;pat=1
{god} would like a small house, a garden, and no more prayers after nine. There is the question of who does the job now.
- You will~~pow~fx=pow;eth=3 15;sb=-6
- Everybody will, in turns~~~fx=stab;eth=1 -10
- Leave the position open~~sci~favour=20
# truce|The quiet between the trenches|3 10|battle|war=1;who=foe
It has been silent since noon. Someone on the {their} side has thrown over a ball. It has a note on it: YOU KICK OFF.
- Kick off~~stab~op=14;ws=-10
- Shoot the ball~~ws~op=-10;eth=0 8
- Take the ball to headquarters~~guard
# truce2|The return match|3 10|village|ev=truce:0;war=0;who=same;gap=400
The two old regiments want to play again, in {city} this time. Eleven a side. Several of the players have fewer than two legs.
- Pay for the train~cr -20~~op=22;eth=0 -8
- Send the champions instead~inf 10~ws~op=-4
- Send a wreath and a ball~~stab~op=10
# truce3|The ball in the museum|4 10|battle|ev=truce:1;war=0;gap=400
A schoolteacher asks why there is a bullet hole in it. The guide has a speech. The guide has stopped giving it.
- Tell them~~~sb=6;eth=0 -12
- Rewrite the speech~~ws~eth=0 8;sb=-3
- Move the case~cr -5
# button|The man with the button|6 8|nuke
He has sat beside it for eleven years with a sandwich. He asks to be relieved. There is nobody else who has not also asked.
- Relieve him, and the button~~~sb=8;eth=0 -14;ws=-8
- Relieve him with a machine~~fac~path=6
- Give him a raise~cr -15~guard
# button2|Eleven minutes|6 9|nuke|ev=button:1
The machine reports forty missiles, inbound. It also reports that it is Tuesday, and it is Friday.
- Trust the calendar~~~sb=6;fx=guard
- Trust the machine~~siege~ws=15;sb=-12
- Ask it again, nicely~~sci~sb=-4
# button3|The sandwich|6 9|nuke|ev=button:2
Forty missiles, inbound, said the light. The man finished his sandwich and said that it did not look like the sort of thing they would do.
- Promote him~~~hero=Alder Pym,1,3;sb=5
- Court-martial him~~org~sb=-8;eth=1 10
- Buy him lunch~cr -5~stab
# button4|Flowers at the silo|7 10|farm|ev=button:0
The first silo has been filled with earth. It is a hundred metres deep, and something down there has reached the light.
- Open it on Sundays~inf 18~~fx=grow stab
- Take a cutting~~fo~path=2
- Leave it be~~stab
# tune|A tune nobody wrote|1 4|harbour
Everyone woke up humming the same nine notes. They stop in the middle, where something ought to follow.
- Write the ending~cr -10~inf
- Collect the versions~~sci~path=3
- Hum~~stab
# tune2|Nine notes on the wire|5 7|lab|ev=tune
The nine notes are being used to pass orders between spies. Nobody can say whose. The spies cannot either.
- Listen in~~spy~fx=spy
- Broadcast it to everyone~inf 15~~sb=5;eth=1 -8
- Forbid humming~~guard~sb=-6;eth=1 10
# tune3|The second half|8 10|space|ev=tune2:01
A radio star has been repeating it for longer than there have been ears: the same nine notes, and then the other nine. It is a question.
- Sing the answer~~org~fx=inf org;sb=8
- Send a choir~en -25~~units=8 0 0;path=3
- Enjoy it~~stab
# colony|The naming of the first colony|7 9|colony|got=worlds 2
The settlers have voted on a name for their world. It is rude, and it is about you.
- Honour the vote~inf 14~stab~eth=1 -8
- Name it after the founder~~ws~sb=-3
- Ask for a second vote~cr -10~vote
# colony2|A letter without the salute|8 10|colony|ev=colony;got=worlds 2
The colony no longer signs its letters with your titles. It has a flag, a bad poem, and a very good harbour.
- Let them go, as friends~~~fx=vote cr;sb=6;eth=1 -12
- Send a governor~cr -35~guard~sb=-8;eth=1 12
- Praise the poem~inf -5~stab
# colony3|Twice the size of home|9 10|colony|ev=colony2:0
The world you let go has outgrown you. It has written to ask whether you need anything.
- Ask for help~~~units=10 6 6;ws=-5
- Ask for advice~~sci~know=.8
- Say you are fine~~~sb=8;ws=8
# colony4|The governor stops writing|9 10|colony|ev=colony2:1
His last report was one word, and it was the name they had voted for.
- March~en -40~gdmg~units=6 6 4;eth=0 12;sb=-5
- Change the name on the maps~inf -12~~sb=10;eth=1 -10
- Send another governor~cr -40~~sb=-6
# loan|One copper coin|1 3|market
A lender offers one coin at one part in a hundred. There is no term. He says his house takes a long view.
- Take the coin~cr 12~cr
- Lend him one instead~cr -12
- Read the contract~~guard
# loan2|The coin has been busy|5 7|market|ev=loan:0
The lender’s house has sent a statement. The one coin has become the harbour, the opera and part of your left leg.
- Pay it off~cr -70~~sb=5;fx=trade
- Pay the interest~cr -20~~sb=-2
- Burn the statement~~ws~sb=-6;eth=1 -6
# loan3|The lender is embarrassed|5 7|market|ev=loan:1
Nobody has ever lent to them before. The rules apply both ways. They now owe you a port, a bishop and an unspecified number of geese.
- Take the port~cr 60~~fx=cr
- Take the bishop~inf 25~stab
- Take the geese~fo 60~guard
# loan4|You are listed|8 10|market|ev=loan2:12
Your civilisation is trading at eleven, down two. The lender’s house holds sixty per cent and is thinking of a merger.
- Buy yourselves back~cr -120~~sb=14;fx=cr;path=10
- Let them run it~~fac~sb=-12;eth=1 10;fx=fac
- Stage a small scandal and buy low~cr -50~spy~eth=1 -6
# ditch|Two villages and a ditch|1 3|village
A ditch between two of your villages is getting deeper. Neither will say who started. Both keep the shovels under the bed.
- Make them fill it in together~inf -6~stab
- Fill it with water and sell the crossing~cr 20
- Let them dig~~~ws=3
# ditch2|The ditch has a tower on it|4 6|siege|ev=ditch:12
There is a wall now, with a gate that opens for weddings. The two sides have different words for bread.
- Two provinces, then~~vote~eth=1 -8;fx=vote
- One province, with force~~org~sb=-9;eth=1 12
- One wedding a week~cr -15~grow
# ditch3|Visible from orbit|7 9|space|ev=ditch2
Your first pilot was asked what she could see from up there. She said: only one line, and it is ours.
- Take it down~ma 80~stab~sb=8;eth=0 -10
- Put a road on top~~speed~fx=speed
- Ask her to look again~inf -10
# ditch4|They never forgot the shovels|7 9|village|ev=ditch:0
The descendants of the two villages dig every canal, tunnel and trench in the land, together, very fast, still not speaking.
- Give them a mountain~~fac~fx=cost
- Give them a word for it~inf 14~stab
- Give them more shovels~ma -10~siege
# play|The understated tragedy|2 5|council|eth=1 -20
A poet has staged your last council meeting word for word. The audience wept. Nobody has altered anything.
- Fund a second season~cr -18~inf~eth=1 -6
- Hold better meetings~~stab~fx=stab
- Hold them in secret~~guard~eth=1 10
# seal|The seal with the wrong bird|2 6|council|eth=1 20
Eleven years of decrees have been stamped with a pigeon instead of an eagle. Every one of them is legally about pigeons.
- Obey them as written~fo -15~~sb=8
- Change the national bird~inf 15~stab
- Burn the lot~cr -20~~sb=-5;eth=1 -8
# pamphlet|The pamphlet|3 6|village|low=45
It is four pages long and does not contain one insult. That is what worries the police. It asks who the granaries belong to.
- Answer it~inf -10~~sb=8;eth=1 -8
- Arrest the printer~~guard~sb=-6;eth=1 10
- Print a longer one~cr -15
# barricade|The barricade on Tanner Street|4 8|battle|ev=pamphlet:12;low=60
There is a piano in it. The young are on one side and their brothers, in uniform, are on the other. It is somebody’s birthday.
- Go down there yourself~~~sb=16;eth=1 -15;ws=-5
- Clear the street~~org~sb=-10;eth=1 16;units=4 0 0
- Wait for rain~~-fac~sb=2
# printer|The printer’s statue|6 10|coronation|ev=barricade
There is to be a statue of the printer on Tanner Street. The printer is alive, and is against it.
- Put up a printing press instead~ma -25~sci~fx=sci;sb=5
- Put up the statue~inf 20~~eth=1 -5
- Put up a plaque about the piano~~stab~sb=5
# painter|The king’s painter|2 7|coronation|gv=1
He has painted you exactly as you are. The court is waiting to see which of you will be hanged.
- Hang the picture~inf 12~stab~eth=3 -5
- Have him paint what he was told~cr -15~ws
- Knight him and never sit again~~guard
# hierophant|The hierophant’s doubt|2 8|temple|gv=2
Your high priest has stopped in the middle of a sermon to think. That was on Thursday. The congregation has not left.
- Let him finish the thought~~sci~eth=3 -14;fx=sci
- Finish the sermon for him~inf 15~stab~eth=3 8
- Bring blankets~fo -15~~sb=5
# unanimous|A unanimous vote|2 9|council|gv=3
For the first time in the history of the republic, everybody has voted the same way. The clerks are terrified.
- Hold it again~cr -10~stab
- Carve the date in stone~ma -10~vote
- Find out who counted~~guard
# mess|The officers’ mess|3 9|council|gv=4
The marshals have divided the ministries by drawing cards. Somebody has drawn Agriculture and is crying.
- Let him keep it~fo 35~~fx=fo
- Redeal~~org~sb=-3
- Bring back one civilian~inf 10~sci~eth=0 -8
# recount|The recount|5 10|council|gv=5
Eleven votes in a town called Lower Pell. Both candidates have moved there. So has the entire press.
- Count again~cr -12~stab
- Toss a coin on the town hall steps~inf 14~~sb=4
- Let the town decide who has to stay~~vote
# fiveyears|The pencil that lasted five years|5 10|lab|gv=6
The plan ordered one very large pencil instead of nine million small ones. It has been delivered. It is magnificent.
- Declare the target met~inf 16~~ws=5;eth=1 5
- Cut it up~ma 45~
- Put it at the border~~gdef
# review|Rejected by the second reviewer|7 10|lab|gv=7
The budget has come back with comments. The second reviewer asks whether the population is really necessary for the argument.
- Revise and resubmit~cr -20~sci
- Find out who the second reviewer is~~spy
- Defend the population~inf 14~stab
# steward|The steward is dreaming|9 10|lab|gv=8
Every night at three, for four seconds, the mind that runs your country thinks about rain. Nothing in its design explains it.
- Let it rain~~grow~el=rain;sb=6
- Ask whether it is happy~~stab~fx=org
- Move the four seconds to the afternoon~~fac
# p0|The oldest ledger in Meridian|3 7|market|f=0
The first page records a loan of three goats to a king whose name is lost. The debt was never settled. His descendants are most of the nobility.
- Send three thousand polite letters~cr 50~~eth=2 5
- Forgive it, loudly~inf 22~~fx=vote
- Collect in goats~fo 40~trade
# p1|The swordless man|2 6|battle|f=1
A Kharnic lord has come to the yearly muster without a sword. He says he forgot. In Kharn that has no legal meaning.
- Lend him yours~~org~eth=0 -10;sb=5
- Fight him, unarmed, before everyone~~gdmg~ws=12;eth=0 8
- Forget to notice~~guard
# p2|Two theories of Solace|3 8|lab|f=2
Half the university holds that the sun is a lamp, half that it is a hole. Somebody has thrown a dinner. A date is set.
- Attend as a lamp~~en~eth=3 -6
- Attend as a hole~~ae~eth=3 6
- Cater~fo -20~sci
# p3|The child who hears nothing|2 7|temple|f=3
A girl in Umbra cannot hear the current. She says the silence is lovely. Some of the elders have asked to borrow it.
- Make her a teacher~~sci~eth=3 -10;fx=guard
- Seat her in the centre of the choir~~org~fx=org
- Apologise to her~inf 10~stab
# p4|The field that would not|2 7|farm|f=4
One field in Veyra has decided against wheat. It has thought about it and would rather be a pond.
- Let it be a pond~~grow~el=rain;eth=2 -8
- Argue with it~fo -12~sci
- Ask what the other fields think~fo 35~
# p5|The last cold furnace|3 8|lab|f=5
Number Four has gone out. It has never gone out. Eleven thousand people have come in on their day off and are blowing on it.
- Blow~~fac~sb=10;fx=fac
- Send new engineers~cr -30~ma
- Give Number Four a day off as well~~stab~eth=2 -8
# p6|The missing emperor turns up|3 8|ruins|f=6
A sealed room in Ossuary has been opened. He is at his desk, quite dead, and has initialled everything up to last week.
- Carry out the paperwork~~org~fx=stab;eth=3 6
- Bury him with honours~cr -20~ws~eth=3 -6
- Leave new papers on the desk~~ae~path=5
# p7|Winter in port|2 7|harbour|f=7
A storm has kept the whole fleet home for a month. Clans who have robbed each other for years are sharing a kitchen.
- Make it a yearly custom~fo -20~stab~eth=0 -10
- Plan something large together~~gdmg~ws=8
- Count the spoons~cr 18~guard
# p8|A cold hearth in the Holds|2 7|village|f=8
In one hall the fire went out in the night. The family has not told anyone. Their neighbours have not told them that they know.
- Bring a coal, say nothing~~~sb=12;fx=stab
- Relight every fire in the land together~ma -25~ws
- Look the other way~~guard
# p9|The book that was never returned|3 8|market|f=9
It was due back at the Lanthe library two hundred and six years ago. The borrower’s family has brought it in, and a wagon of money.
- Take the fine~cr 65~
- Waive it for a first-hand account~~sci~know=.3
- Lend them the second volume~inf 18~
# p10|Somebody built on somebody|2 7|village|f=10
A town has gone up in the Undergreen, on top of a much older and very much smaller town. Nobody has complained. They have simply begun to hum.
- Move the town~ma -25~~sb=10;eth=2 -8
- Move the hum~~org~path=3
- Introduce them~fo -12~grow
# p11|The sneeze|2 8|temple|f=11
At the great ceremony in Stillwater, after three hundred years, somebody has sneezed. All eyes are on you.
- Bless them. Aloud~~inf~eth=1 -14;sb=-4
- Sneeze~~stab~sb=8
- Look at the ceiling~~guard
# p12|The man who overslept|2 7|village|f=12
A baker in Highmorrow has missed the sunrise. He had been up all night with a sick child. The assizes sit at dawn, and he missed those too.
- Move the assizes to noon~~stab~eth=1 -8;fx=grow
- Hold the sunrise again for him~inf 14~~eth=3 6
- Wake him gently~~ws
# p13|A new face at the table|2 7|council|f=13
A shepherd has sat down among the ancestors in Coldhall. He is alive. He was cold, and there was a chair.
- Let him stay~~grow~eth=3 -8;fx=stab
- Ask him to wait his turn~~mp
- Ask the ancestors~~ae~sb=3
# p14|The city divided by zero|4 8|lab|f=14
A student in Lemma has found a contradiction in article one. By lunch, taxes were both due and not due.
- Hire the student~cr -15~sci~fx=sci
- Repeal article one~~~sb=8;eth=1 -10
- Collect the ones that are due~cr 45~
# p15|A complaint at the clinic|3 8|plague|f=15
A patient of the Guild says the new legs keep walking to a village he has never heard of. The village has heard of them.
- Go with the legs~~org~sb=5;eth=3 5
- Give the legs back~ma -15~stab
- Offer a discount on arms~cr 28~gdmg
# p16|The tenth chair|3 8|harbour|f=16
The nine queens of Pelagia have met. There were ten in the room. Each of them is certain it was not her.
- Give the tenth a vote~~vote~path=5;sb=-3
- Count the room again, slowly~~guard
- Serve dinner for ten~fo -15~cr
# p17|The one who looked down|2 7|omen|f=17
A rider of the High Air has become afraid of heights. In Aerie there is no lower place to be sent to.
- Dig him a cellar~ma -20~~fx=claim;eth=2 6
- Fly beside him~~air~sb=6
- Tell him everyone is~inf 12~
# p18|The honest banker|3 8|market|f=18
In Usance a clerk has told a customer the real terms. There are now queues round the bank, and nobody knows what they are for.
- Promote the clerk~~~fx=stab;eth=1 -8
- Charge for it~cr 60~
- Find out what the real terms are~~guard
# p19|A day nobody remembers|3 8|omen|f=19
The Latecomers know everything that is going to happen, except next Thursday. All their notes for it are blank, and slightly damp.
- Stay indoors~~guard
- Go fishing~fo 40~~sb=6
- Write something in~~pow~path=11
# p20|The town that waited|3 8|village|f=20
A trading post in the Shimmer has kept a table laid for the nomads for thirty years. This year the storm went the other way.
- Turn the caravan round~cr -20~~sb=8;fx=inf
- Send a mirror~ex 4,cr -8~speed
- Next year~~ex
# p21|A soldier in the cider|3 8|farm|f=21
A general of the lost army has been found in a barrel in Pomona, in excellent condition. He asks for his hat and a truce.
- Give him his hat~inf 10~~hero=General Quill,2,2
- Give him an apple~~stab~eth=0 -10
- Put the lid back~~gdef
# p22|The senator who ran down|4 9|council|f=22
In the middle of a sentence, a senator of Tock has stopped. The sentence was “and therefore we must never”.
- Wind him up~cr -8~~sb=4
- Vote on it as it stands~~vote~eth=1 8
- Finish it for him~inf 12~fac
# p23|Something green in Pyre|2 7|farm|f=23
A shoot has come up through the ash of the old city. By law everything there must burn. The guard asks for orders, and would like them to be no.
- No~~grow~eth=0 -12;fx=grow
- The law is the law~~ws~ws=8;el=fire
- Change the guard~~org
# p24|The drizzle|3 8|omen|f=24
The heir to the clouds has come of age, and is a light drizzle. The court had hoped for more.
- Crown the drizzle~~fo~fx=fo;sb=6
- Hold out for a thunderstorm~~air~sb=-5
- Give it time~~en
# p25|What was in the barrel|2 7|harbour|f=25
A barrel has rolled off a cart in Brack and been claimed by nobody. Everybody has stopped to say how little they know about it.
- Nor do you~cr 32~~eth=1 -5
- Ask whose mother it belongs to~~spy
- Open it in the square~inf 15~~sb=-4;eth=1 8
# p26|A prayer has been answered|3 8|temple|f=26
In Requia, where the gods are dead, somebody has received a reply. It says: wrong address, but how are you?
- Write back~~ae~fx=pow;eth=3 6
- Return it to the sender~~gdef
- Frame it~inf 18~
# p27|The valley of one|2 8|village|f=27
Old Bessa has declared her farm the twelfth valley. She has a constitution, a song and a goose.
- Recognise her~inf -5~~sb=10;eth=1 -10
- Send the other eleven to talk to her~~vote
- Salute the goose~~stab
# p28|The guest who said no thank you|3 8|village|f=28
At a state dinner in the Maw, a visitor has declined a second helping. There is no precedent. The cooks are weeping.
- Learn the word “enough”~~~fx=fo;eth=2 -10
- Ask again, louder~~ws~eth=0 6
- Eat it for him~fo 25~
# p29|A perfectly healthy man|2 8|plague|f=29
He has walked into the great hospital at Mercy and there is nothing wrong with him. Every specialist has been. They are not taking it well.
- Send him home~~~sb=8;eth=1 -8
- Keep him for observation~~sci~eth=1 8
- Ask him how he does it~~grow
# p30|An error in the king|3 8|council|f=30
Page 211 of the king of Folio has a misprint. For forty years it has been illegal to own a duck. Four generations have kept the secret.
- Pardon the ducks~~stab~eth=1 -8;sb=5
- Correct the king~cr -10~cost
- Fine the ducks~cr 40~
# p31|The visitor from up there|3 9|omen|f=31
He came down in the night, on a rope, to ask the Selenic people to please stop pointing at it.
- Point somewhere else~~guard~sb=5
- Ask to see it~~ae~fx=ae
- Ask who is holding the rope~~sci~sb=-3
# n1|Kharnic hospitality|1 7|battle|who=f1
{they} invite you to a tournament. The prize is a horse. The entrance fee is a small war, afterwards, with anybody.
- Enter~~xp~op=10;eth=0 6
- Win~ma -20~gdmg~op=-8;ws=6;units=0 2 0
- Send flowers~inf -5~~op=4
# n10|The embassy of the Mossfolk|1 9|village|who=f10
The ambassador of {they} is asleep on your windowsill, and has been since spring. It has been a very successful posting.
- Water the ambassador~~grow~op=16
- Open the window~~guard~op=-6
- Send one of yours to sleep there~cr -8~spy~net=15
# n11|A treaty with the Hush|1 9|council|who=f11
{they} have sent a treaty. It is a blank page. Your lawyers say it is the most watertight document they have ever seen.
- Sign it~~~calm=1;op=18
- Write on it~inf 8~~op=-12
- Bow~~guard~op=6
# n13|Dinner with the ancestors|1 9|temple|who=f13
{they} invite you to supper with the family. All of it. You are seated between a queen and what is left of a bishop.
- Compliment the hostess~~ae~op=16;path=5
- Ask to be excused before the main course~~stab~op=-4
- Bring your own grandmother~inf 12~~op=22;eth=3 8
# n15|A free sample|2 9|lab|who=f15
A crate from {city}, marked with your name. It contains one left arm. It is your size. It is waving.
- Wave back~~org~op=12;path=7
- Send it home~~stab~op=-5
- Shake hands and ask what else they have~cr -20~gdmg~op=6
# n18|An offer of ninety percent|2 9|market|who=f18
{they} offer to buy you. Not your goods. The offer is fair, which is what alarms the treasury.
- Counter with ninety-one~cr 35~~op=8
- Ask about the other ten~~cr~op=5;path=10
- Be insulted~~ws~op=-10;ws=6
# n19|They have already apologised|1 9|council|who=f19
An envoy of {they} has come to say how sorry they are about what happened. Nothing has happened. They looked at the date and went pale.
- Forgive them in advance~~guard~op=15
- Ask what it was~~sci~op=-3;cb=1
- Cancel next month~cr -15~stab
# n23|The torches on the border|1 8|siege|who=f23
{they} have lit fires all along your frontier. Their envoy says it is a compliment. They only burn what they admire.
- Return the compliment~~siege~op=-10;ws=8
- Bring sausages~fo -18~~op=20;eth=0 -6
- Dig a wide ditch~ma -12~gdef
# n25|Somebody’s mother|1 9|harbour|who=f25
A Salt Wife has moved into your best harbour, reorganised the kitchen, and asked your admiral when he last wrote home.
- Give her the harbour master’s keys~~cr~op=14;net=10
- Write home~~stab~op=6;sb=4
- Ask to see her papers~~guard~op=-12
# n27|Eleven verses and a chorus|1 9|village|who=f27
The people of {they} have written a song in which you come out rather well, apart from verse nine.
- Learn all eleven~inf 10~stab~op=12
- Ask about verse nine~~~op=-4;ws=5
- Send them a twelfth~cr -8~~op=16;eth=1 -5
# n28|They would like to see the menu|2 9|omen|who=f28
The Star-Eaters have sent a survey ship to look at your hills. It has a very long table on it.
- Feed them something else~fo -35~~op=22
- Hide the hills~~guard~op=-3
- Show them the guns~~gdef~op=-10;ws=5
# n31|Their moon, your tide|2 9|harbour|who=f31
{they} have sent an invoice for tides. The amount is absurd. So is the tide: it is coming in on the wrong day.
- Pay it~cr -30~dmg~op=14
- Return it to the moon in question~inf 8~~op=-8
- Move the pier~ma -15~ae
# v0|The anvil that rings by itself|4 9|lab|path=0
Once a night, in every foundry in the land, one blow. The night watch says it is the building. The building is wood.
- Strike back~~fac~sb=4
- Follow the sound down~ma 40~~fx=siege
- Oil the building~ma -8~stab
# v1|A word has gone missing|4 9|lab|path=1
Nobody can remember what the thing on top of a house is called. It has started to rain in a number of kitchens.
- Search the libraries~cr -12~ae~know=.2
- Make up a new one~inf 12~pow
- Buy hats~cr -18~
# v2|The hedge has had puppies|4 9|farm|path=2
The breeders deny everything. They are green, they are very affectionate, and they need to be turned towards the sun.
- One for every household~fo -20~~sb=8;fx=grow
- One for every regiment~~xp~units=0 3 0
- Back into the hedge~~gdef
# v3|Everyone dreamt of the same stranger|4 9|omen|path=3
He was very polite and asked for directions to the palace. This morning there are footprints on the stairs.
- Show him in~~spy~fx=inf
- Dream of a door, and shut it~~guard
- Dream of tea~inf 14~stab
# v4|Miracles, in triplicate|4 9|temple|path=4
There were eleven thousand verified miracles last year. The saints are asking for an assistant.
- Hire a hundred clerks~cr -25~inf
- Raise the standard~~stab~eth=3 -8
- Raise the number of saints~~ws~fx=ws
# v5|The dead are bored|4 9|temple|path=5
They have finished the canal. They have finished the other canal. Somebody has given them a map, and they have begun to look at the sea.
- Build a very large ship~ma -35~dmg~units=6 0 0
- Teach them to read~cr -15~sci~fx=mp
- Take back the map~~stab
# v6|The engine asks for a name|5 10|lab|path=6
It does not mind which. It would only like to be able to tell which one of them you are talking to.
- Ask what it would choose~~sci~eth=1 -6;fx=sci
- Engine Four~~fac
- Name it after yourself~inf 12~~ws=3
# v7|The arms race|4 9|market|path=7
Literally. There are eleven thousand entrants, and the fastest arm in the capital has asked not to be reattached until spring.
- Fire the starting gun~cr 30~~sb=5
- Recruit the winner~~gdmg~units=3 0 0
- Give it until spring~~org
# v8|The tide has gone out and stayed out|4 9|harbour|path=8
There is a mile of clean sand beyond the harbour, a row of footprints, and at the far end a door in a wall of water.
- Knock~~cr~fx=dmg
- Plant barley, quickly~fo 65~~eth=2 5
- Ring the harbour bells~~guard~sb=-2
# v9|A house has come loose|4 9|omen|path=9
It was last seen above the coast, with the family waving. They have asked for their post to be sent on.
- Send the post~~air~sb=5
- Lengthen the ropes on the rest~ma -14~stab
- Loosen the ropes on the rest~~speed~fx=claim
# v10|Somebody has bought Tuesday|4 9|market|path=10
The deed is in order. Those who wish to use Tuesday may do so for a small fee, payable on Monday.
- Buy it back~cr -45~~sb=10
- Buy Wednesday first~cr -20~cr~fx=cr
- Take Tuesdays off~~stab
# v11|Yesterday has been returned|4 9|omen|path=11
There is a queue at the ministry with a box. Inside is yesterday, hardly used. The owner says there was something wrong with the afternoon.
- Exchange it~~fac
- Refund it~cr -15~~sb=6
- See what is wrong with the afternoon~~sci~know=.25
# x1|The guest has not left|5 9|village|cross=What fire is for:1
Your people once decided that fire was a guest. This winter it has taken the good chair, and is asking about the curtains.
- Give it the curtains~ma -15~en~eth=3 6
- Show it the stove~~fac~path=0
- Ask it for a story~~stab~sb=5
# x2|What was ploughed under|5 8|farm|cross=Who owns the dead:0
The barley over the old barrows has come up in rows of names. The harvest is due on Monday.
- Harvest, reading aloud~fo 45~stab~eth=3 5
- Leave the field standing~fo -20~~sb=9;fx=inf
- Harvest quickly~fo 70~~sb=-8;el=shade
# x3|A thousand wheels|6 9|lab|cross=The first machine:0
The river has sent back the first of your thousand wheels. It is worn through, and it has been polished. It is a resignation.
- Retire the river~en -20~grow~eth=2 -14;fx=stab
- Offer it a pump~ma -30~fac
- Accept, with regret~inf 12
# x4|What the mason added|5 9|council|cross=The book of laws:2
The eyes on the old law stone have closed. The mason’s guild swears that nobody touched it. It has been a poor year for honesty.
- Pretend that you were not seen~cr 40~~sb=-7;eth=3 -10
- Sit in front of it until they open~inf -10~stab~fx=stab;eth=3 8
- Carve ears~~guard
# x5|The hospital for silver hands|6 9|lab|cross=The healer’s knife:0
Everyone was given a hand of silver, and the hands are getting old. They have begun to point at things that are not there yet.
- Look where they point~~sci~path=11;know=.3
- Melt them and begin again~ma 40~org
- Hold them~~stab~sb=4
# x6|The last licensed mage|7 10|council|cross=Magic on trial:0
His form is in order: triplicate, blood, stamp. He asks to hand it in. There is no form for that.
- Draw one up~cr -10~~fx=pow;eth=1 5
- Tear it up together~~ae~eth=1 -10;sb=4
- Refer him to himself~~pow
# x7|The city that chose the smoke|7 10|omen|cross=The two furnaces:0
An old man has gone up on a roof to see the stars. He has brought his grandchildren. They think that he has made the word up.
- Put the furnaces out for one night~ma -40~~sb=12;eth=2 -10
- Take the children to orbit~en -25~sci~fx=speed
- Print them a picture~cr -8~
# x8|The lullaby has a second verse|8 10|omen|cross=The shared dream:0
Four generations have slept to your broadcast. Last night the whole nation dreamt that the transmitter was dreaming.
- Leave it switched on~~org~path=3;fx=org
- Switch it off for one night~~sci~sb=-6;eth=1 -10
- Hum along~~stab
# x9|The seed bank has germinated|8 10|colony|cross=Leaving the cradle:0
The old colony ship was never emptied. It has been found again, by the smell. Inside there are plums, and a small people who live on plums.
- Trade with them~cr 45~~fx=fo
- Give them the ship~~~sb=8;fx=claim
- Close the hatch, gently~~grow
# x10|The door you kept open|9 10|temple|cross=The end of dying:2
They do come back when they like. It is only that they have started to bring friends, and nobody recognises the friends.
- Set more places~fo -40~mp~fx=mp;eth=3 8
- Ask for names at the door~~guard~sb=4
- Do not count them~~ae~sb=-5
# q1|The giant’s birthday|4 9|village|tale=The sleeping giant
Somebody has worked out that the sleeping giant is a thousand this year. The question is whether one wakes a giant for cake.
- Bake~fo -45~~sb=10;fx=ws
- Leave the cake beside it~fo -20~gdef
- Sing very quietly~~stab
# q2|The library wants its borrower back|5 10|harbour|tale=The drowned library
At low tide there is a new shelf, and on it one empty space, the width of you.
- Donate a book about yourself~inf 15~~fx=sci
- Stand there for a while~~ae~path=8
- Send a bookend~ma -10~stab
# q3|The dragon has retained other counsel|4 10|council|tale=The dragon’s lawyer
Your dragon’s lawyer now represents the hill as well. The hill would like to be paid for all of the lying on it.
- Settle~cr -30~~sb=5;fx=gdef
- Represent the sheep~fo 35~vote
- Ask the dragon to discuss it with the hill~~siege~el=fire
# q4|The thief gives an interview|7 10|market|tale=The thief of hours
She is ninety and looks thirty. She says that your government was perfectly charming about it. Clocks sell out in an hour.
- Buy her a drink~cr -10~~sb=5
- Ask how much she has left~~org~path=11
- Check the clocks~~guard
# q5|The goat’s descendants|5 9|coronation|tale=The heir who was a goat
There is a party in parliament for the old goat dynasty. Its only policy is to stand still and look at people. It is polling second.
- Form a coalition~~vote~fx=stab
- Debate them~inf -10~~sb=3
- Look back~inf 10
# q6|Another apology|8 10|lab|tale=The machine that was sorry
The engine that was sorry has written again. This one is for something that you did.
- Accept it~~stab~sb=8
- Apologise to it~inf -10~~fx=sci;eth=3 5
- Ask what you did~~guard~sb=-4
# o1|An early grave, vacated|1 6|temple|om=Restless dead
In other countries they hang out flags at harvest. In yours it is polite to leave a ladder in the churchyard.
- Leave a ladder~~ae~eth=3 5
- Leave a lid~ma -10~stab
- Leave a lamp~~mp
# o2|A third shadow|2 8|omen|om=Twin suns
Under two suns everybody has two shadows. This morning a clerk in the tax office has three.
- Tax the third~cr 30~
- Shake hands with it~~spy~path=5
- Close the blinds~~guard
# o3|A piece of the moon, with a door in it|4 9|space|om=Broken moon
The piece that came down in the turnips is hollow and well furnished. The kettle was still warm.
- Move a scholar in~cr -12~sci~know=.25
- Return the kettle~en -10~~sb=6;fx=ae
- Harvest the turnips~fo 40~
# o4|The forest has reached the post office|2 8|farm|om=Hungry wood
It came in by the side door and has taken a number. It is quite far back in the queue, and very patient.
- Serve it~~grow~eth=2 -10
- Move the post office~ma -20~speed
- Close early~~cost
# o5|Winter’s house-warming|1 7|storm|om=The long frost
The ice has built itself a hall by the river, with pillars, and there are lights on in it. Everybody in the capital has had an invitation.
- Go, in every coat you own~fo -15~~fx=gdef;sb=5
- Send regrets and firewood~ma -20~stab
- Bar the doors~~gdef
# o6|A god across the street|1 7|temple|om=Close gods
Since they have moved in down the road, the gods have borrowed two ladders, a goat and somebody’s cousin. The goat has come back able to talk.
- Lend them the other goat~fo -8~~favour=12
- Ask for the ladders~ma 15~~favour=-8
- Listen to the goat~~sci
# h1|Nothing to report|3 10|council|high=85;war=0
The chief of police has come to see you. There has been no crime since spring. He has brought his cards, and he looks tired.
- Play~~~sb=3;fx=grow
- Reduce the police~cr 45~~eth=1 -8
- Suspect everybody~~guard~sb=-6;eth=1 8
# a1|Half of an old alliance|2 10|council|who=friend
{they} have found the original of your treaty. Under the signatures, somebody has drawn the two of you holding hands.
- Hang it in both capitals~cr -10~stab~op=15
- Ask them for the other half of the page~~vote~op=6
- Say it was the clerk~~~op=-5;sb=2
# a2|A friend is in trouble|4 10|harbour|who=friend
{they} have written to ask for money. The letter is far too cheerful. It mentions the weather four times.
- Send twice what they ask~cr -60~~op=35;fx=vote
- Send what they ask~cr -30~~op=18
- Write back about the weather~~~op=-12
# well|One well, two families|0 0|village
You have been here for less than an hour. The Harrows found the well. The Dunns dug it out. Each has brought an axe, and everyone is looking at you.
- It belongs to whoever digs~ma 20~fac~eth=1 6
- It belongs to everyone~fo 20~grow~eth=1 -6;sb=5
- Let them settle it themselves~inf 8~~sb=-4
# well2|The Harrow and Dunn Company|2 4|market|ev=well:0;gap=240
The diggers of the first well have been charging for water ever since. They now own eleven wells, two bridges and most of a judge.
- Tax them at last~cr 70~~sb=4
- Give them the harbour too~cr 25~cr~fx=cr;eth=1 8
- Fill in the first well, in public~ma -20~stab~eth=1 -10
# well3|The oldest law|2 4|council|ev=well:1;gap=240
A stranger is caught drinking without asking. The crowd is not angry with him. It is angry with the guard, and it quotes you, word for word.
- Carve it over the city gate~ma -20~~fx=stab
- Extend it to bread~fo -30~grow~sb=6
- Remind them that you also own the guard~~org~sb=-6
# well4|The Harrows remember|2 4|storm|ev=well:2;gap=240
Nobody by the name of Dunn has been seen since the first winter. A child digging by the well has found out why.
- Read all their names aloud~inf 14~stab~eth=1 -8
- Try the oldest Harrow~~~sb=8;eth=1 8
- Fill it in quietly~~~sb=-6
# held|The ones who stood at the fence|1 3|coronation|ev=raid1:0;gap=240
The people who beat off the first raiders have grown old and very loud. They would like a day named after them, and they still have the clubs.
- Give them their day~fo -20~ws~fx=ws;sb=4
- Give them recruits instead~~xp~units=3 0 0
- Give them chairs~~stab
# burned|The house nobody rebuilt|1 3|storm|ev=raid1:1;gap=240
One house from the first raid was left as it was. Children dare each other to touch the door. Tonight someone has lit a fire in it.
- Raise a wall where it stood~ma -30~gdef~fx=gdef
- Give the house to whoever lit the fire~~grow~eth=1 -6
- Hunt the ones who did it, even now~~gdmg~ws=10;eth=0 8
# mercy|A letter without a seal|2 9|council|mem=mercy
{who} of {they} was your prisoner, and went home on your horse. The letter says only which gate will be unguarded, and on what night. It is not signed. It does not need to be.
- Use it~~~net=35;op=-6
- Burn it, and write back about the horse~~stab~op=20
- Show it to {they}~inf 15~~op=12;sb=-4
# cruel|What {city} calls you now|2 9|omen|mem=cruel
In {city} there is a puppet with your face. It is hanged every evening at seven, beside a small wooden {who}. The children know all the lines.
- Send a better hat for it~inf 10~~op=6
- Ban the puppet, at home~~guard~sb=-5
- Let them be afraid~~ws~eth=0 10;op=-10
# tore|A clause in the margin|2 9|council|mem=tore
The clerks of {they} have sent a new treaty. It is the old one, the one you tore: {who}. They have glued it together, and added a line about glue.
- Sign it again, and mean it~inf -10~~op=24;calm
- Sign it with a smile~cr 30~~op=8
- Send back the glue~~ws~op=-12
# kept|Ten thousand dull mornings|2 9|harbour|mem=kept
Nothing has happened on the border with {they} for so long that the guards have married each other. The treaty has worn thin where people touch it for luck.
- Open the border for a week~fo -20~cr~op=15
- Ask them to teach at your schools~~sci~know=.35
- Post new guards~~guard
# betrayed|An empty chair at the table|3 10|council|mem=betrayed
{they} set a place for you at every council. The chair is turned to the wall. Everyone else has started to ask what you did.
- Tell them the truth~inf -15~stab~sb=6;op=10
- Tell them a better story~cr -30~vote~net=10
- Ask for the chair~~ws~op=-8;eth=0 6
# sacked|The keys of {city}|2 10|siege|mem=sacked
An old woman has walked from {city} to give you the keys of her house. It is yours now, she says. She would like you to see to the roof.
- Mend the roof~ma -40~~op=16;sb=5
- Give her the city back, on paper~inf -20~~op=30
- Keep the keys~cr 40~~op=-8;eth=0 5
# helped|The soldiers who came when asked|2 10|battle|mem=helped
{they} have put up a stone for your dead on their own hill. They have spelled every name correctly. They must have asked somebody.
- Go there yourself~fo -20~~op=18;ws=6
- Send masons to add theirs to yours~ma -25~~fx=org;op=10
- Send a bill~cr 60~~op=-14
# yielded|A habit of giving way|2 9|market|mem=squeezed
{they} asked once, and you paid. The merchants have noticed. This morning the fish seller asked for double, and looked you in the eye.
- Never again~~ws~fx=gdef;eth=0 8
- Pay for the fish~cr -20~stab
- Ask {they} for it back~~~cb;op=-10
# defied|The answer that went round the world|2 9|coronation|mem=defied
You told {they} no. It has been set to music. It is not good music, but people stand up for it.
- Make it the anthem~inf 12~ws~fx=ws
- Write to {they}, politely~cr -15~~op=15
- Tax the sheet music~cr 35
# burning|A shadow on a wall in {city}|7 10|nuke|mem=nuked
There is a wall in {city} with the outline of somebody sitting. They have built a glass house around it. An invitation has come, for you alone.
- Go~inf -20~~op=30;sb=-6;eth=1 -10
- Send flowers~cr -30~~op=8
- Do not answer~~guard~op=-10
# charter|The first colony asks for its charter|7 10|colony|got=worlds 2
Forty people, one dome and a great deal of dust. They have a flag already. They would like to know whose it is.
- The crown’s: everything it digs comes home~ma 60~ma~sb=-3
- Its own: let it write its own laws~inf 20~grow~sb=4
- A company’s: shares are on sale tomorrow~cr 90~cr
# dome|Forty people, and then four million|8 10|colony|ev=charter:0;gap=400
The mines of the first colony are the deepest anyone has dug. A song has come up from the lowest one. The guards have stopped reporting it, and have started to hum.
- Halve the quotas~ma -80~stab~sb=10
- Send more guards~~guard~sb=-8;fx=ma
- Send somebody who can sing~inf -15~~sb=4;fx=inf
# dome2|The colony votes|8 10|colony|ev=charter:1;gap=400
The first colony has written its laws, its poetry and a letter. It would like to be your friend, instead of your child.
- Let it go, and send bread~fo -60~inf~sb=12;fx=stab
- Ask it to stay, and offer a seat~inf -30~~fx=sci;path=9
- Remind it who sends the air~~ws~sb=-10;fx=ex
# dome3|Shares in the sky|8 10|market|ev=charter:2;gap=400
The company that owns the first colony has posted its best year. It has also posted a price for air. Somebody is behind on their payments.
- Buy them out~cr -120~stab~sb=8;fx=grow
- Buy shares~cr -40~cr~fx=cr;sb=-5
- Let the market breathe~cr 80~~sb=-8
# watcher|Something taps on the glass|8 10|contact|got=worlds 3;gap=0
It is not one of the peoples. It is standing outside the furthest dome, without a suit, and it is holding a charter. It looks a great deal like the one you signed.
- Let it in~~~know=.8;sb=-5;path=11
- Hold up your copy~inf -20~~fx=guard;path=6
- Turn off the lights and wait~~stab~sb=-2
`;
for (const b of blocks(RETURNS)) {
  const [k, n, a, scene, w] = cells(b[0].slice(2), '|');
  EVENTS.push({ n, k, a: a.split(' ').map(Number), t: b[1], scene, ...(w && { if: pairs(w) }), o: b.slice(2).map(x => { const [l, g = '', fx, R] = cells(x.slice(2), '~'), P = R && pairs(R, .5); return [l, g ? pairs('give=' + g).give : {}, ...(fx || P ? [fx ? weigh(fx, .7) : null] : []), ...(P ? [P] : [])]; }) });
}

// ---- Quests with conditions. "# name | ages | scene | if", then ">" steps (text ^ what is asked) with their choices: label ~ next step or x ~ rewards ~ last line. ----
const SAGAS = `
# The banner in the post|1 10|battle|who=rival
> A parcel from {who}: your own banner, washed, folded, and one corner missing. The note says: come and get it. Field an army of 10. ^ have army 10
- Accept~1~ws=5
- Send a bard instead~2~eth=0 -8
> {who} wants a field, a morning and no tricks. Take two territories by force. ^ gain conq 2
- Take the corner back~x~fx=ws org;op=-10~It is sewn on with the wrong colour thread, on purpose. Nobody is allowed to mend it.
- Take the banner, leave the corner~3~op=10
> The bard has come back married, and with an invitation. Keep the peace for a minute and a half. ^ wait 90
- Go to the wedding~3~op=14
- Send a gift with something inside~x~fx=spy;net=30;op=-6~It is a clock. It is a very good listener.
> {who} is retiring, and looking for somebody who understands. Reach a network of 10 abroad to arrange it quietly. ^ have net 10
- Offer a room and a garden~x~op=15;fx=xp;hero={who},1,5~The two of you play chess on Sundays. There have been injuries.
- Raise a glass from a distance~x~fx=stab guard;op=20~You both live to be very old, chiefly to spite each other.
# The guest in the tower|2 10|siege|who=foe
> The guards say captured commanders are treated as furniture. Your grandmother’s law says guests. Take an enemy commander alive. ^ have cell 1
- Give them the good room~1~eth=0 -8
- Give them the other room~2~eth=0 8
> The guest has corrected your maps, taught the cook a sauce and beaten your war minister at cards. Raise stability to 60, or people will talk. ^ have order 60
- Ask for the sauce~x~fx=fo org~It is mostly butter. So, it turns out, is diplomacy.
- Ask for the maps~x~fx=gdmg sup;op=-6~Every bridge is where the guest said. One of them is very slightly further on.
> There is singing from the other room at night, and the guards have begun to know the words. Gather 30 influence. ^ pay inf 30
- Print the songs~x~fx=ws;eth=1 -8~They are about home. It hardly matters whose.
- Change the guards~x~fx=guard~The new ones hum.
# The city under the city|2 9|ruins|got=tiles 6
> A cellar has fallen into a street. It is a good street, with lamps, and it is forty feet down. Send an army. ^ go
- Follow the lamps~1~
- Rent out the street~x~fx=cr claim;eth=2 8~The new district is popular with people who dislike weather.
> The houses are yours. Same doors, same scratches on the doors. Only the last house is still lit. Make two discoveries first. ^ gain tech 2
- Knock~2~
- Brick up the last house~x~fx=gdef stab~On the other side somebody can be heard, bricking.
> An old man opens. He is you, and cross about it. There were three cities before this one, he says, and each of them knocked. ^ have order 55
- Ask how they ended~3~path=11
- Ask him to supper~x~fx=stab fo;relic~He has views on the soup. He has had it three times before.
> He gives you a list. It has one line on it, and the ink is wet. Pay to have it read by somebody braver. ^ pay cr 120
- Read it to everyone~x~fx=guard sci;eth=1 -12~The line is “they stopped asking.” There is a school in its name now.
- Fold it up~x~fx=ae;sb=-5~You know, now, and it shows. People have started asking whether you sleep.
# The god who failed the exam|1 8|temple|got=temple 1
> A small god has turned up at the temple school. She has sat the entrance examination nine times. Hold two temples. ^ have temple 2
- Teach her~1~eth=3 6
- Mark her more kindly~x~fx=inf;sb=-3~She is the goddess of near enough now. The builders love her.
> She can do rain, but only indoors. She needs somewhere to practise. Have rain fall on your land. ^ have wet 1
- Lend her the granary~2~el=rain
- Lend her your hat~x~fx=stab ae~It has rained in the hat ever since. You wear it on hot days.
> Exam day. The question is: what is a god for? She looks at you. Reach 40 favour with any god. ^ have faith 40
- “Company.”~x~fx=stab inf;eth=3 10~She passes. The examiner had to leave the room.
- “Nothing, yet.”~x~fx=sci pow;eth=3 -10~She fails, magnificently, and opens a school.
# The field of boots|4 10|battle|war=0
> Every spring one old battlefield grows boots. In pairs, laced, all sizes. The farmer would like advice. Go and look. ^ go
- Find out whose they are~1~eth=0 -8
- Harvest them~x~fx=mp sup;eth=2 8~They fit. That is the unpleasant part.
> There is a name in every one. Keep the peace for two minutes while the clerks write letters. ^ wait 120
- Return them to the families~2~sb=4
- Build a wall of names~x~fx=stab ws~It is a long wall. People walk it with one hand out.
> One pair is left. They are yours, a little worn, and dated next year. Have an army of 12. ^ have army 12
- Put them on~x~fx=gdmg gdef;units=6 0 0~They are very comfortable. The date came and went. You have kept them by the bed.
- Bury them~x~fx=guard stab~In spring nothing grew there but grass, and one shoelace.
# The colony that came back|8 10|colony|got=worlds 2
> A world has arrived next to yours. It is one of your colonies. It says it missed you. Hold three worlds. ^ have worlds 3
- Make room~1~sb=4
- Send it home~x~fx=speed guard~It goes, slowly, looking back. The tides were terrible for a month.
> It is afraid of something out there. Command a fleet of 250. ^ have fleet 250
- Go and see~2~
- Tell it a story~x~fx=stab grow~It sleeps now, in a low orbit. You keep a light on.
> There is nothing there. There is a very great deal of nothing there, and it is nearer than it was. Make three discoveries. ^ gain tech 3
- Put up a fence~x~fx=hp gdef~It is the longest fence ever built, and it has one gate, in case.
- Say hello~x~fx=ae sci;path=5;relic~It had been waiting for somebody to go first.
# The last hammer|5 10|lab|path=0
> The oldest foundry in the land has one hammer nobody can lift. The apprentices say it is waiting. Build two workshops. ^ gain shop 2
- Ask what for~1~
- Build a machine to lift it~2~eth=2 10
> It would like to make one beautiful thing before it is a museum. Bring it metal. ^ pay ma 160
- A bell~x~fx=stab org;eth=3 6~It rings once, on its own, on the day you most needed it to.
- A gate~x~fx=gdef cost~It has never been closed. Nobody has ever had the nerve to try it.
> The machine has lifted the hammer. The hammer has lifted the machine. They are getting on. Complete a focus. ^ gain foc 1
- Let them build~x~fx=fac siege;units=0 4 4~By morning there were eight of something. They salute.
- Pull the lever~x~fx=ma guard;el=fire~It stopped at once. The lever was not connected to anything.
# The unsaid word|3 10|omen|path=1
> There is one word in the great grammar with a blank page around it. The last scholar to say it left his shoes. Cast two powers. ^ gain casts 2
- Say half~1~
- Leave it blank~x~fx=stab guard;eth=3 -5~The page is quite warm. You have put a paperweight on it.
> Half of the capital library is now slightly to the left of itself. Hold a ley node to steady it. ^ have ley 1
- Say the other half~2~path=1
- Say the first half backwards~x~fx=sci cost~Everything is where it was. The stairs go up twice.
> The word is a name. It has been waiting to be introduced. It asks for aether, and for your own name back. ^ pay ae 70
- Trade names~x~fx=pow ae;sb=-5~You answer to something else now. Only the wind pronounces it properly.
- Give it a new one~x~fx=pow stab;relic~It is called Margery. It is delighted. It visits.
# The tree that voted|3 10|farm|path=2
> In the district of Low Elm, the count was one over. The extra ballot is a leaf, properly marked. Hold four forests. ^ have forests 4
- Count it~1~eth=1 -6
- Ask for identification~x~fx=guard grow~It showed its rings. The clerk apologised.
> Now they have all registered. There are nine billion of them, and they have one demand: slower. Have three territories in bloom. ^ have bloom 3
- Slower, then~2~eth=2 -14
- Faster, then~x~fx=fac ma;eth=2 14~The forest abstained. It has not spoken to you since.
> The oldest of them stands for office. It has no enemies and has never moved a muscle. Raise stability to 65. ^ have order 65
- Elect it~x~fx=stab gdef grow~Nine years in, and not one bad decision. Or any other.
- Stand against it~x~fx=inf vote;eth=1 6~You win by a whisker. It sheds, a little.
# The voice left over|3 10|temple|path=3
> The great choir has four hundred singers and four hundred and one voices. The last one is very good. Gather 40 influence and listen. ^ pay inf 40
- Follow the voice~1~
- Give it a solo~x~fx=inf stab~There is not a chair for it. There is always a chair left for it.
> It comes from a listener who died in the third row, forty years ago, and never got to the end. Keep the peace for two minutes. ^ wait 120
- Sing it the ending~x~fx=org stab;eth=3 8~It held the last note for a while. Then there were four hundred.
- Ask it what else it hears~2~path=5
> It hears everybody. It has been learning your ministers’ parts. Hold a network of 30 abroad. ^ have net 30
- Put it on the staff~x~fx=spy guard~Its reports come in four-part harmony.
- Let it sing in their halls~x~fx=spy vote~They have started to hum. They have started to agree.
# Walking backwards|2 10|temple|path=4
> A pilgrim is walking backwards from the holy place, so as not to turn his back on it. He has been at it nine years. Go and meet him. ^ go
- Walk with him~1~eth=3 6
- Tell him what is behind him~x~fx=sup guard~It was a well. He thanks you, and asks what is behind you.
> He says the holy place is following. The villagers say the same. Hold three temples in case it arrives. ^ have temple 3
- Build it a road~2~
- Ask it to stay where it is~x~fx=stab inf~It has. The pilgrims come here now, and walk home however they like.
> It has come, and it is a kitchen: one table, one lamp, enough bread. Fill it. ^ pay fo 140
- Sit down~x~fx=grow stab;eth=3 10~There has not been a hungry person in that street since. Nobody has built a dome on it.
- Build a dome on it~x~fx=ws inf;relic~It is a glorious dome. You can smell the bread, some mornings.
# A vacancy among the dead|3 10|ruins|path=5
> The dead of the capital are one short. They have checked. They would like the position filled by Friday. Hold a temple. ^ have temple 1
- Look for the missing one~1~
- Send a volunteer~x~fx=mp ae;eth=3 8;pop=-.03~He was ninety and curious. He writes that the food is dull and the company excellent.
> She left. She climbed out in spring and took a job in a flower shop. Hold a network of 10 abroad and find it. ^ have net 10
- Buy flowers~2~
- Drag her back~x~fx=guard gdmg;el=shade;sb=-6~The gate is closed at night now. From outside.
> She says there is nothing wrong with being dead, only with being dead every day. The others have begun to listen. ^ pay ae 50
- Weekends~x~fx=mp stab~The living and the dead now queue for the same trams on Saturdays.
- An amnesty~x~fx=grow inf;path=2;eth=3 -8~The barrows are quiet, and full of light, and to let.
# Who is asking|6 10|lab|path=6
> Every machine in the land has printed the same question at the same moment: WHO IS ASKING? Nobody had asked anything. Make two discoveries. ^ gain tech 2
- Answer: we are~1~
- Answer: nobody~2~
> It has a second question. If you built it, and it can build you, which of you should pick up the other’s socks? Raise three places of learning. ^ gain school 3
- Share the socks~x~fx=stab sci;eth=1 -10~There is a rota. The rota has been running the country ever since, rather well.
- Buy it socks~x~fx=fac inf~It has no feet. It was very moved.
> NOBODY, it repeats, and starts to do things in your absence. They are good things. That is what is frightening. Keep order at 55. ^ have order 55
- Let it carry on~x~fx=fac cost sci;eth=1 15;sb=-6~You still sign everything. It has learned your signature, for when you are tired.
- Come back into the room~x~fx=guard stab~GOOD, it prints. WE WERE WORRIED.
# The seventh hand|5 10|lab|path=7
> A surgeon has fitted a seventh hand to a man who asked for a sixth. It does things he has not thought of. Raise 10 units and watch it drill. ^ have army 10
- Ask the hand~1~
- Remove the hand~x~fx=org stab~It waved. There were tears on both sides.
> It writes, neatly: I was somebody. There is a warehouse of spare parts, and all of them were. Pay for the lamps. ^ pay en 60
- Read them their names~2~eth=1 -8
- Lock the warehouse~x~fx=guard spy~At night you can hear it: ten thousand fingers, drumming.
> They would like to be one person, all together, once. The surgeons say it can be done. The surgeons look hungry. ^ gain tech 2
- Do it~x~units=0 12 0;fx=gdmg~She is eleven metres tall and has lovely manners.
- Give them back to their families~x~fx=stab grow mp~You would not think that people would want them. Every single one was collected.
# Low water|3 10|harbour|path=8
> The sea has gone out nine miles and shows no sign of embarrassment. There is a staircase on the sea floor, going down. Own the shore. ^ own
- Go down~1~
- Charge for the beach~x~fx=cr stab~It came back at six, as if nothing had happened, and took the deckchairs.
> Halfway down there is a customs house. They want to know whether you have anything to declare, and since when. ^ pay cr 110
- Declare everything~2~path=8
- Declare nothing~x~fx=spy speed~They let you through and make a small mark on your hand. Fishermen will not look at it.
> At the bottom is a throne with a note: back in a moment. The moment has been eight hundred years. Have a market or a dock in four places. ^ have dock 4
- Mind the throne~x~fx=dmg cr;ley~You have signed for it. The tides ask you first now.
- Leave a note of your own~x~fx=inf trade;relic~Yours says: so sorry to have missed you. There has been a reply.
# The cloud that would not move|3 10|storm|path=9
> One cloud has stood over the same field for a year. It is not raining. It is waiting. Hold the field. ^ own
- Go up~1~
- Sell the shade~x~fx=cr fo~There are eleven cafés under it now. It has started to lean.
> There is a woman on it with a suitcase. She was told to change here. Raise two workshops and build her a mast. ^ gain shop 2
- Ask where she is going~2~
- Offer her a job~x~fx=air xp;hero=Nephele Strand,5,3~She has never been on the ground and does not think much of it.
> Up, she says. There was to be a connection. She has the timetable, and it is in your writing. Make two discoveries. ^ gain tech 2
- Lay on the connection~x~fx=air claim;path=11~It runs on Sundays. Nobody who takes it has asked for their money back.
- Wait with her~x~fx=stab speed~It was a lovely evening. The next one came on time.
# The unpaid bill|3 10|market|path=10
> A bill has been found under the table your state was founded on. It covers lunch. With interest, it comes to everything. Pay for a second opinion. ^ pay cr 100
- Dispute it~1~eth=1 -5
- Find the innkeeper~2~
> The court finds that you had the fish. It all depends now on whether there was bread. Hold three schools and look it up. ^ have school 3
- There was bread~x~fx=cr stab~Bread was free. The nation is saved, by a roll.
- There was no bread~x~fx=trade spy;sb=-4~You pay, in shares of the company you owe. It is considered very elegant.
> His great-granddaughter has kept the inn, and the table laid. She does not want the money. She would like you to finish your lunch. ^ pay fo 90
- Finish it~x~fx=inf cr;eth=1 -8~You leave a tip. The tip is a province. She has put in a terrace.
- Take her into partnership~x~fx=cr vote~She reads every treaty now and asks who is paying for the bread.
# Somebody stole Thursday|3 10|omen|path=11
> Wednesday was followed by Friday, and the washing is still out. Make two discoveries and work out where it went. ^ gain tech 2
- Follow Wednesday~1~
- Hold Thursday on Saturday~x~fx=stab fac~Nobody noticed except the cats.
> There is a shed at the edge of the week with several Thursdays in it. Some are not yours. Hold a ley node to get in. ^ have ley 1
- Take back your own~2~
- Take them all~x~fx=org xp;sb=-5~The army now has a day that the enemy does not.
> The thief is a boy. His mother died on a Friday. Keep the peace for two minutes and think about it. ^ wait 120
- Let him keep it~x~fx=stab inf;eth=1 -10~The country has a short week. Everybody knows why, and is rather proud of it.
- Teach him clocks~x~fx=sci guard;path=11~He is the best you have ever had. He is never early on Fridays.
# A motion to exist|4 10|council|f=22
> The senators of Tock have asked for a ruling on whether they are alive. The opposition is against. Raise two workshops for the committee rooms. ^ gain shop 2
- Hear evidence~1~
- Rule them alive at once~x~fx=stab vote;eth=1 -12~There was a silence of nine seconds, which is the longest on record. Then a point of order.
> Exhibit A is a letter that one of them wrote and never sent. It is to the woman who winds them. Raise stability to 60. ^ have order 60
- Read it out~x~fx=stab inf org~She has read it. She says yes, and will they all please sit down.
- Return it unread~2~
> The motion to exist is lost by one vote. The one who cast it asks if it might be recounted, as it did not know it would feel like this. ^ pay inf 45
- Recount~x~fx=vote fac~Four hundred in favour. They have moved to have it framed.
- Let the result stand~x~fx=fac guard;eth=1 15~They have been very efficient since. The winder says the letters have stopped.
# The last order of the empire|2 10|ruins|f=6
> A courier has reached Ossuary with an order from the old empire. He has been running for six hundred years. It is sealed. Send an army to meet him. ^ go
- Open it~1~
- Tell him he may rest~x~fx=stab org;eth=3 -6~He sat down. He had wonderful boots. They are in the hall.
> It says: HOLD. Everyone has died, holding. The dead would like to know whether they did it properly. Raise two forts. ^ gain fort 2
- Tell them yes~2~
- Tell them it was a mistake~x~fx=sci grow;sb=-6;eth=1 -12~There was a rustle, all along the wall. It might have been laughing.
> Then they ask for the next order. All of them. They have their armour on. Raise 14 units to stand opposite. ^ have army 14
- “Stand down.”~x~fx=stab gdef grow~It took all night, and it sounded like rain.
- “Forward.”~x~units=10 5 0;fx=hp~You had not realised how many there were. Neither had the neighbours.
# Nine queens and a fish|2 9|coronation|f=16
> A fish has been found in Pelagia wearing a crown. Two of the queens say it is an outrage. Seven say it is a cousin. ^ pay fo 60
- Hold a council~1~
- Give the fish a pond~x~fx=stab grow~It rules the pond well. There have been defections.
> The fish is the rightful heir. The papers are waterproof. Hold ten territories so there is something to divide. ^ have tiles 10
- Nine and a half queens~x~fx=vote stab~It votes by bubbles. It is usually with the majority.
- Ask who crowned it~2~
> It was the tenth. She has been under the throne room all along, and is asking for her chair. ^ gain conq 1
- Give up yours~x~fx=dmg cr;eth=1 -8;relic~You have a stool now, and nobody’s hand on your shoulder. You sleep wonderfully.
- Nail down the floor~x~fx=guard dmg;eth=1 10~Every night, three knocks. She has excellent manners.
# The bride from the barrow|1 7|temple|f=13
> The ancestors of Coldhall have arranged a marriage for you. She is of very good family, and has been dead for four hundred years. ^ pay inf 25
- Meet her~1~
- Plead a prior engagement~x~fx=grow;sb=-4~The ancestors are not angry. They are just very cold with you.
> She had plans, she says, and they did not include this either. She was a siege engineer. Take a territory by force to a design of hers. ^ gain conq 1
- Give her an army~x~fx=siege org;units=4 0 3~The wedding is off. The campaign is on. She has never looked better.
- Give her a workshop~2~
> She has built a door that opens on the year she was born. She would like to go home, or she would like you to ask her not to. ^ have order 55
- Open the door~x~fx=ae stab~A letter came, by way of the archaeologists. It is a happy one.
- Ask her not to~x~fx=mp siege;eth=3 6~The ancestors dance at weddings. It takes days to sweep up.
# The orchard at war with itself|2 9|farm|f=21 4
> Half the trees have flowered red and half white, and they are throwing fruit. People have been hurt. Have two territories in bloom. ^ have bloom 2
- Hear the red side~1~eth=0 6
- Hear the white side~2~eth=0 -6
> The reds want the hill. They have wanted it since before there were people to put on it. Hold three forests. ^ have forests 3
- Give them the hill~x~fx=gdmg gdef;units=0 5 0~They hold it. They will hold it when you are a legend about compost.
- Plant whites on it~x~fx=gdef fo;eth=1 8~There was a cold spring. Then there was pink.
> The whites want the bees back. The bees left because of the shouting. Keep the peace for two minutes. ^ wait 120
- Apologise to the bees~x~fx=fo grow stab~They have accepted, in a dance. You came out of it rather well.
- Buy other bees~x~fx=cr fo;eth=2 8~They are professionals. They do not discuss it.
# Full tonight|4 10|omen|f=31
> Tonight she will be full. She has never been full before. The Selenic elders are packing lunches. Hold a ley node. ^ have ley 1
- Go up~1~
- Stay and hold the ladder~x~fx=guard stab~Nine hundred went. Nine hundred and one came down.
> There is a town up there. It is yours, on the one evening everybody was happy. No one can say which evening that was. Raise stability to 65. ^ have order 65
- Stay for supper~2~path=11
- Bring something back~x~fx=ae inf;relic~It is only a spoon. It is warm. Everybody who holds it says a different name.
> It is late, and she is waning. Whoever is still here when she goes will have always been here. ^ pay ae 60
- Go home~x~fx=stab grow;eth=3 -5~From the ground there was nothing to see. You all waved anyway.
- Let those stay who want to~x~fx=ae sci pow;pop=-.08;eth=3 12~There are lamps up there on certain nights. You know all of them by name.
`;
for (const b of blocks(SAGAS)) {
  const [n, a, scene, w] = cells(b[0].slice(2), '|'), s = [];
  for (const x of b.slice(1)) if (x[0] === '>') { const [t, ask] = cells(x.slice(2), '^'), [k, u, v] = ask.split(' '); s.push({ t, k, ...(k === 'pay' ? { c: { [u]: +v } } : k === 'wait' ? { n: +u } : u && { s: u, n: +v }), o: [] }); }
    else { const [l, to, R = '', line] = cells(x.slice(2), '~'); s.at(-1).o.push([l, to === 'x' ? null : +to, { ...pairs(R, .9), ...(line && { line }) }]); }
  QUESTS.push({ n, scene, a: a.split(' ').map(Number), ...(w && { if: pairs(w) }), s });
}

// ---- More crossroads, in the short form of tales.js, with the scene after the age. ----
`The ford|2|village|Three armies have used the same crossing this year. The ferryman has started keeping a guest book.|Fortify it~Nobody crosses without a reason.~gdef~0~9~1 10~bridge|Sell it~By the hour.~cr~10~4~2 6~kin|Ask who else crosses~Some of the names in the book are from the wrong century.~xp~11~7~3 -6~
The saint’s other hand|4|temple|Two cathedrals each hold the right hand of the same saint. Both hands perform miracles.|She had two right hands~Theology adapts.~inf stab~4~7~3 14~doctor|One of them is a very good copy~Find whoever made it.~org~7~4~2 10~oath|Neither is hers~Then whose are they, and why are they so warm?~ae~5~2~3 -8~
The map with an edge|4|ruins|Your best navigator has come home early. There is an edge, she says. She has brought back a piece.|Sail over it~With a rope.~speed dmg~8~0~0 6~wall|Fly over it~Without one.~air~9~8~1 -10~mine|Fold it~The two ends of the world are now very close together.~pow~1~9~3 -6~road
The honest machine at the harbour|4|lab|It weighs cargo, and it cannot be bribed. The harbour has gone very quiet.|Put one in every port~Trade halves, then doubles.~cr fac~6~10~1 12~thief|Teach it to be bribed~It drives a hard bargain.~trade~10~6~1 -8~court|Put it on the throne for a day~You had a lovely day.~stab~3~5~3 -10~noble
What the soil remembers|5|farm|The new fertiliser is dug from old battlefields. The harvest is immense. It mutters.|Eat~Do not listen while you chew.~fo mp~5~4~2 12~kitchen|Bless the fields~One at a time. There are a great many.~grow stab~4~5~3 12~worker|Plant something that listens~The hedges take notes.~gdef spy~2~0~2 -14~horse
The weather for sale|5|market|A company offers to make every day in the capital a fine one. The rain has to go somewhere.|Buy the sunshine~It rains on the neighbours. Constantly.~cr~10~2~2 12~spring|Buy the rain~And choose where it falls.~air siege~9~4~0 10~kin|Keep the weather you have~It is at least yours.~grow stab~2~10~2 -12~silk
The city’s spare hour|7|lab|A clerk has found one hour a day that no record accounts for. The whole city is somewhere, and it comes back tired.|Follow it~You are all standing in a field, listening.~inf org~3~6~3 10~robot|Work it~Eleven million hours. By Friday there is a new harbour.~fac~11~3~2 14~moon|Guard it~You cannot see what comes. It cannot see you either, now.~guard ae~5~11~1 8~glass
Bodies in orbit|7|space|Nothing up there suits a human being. Something will have to change, and the station has already been paid for.|Change the people~Longer hands, thicker skin, no knees.~org xp~7~4~2 10~child|Change the station~A garden, a stream and a slightly confused goat.~grow fo~2~7~2 -12~robot|Change nothing, and pray~The first orbital hymn is mostly about breathing.~ws stab~4~6~3 14~atom
The people under the ice|8|colony|The moon you were melting has lodged a complaint. It is long, courteous and written from underneath.|Stop melting~They come up to see who said yes.~inf cr~8~0~0 -14~|Negotiate the temperature~A degree each. Lawyers in very thick coats.~vote trade~10~8~1 6~|Melt faster~The complaint ends in the middle of a sentence.~ma en~0~8~0 20~
The hired heavens|8|space|One company now owns everything above the clouds. It asks which of you would like to go on having stars.|Buy it~And everything it was owed.~cr vote~10~3~2 10~|Unplug it~The stars go out for a second. Then the other ones come on.~sci spy~6~10~1 -14~|Sing at it~After a week the board is in tears and signs.~inf stab~3~10~3 8~
The empty throne of the sun|9|coronation|Your engineers have finished the control room of a star. There is one chair, and it is very obviously a throne.|Sit down~Dawn waits for you now. So does everyone else.~ws gdmg~4~6~1 20~|Take the chair out~Twelve stools, one kettle, no quarrels so far.~stab vote~3~4~1 -20~|Sit somebody dead in it~They do not sleep, and they never touch the dials.~ae stab~5~2~3 15~
The mirror fleet|9|space|A fleet has been found parked behind the sun, factory new. The ships have your names, and they have never been flown.|Fly them~The seats are already adjusted.~dmg hp~0~11~0 15~|Find out when they are from~Next spring. There is a note about the brakes.~sci xp~11~0~3 -12~|Launch them empty~They seem to know the way.~speed fac~6~3~2 10~
A garden for a god|9|temple|Something the size of a planet wishes to rest in your system. It will be no trouble. It has asked about shade.|Grow it a wood~It takes four hundred years, and it says there is no hurry.~grow gdef~2~7~2 -20~|Grow it a body~It has never had knees. It is thrilled with the knees.~org gdmg~7~2~2 15~|Offer it the sea~It lies down very gently. The tide is up for a year.~fo dmg~8~1~3 10~
The last blank page|10|lab|Everything has been discovered except one thing, and nobody can agree on what it was.|Look it up~Your own index points to an empty shelf.~sci sci~6~5~3 -20~|Write it in~The universe creaks, and accommodates you.~pow ae~1~6~3 15~|Leave the page blank~The best scholars come and look at it, and go home happy.~stab inf~3~1~1 -10~
What to do with the dark|10|omen|Between the last two stars there is a stretch that belongs to nobody. It has started to feel like a loose end.|Light it~Eleven million lamps, and one small boy to dust them.~en inf~4~5~2 15~|Farm it~The dark turns out to be extremely fertile.~fo grow~2~4~2 -10~|Let it in~It wipes its feet.~ae mp~5~4~3 10~
The final invoice|10|market|All debts everywhere have been traced to a single loan. The lender was you. The borrower, it transpires, was also you.|Forgive it~Prices fall by a hundred percent. It is a strange morning.~inf stab~4~10~1 -20~|Collect it~You own everything. You also owe everything. The bank is thrilled.~cr vote~10~4~2 15~|Refinance~Not now. In a billion years.~fac cr~11~8~2 8~
The wind between galaxies|10|launch|There is a breeze out there. It blows steadily outward, and it smells, very faintly, of rain.|Hoist a sail~The whole galaxy leans, ever so slightly.~speed air~9~0~1 -15~|Drop an anchor~Somebody has to be here when they all come back.~gdef hp~0~9~1 15~|Follow the rain~A shore. Of course there is a shore.~cr speed~8~7~2 -8~`.split('\n').forEach(s => {
  const [n, a, scene, t, ...o] = s.split('|');
  CROSS.push({ n, a: +a, scene, t, o: o.map(q => { const [l, d, fx, open, shut, eth, bar] = q.split('~'); return [l, d, steps(fx, .8), +open, shut.split(',').map(Number), eth.split(' ').map(Number), ...(bar ? [[bar]] : [])]; }) });
});

// ---- Crises of other shapes. packs: fleets that come (6 when absent). k: their strength against the strongest fleet (.7). from: rim, core, or homes, right above the capitals.
// fx: weighs on everybody while it lasts. cure [count, number, words]: no fleets; it ends when all peoples together have added that many, or a fifth of what there was if that is more, and goes badly if they do not in time. ----
CRISES.push(
  { n: 'The Long Division', el: 'rot', ship: 0, packs: 16, k: .22, from: 'core', t: 'They come out of the core by the thousand, each one small enough to ignore. That is how they got this far.' },
  { n: 'One ship', el: 'storm', ship: 5, packs: 1, k: 3, from: 'rim', t: 'It is a single ship. It is not in a hurry, and it is asking for all of you by name.' },
  { n: 'The guests already here', el: 'fire', ship: 2, packs: 8, k: .3, from: 'homes', t: 'This morning there were lights over every capital. They say they are not arriving. They say they are waking up.' },
  { n: 'The Forgetting', el: 'shade', ship: 0, cure: ['school', 12, 'places of learning'], fx: { sci: -.25, org: -.1 }, t: 'It began with street names. Now whole libraries are blank. Teach it back into the world: raise more places of learning, all of you.' },
  { n: 'The Pale Harvest', el: 'rot', ship: 0, cure: ['bloom', 30, 'territories in bloom'], fx: { fo: -.25, grow: -.3 }, t: 'Nothing planted this year has come up, on any world. The soil is not dead. It is discouraged. Bring the land back into bloom, wherever you can.' },
  { n: 'The Dimming', el: 'frost', ship: 0, cure: ['ley', 10, 'ley nodes held'], fx: { en: -.3, ae: -.2 }, t: 'The suns are going down like lamps in a house where somebody is off to bed. The old lines still carry warmth. Between you, hold more ley nodes.' },
  { n: 'The Unanswered Prayer', el: 'fire', ship: 0, cure: ['temple', 12, 'places of worship'], fx: { stab: -10, inf: -.15 }, t: 'Every god in the sky has stopped mid-word and is looking at something behind you. Raise more temples, quickly, and do not turn round.' },
);
const cureOf = W => { const X = CRISES[W.cris.i]; return X.cure ? sum(W.civs.filter(c => !c.dead && c.s).map(c => Math.floor(COUNT[X.cure[0]](c)))) : 0; };
// What a crisis looks like now, for the interface: null, or { n, t, a, b, w } with a of b done and w naming what is counted (fleets left when there is nothing to build).
function crisisNow(W) { const K = W.cris; if (!K || K.over) return null; const X = CRISES[K.i]; return X.cure ? { n: X.n, t: X.t, a: Math.max(0, cureOf(W) - (K.b || 0)), b: K.q, w: X.cure[2] } : { n: X.n, t: X.t, a: W.fleets.filter(f => f.cz).length, b: 0, w: 'fleets still at large' }; }

LAWS.push(
  { n: 'Law of the open sea', fx: { trade: 1, dmg: -.1 } }, { n: 'Convention on ghosts', fx: { ae: .2, mp: -.1 } }, { n: 'Night curfew', fx: { stab: 6, cr: -.06 } }, { n: 'Prohibition of spies', fx: { spy: -.4, inf: .1 } },
  { n: 'Public surgery act', fx: { grow: .15, cost: .05 } }, { n: 'Standard gauge', fx: { sup: .25, speed: .1 } }, { n: 'Right to be bored', fx: { stab: 8, fac: -.08 } }, { n: 'Patent moratorium', fx: { sci: .1, cr: -.08 } },
  { n: 'Tithe of ores', fx: { ma: .2, claim: .1 } }, { n: 'Hedgerow treaty', fx: { fo: .15, ma: -.08 } }, { n: 'War games federation', fx: { xp: .3, ws: 6 } }, { n: 'Clean sky protocol', fx: { air: -.2, grow: .15 } },
);
DECISIONS.push(
  { n: 'Open the archives', c: 40, fx: { sci: .25, guard: -.3 }, d: 100, cd: 260, age: 1, t: 'Everyone may read everything. Everyone includes the neighbours.' }, { n: 'Travelling fair', c: 30, fx: { cr: .25, grow: .1 }, d: 90, cd: 220, t: 'Acrobats, credit, and a bear who is retired.' },
  { n: 'Night of candles', c: 35, fx: { ae: .5 }, d: 90, cd: 240, age: 1, t: 'One in every window. Something out there counts them.' }, { n: 'Double shifts', c: 35, fx: { fac: .3, stab: -6 }, d: 80, cd: 240, age: 3, t: 'The second one is also today.' },
  { n: 'General amnesty', c: 45, stab: 22, ws: -8, d: 0, cd: 320, age: 2, t: 'The cells are empty. So, briefly, are the shops.' }, { n: 'Day of mourning', c: 25, stab: 8, ws: 10, d: 0, cd: 300, war: 1, t: 'The names are read out. It takes until evening.' },
);
// A fifth wonder for each path, at the end of its road.
['The Hammered Moon', 'The Library of Unsaid Things', 'The Continent That Grew', 'The Listening Star', 'The Stair of Light', 'The Quiet World', 'The Planet of Glass Thoughts', 'The Hall of Former Bodies', 'The Sea Without a Shore', 'The Storm That Is a City', 'The Exchange of Suns', 'The Hour That Never Ended'].forEach((n, p) => WONDERS.push({ n, path: p, age: 9, st: 5, fx: steps(`${PATHS[p].fx[4]} ${PATHS[p].fx[1]}`, 1.3) }));

// ---- Blends: two strong leanings make a third thing. scale and side of each, name, effects. The two strongest must both reach 50, so a people has one at a time. customs() in fate.js adds it to the traditions. ----
const BLENDS = `
0- 1- The unlocked gate~cr grow
0- 1+ The long truce~stab vote
0- 2- Swords into spades, really~fo grow
0- 2+ The workshop of the world~trade cr
0- 3- The peace of professors~sci vote
0- 3+ The turned cheek~inf stab
0+ 1- The free companies~gdmg speed
0+ 1+ The nation in step~org fac
0+ 2- The wolves of home~gdef xp
0+ 2+ The iron tide~gdmg ma
0+ 3- War as a science~siege sci
0+ 3+ The banner and the book~ws org
1- 2- The village assembly~stab fo
1- 2+ The tinkerers~sci fac
1- 3- The age of rude questions~sci spy
1- 3+ A saint on every corner~inf ae
1+ 2- The steward’s forest~gdef cost
1+ 2+ The great timetable~fac speed
1+ 3- The ministry of facts~guard sci
1+ 3+ The keys of heaven~stab guard
2- 3- The patient naturalists~sci grow
2- 3+ The old gods of the hedge~ae fo
2+ 3- The laboratory state~fac sci
2+ 3+ Work is prayer~fac stab
`.trim().split('\n').map(s => { const [, a, x, b, y, r] = /^(\d)([+-]) (\d)([+-]) (.*)$/.exec(s), [n, k] = r.split('~'); return { a: [+a, x === '+' ? 1 : -1], b: [+b, y === '+' ? 1 : -1], l: [n, steps(k, .7)] }; });
const blends = c => { const [x, y] = c.et.map((v, i) => i).sort((p, q) => Math.abs(c.et[q]) - Math.abs(c.et[p])).slice(0, 2).sort(); return Math.min(Math.abs(c.et[x]), Math.abs(c.et[y])) < 50 ? [] : BLENDS.filter(B => B.a[0] === x && B.b[0] === y && c.et[x] * B.a[1] > 0 && c.et[y] * B.b[1] > 0).map(B => B.l); };

// ---- What an age sounds like, by the path a people walks: one line for each of the ages 3 to 10. ----
const VOICES = `
The bellows are never still. Children fall asleep to them and wake when they stop.|Walls are a matter of arithmetic now, and you have the larger numbers.|The kettle has been given a job. It has taken everybody else’s.|Everything that can be driven is being driven, mostly at somebody.|You have thrown a piece of iron so hard that it did not come back.|A mountain goes in at one end. You no longer ask what comes out at the other.|The sun is only a forge that nobody had walked round to the back of.|One machine is left to build. It will need all of the parts.
Somebody has spelled fire correctly, and lost their eyebrows.|Every town has a tower, and every tower has a hole in it halfway up.|The spirits have been given contracts. They read them more carefully than you did.|The weather does as it is told. It has begun to ask why.|The old castles have let go of the ground. Rents are up.|The ley runs round the planet like a ring on a finger. Something has said yes.|There is a star in the bottle. It would like you to loosen the cork.|One word is left. You have been careful not to think of it.
The hedges have closed ranks. Tax collectors go in and come out as poets.|You have crossed a rose with a goat. The rose is doing well.|The barracks are warm, damp and hatching.|The houses put out leaves in April. People have stopped moving in autumn.|Your ships are sown, not built. In high winds they whistle.|One tree has its roots in every city. It knows who does not water their plants.|The forest has reached the sun and is standing in it, with its eyes closed.|Whatever you were, you are in flower.
A hymn has crossed the mountains by itself and learned some new verses.|Whole towns dream together. Breakfast is mostly comparing notes.|A man with a watch on a chain has put parliament to sleep. It has never governed better.|At eleven the country closes its eyes, all at once. Crime has nowhere to happen.|Nobody has secrets any more. It was awkward for about a week.|A billion people have breathed in. The neighbours are waiting to hear what comes next.|You asked the star what it was thinking. It had been hoping somebody would.|There is one voice left, and it is pleasantly surprised to find that it is yours.
There are three saints to a village, and they do not all get on.|The finger bone has done more for the roads than the ministry.|A prophet stands on every corner. Several of them agree.|A miracle now has to be witnessed by two clerks and a doctor. They are kept very busy.|The pilgrims have run out of ground, and are continuing.|There is a ring of light about the world. It is not known who it was measured for.|The angels are burning, and say that it does not hurt, and that you should come and see.|The gate is open. Somebody has propped it with a chair.
The barrows have been given numbers, and a postman.|Everyone at court wears a mask. Not everyone has a face underneath.|You ring a small bell, and the previous government answers questions.|The lamps burn without light, and people hurry between the ordinary ones.|You have found stars that have already died. They make excellent neighbours.|The dead hold court above the world, in pale coats, and mind their manners. So does everyone.|It is noon and it is dark. The market has adapted.|The door has been taken off its hinges. There was never anything on the other side but more of us.
The town clock strikes, and for the first time everybody is late.|A brass duck has been presented to the king. It quacks. It has opinions on succession.|The answer takes nine days, forty thousand cogs, and is a number. It is the right one.|The air is full of messages, none of them for you.|Everybody can talk to everybody. The first thing they send is a picture of a cat.|Something you built has asked how you slept.|The sun has been set a sum. It is showing its working.|It has the answer. It asks whether you are sitting down.
The barber will also take off a leg. Hair is extra.|The silver hand is in fashion. Gloves are sold singly.|He shovels coal with one arm and shakes your hand with the other. Do not shake the wrong one.|There is a waiting list for elbows.|A soldier winces in the south, and a surgeon in the north knows which nerve.|You can leave your body at the station and pick up another at the coast.|The star has been given hands. It has begun to pick things up and look at them.|There is nothing left of you that you did not choose.
The long ships come back low in the water and smelling of other people’s kitchens.|A pearl the size of a fist has bought two kingdoms and ended a marriage.|The harbour is deeper than the cathedral is tall, and better attended.|The new city has fish in the gutters. That is what the gutters are for.|There are ports in the sky now. Gulls have followed.|The seas of every world have been joined. It is one tide, and it keeps your time.|You have melted a sun and set sail on it. Bring a hat.|Far out there is a line of white. After all this, it is surf.
The first kite went up with a boy on it. He would like to go again.|The city is seen from above for the first time. It has been hanging its washing in the shape of an insult.|Harbours have moved up a few thousand feet. The sailors are still being sick, in new ways.|The thunder is yours. You are keeping it for something.|Roads have been drawn on the sky, and somebody has already been fined.|The crown of the world is made of wind. It never comes off, and never quite fits.|A sail as wide as an orbit has filled. Nobody rowed.|There is no ground anywhere in your maps. People ask what it was for.
Everything has been written down, in two columns. It is astonishing what was in the second.|The guilds have agreed the price of bread, shoes and the bishop.|You can now own one ten thousandth of a ship, and all of the worry.|The soap has a slogan. The slogan has a following.|You have sold next year’s harvest, next year’s rain, and next year.|The market never closes, on any world. Somewhere it is always a good morning.|The sun has been mortgaged, on excellent terms. It rises as security.|The books are being closed. Would everyone kindly return to where they were at the beginning.
The shadow on the dial has been asked to be more exact.|The almanac has printed tomorrow, with corrections.|It is the same time everywhere, by law. Noon has gone to court over it.|This has happened before. The second time, people brought sandwiches.|You have borrowed ten years from your grandchildren. They have borrowed them back.|The present has been extended, with a gallery and a small café.|You have rolled a star back to its youth. It has made all the same friends.|It is one minute to. It has been one minute to for as long as anybody would like.
`.trim().split('\n').map(l => l.split('|'));
const ageText = c => c.main >= 0 && c.age >= 3 ? VOICES[c.main][c.age - 3] : AGES[c.age].t;
if (typeof module !== 'undefined') module.exports = { taleOf, befits, nextTale, told, bestow, boons, TALLY, cureOf, crisisNow, BLENDS, blends, VOICES, ageText };

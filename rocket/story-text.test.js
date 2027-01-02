// node rocket/story-text.test.js : checks the script, the achievements and that sound is harmless before it is unlocked.
const assert = require('assert'), Story = require('./story.js'), Snd = require('./sound.js');
const lines = (a, name) => { assert(a?.length, 'no lines: ' + name); for (const l of a) { if (typeof l !== 'string' && !l.id) assert(['pell', 'firsts', 'raider', 'bot'].includes(l.who), name); const t = l.t ?? l; assert(t && t.length < 160, `${name}: ${t?.length} letters: ${t}`); } return a.length; };
assert.equal(Story.chapters.length, 17);
Story.chapters.forEach((c, i) => assert(lines(c, 'chapter ' + i) <= 5 && c.length >= 2, 'chapter ' + i));
assert.equal(Story.missions.length, 17); for (const m of Story.missions) assert(m && m.length <= 30, m);
for (const k of ['rescue', 'mast', 'cache', 'camp', 'convoy', 'filters']) lines([Story.side[k].name, Story.side[k].brief, Story.side[k].won], 'side ' + k);
lines(Story.wake, 'wake'); assert.deepEqual(Story.wake.map(w => w.id), ['wake', 'panel', 'wire1', 'wire2', 'wire3', 'short', 'splice', 'breaker', 'hatch', 'garden', 'desert']);
assert.equal(Story.ai.length, 6); Story.ai.forEach((a, i) => lines(a, 'ai ' + i));
for (let i = 0; i < 17; i++) { assert.equal(lines(Story.brief(i, { ai: 0 }), 'short brief ' + i), 1); assert.equal(Story.brief(i, { ai: 1 }), Story.chapters[i]); } assert.deepEqual(Story.brief(17, {}), []);
const { PROGRAMS } = require('./sim.js'); assert.equal(Object.keys(Story.program).join(), PROGRAMS.map(p => p.id).join()); for (const p of PROGRAMS) assert(lines(Story.program[p.id], 'program ' + p.id) <= 3);
const said = JSON.stringify([Story.wake, Story.ai, Story.program, Story.memories, Story.chapters, Story.events, Story.threat, Story.twist, Story.ending(120, {})]);
assert(!/Tansy|scientist/i.test(said), 'the voice is the robot itself'); assert(!/white shell|orange trim|odd hand|chest plate/i.test(said), 'the robot is a bare frame, see blender/reference');
for (const k of ['idle', 'low', 'hot', 'hurt', 'dust', 'fall', 'load', 'fixed', 'wake', 'memory', 'fabricate', 'paint']) lines([Story.bot(k)], 'bot ' + k);
for (let n = 0; n < 12; n++) lines(Story.reboot(n), 'reboot ' + n);
for (const k of ['spot', 'chase', 'hit', 'dead', 'flee', 'idle']) lines([Story.radio(k)], 'radio ' + k);
 assert.equal(Story.memories.length, 8); for (const m of Story.memories) { assert(m.id && m.item); lines(m.lines, 'memory ' + m.id); }
for (const k of ['leak', 'fire', 'scrubber', 'pump', 'blackout', 'podfail', 'blight', 'storm', 'shard', 'knock']) lines([Story.events[k].warn, Story.events[k].fixed, Story.events[k].failed], 'event ' + k);
// people die and arrive, so no line after waking may state how many are left
assert(!/\b(120|119|one hundred and (twenty|nineteen))\b/i.test(JSON.stringify([Story.chapters, Story.threat, Story.twist, Story.side, Story.events])), 'fixed head count');
assert.match(Story.ending(87, {})[0], /^87 /);
for (const id of ['raiders', 'kestrel', 'swarm', 'warden']) for (const k of ['warn', 'won', 'lost']) lines(Story.threat[id][k], id + ' ' + k);
for (const k of 'ABCDE') lines(Story.twist[k], 'twist ' + k);
// the secret must hold: only missions 13 and 16 always come after twist C (see `need` in sim.js)
assert(!/switch off the pods|we built you|refused|"No\.\\?"/i.test(JSON.stringify([Story.wake, Story.ai, Story.program, Story.memories, Story.chapters.filter((_, i) => i !== 13 && i !== 16), Story.events, Story.side])));
// the player is a robot: nobody may tell it to breathe, eat, drink or sleep
assert(!/your (air|breath|lungs|eyes|heart)|go to sleep|breathe (in|small|slowly)|have a glass|you are the scientist/i.test(JSON.stringify([Story.wake, Story.ai, Story.memories, Story.chapters, Story.events, Story.threat, Story.twist])));
assert(/garage/.test(Story.chapters[1].join()) && /fabricator/.test(Story.chapters[1].join()));
assert(!/haze|moss|spore|vine|weeds/i.test(JSON.stringify([Story.chapters, Story.missions, Story.side, Story.events, Story.threat])), 'outside is desert now');
for (const k of 'rip break burn crash hard land crewlost starve record first drone-lost poor salvage weld short exo terraform dock dome ending storm'.split(' ')) assert(Story.react(k), 'no reaction for ' + k);
assert.equal(Story.react('nothing'), '');
for (const n of [0, 1, 60, 120, 126]) lines(Story.ending(n, { day: 40, terra: 60 }), 'ending');
const ids = Story.ACHIEVEMENTS.map(a => a.id); assert.equal(new Set(ids).size, ids.length);
const fresh = { record: 0, cash: 60, people: 120, sci: {}, mats: {}, worlds: {}, rigs: { drone: { board: [{ id: 'x' }] }, rover: {}, exo: null, guide: null }, threat: null, seen: ['home'], jobs: [], jobsDone: 0, rescued: 0, awake: [], done: [], ship: 0, terra: 0, forms: 0, domeUp: false, ended: false, ach: [] };
for (const a of Story.ACHIEVEMENTS) for (const r of [undefined, {}, { kind: 'fly' }, { kind: 'drone' }, { kind: 'ship' }, { kind: 'field' }]) { assert.equal(a.test(fresh, r), false, a.id + ' given to a new player'); assert.doesNotThrow(() => a.test({}, r)); }
const won = (s, r) => Story.ACHIEVEMENTS.filter(a => a.test({ ...fresh, ...s }, r)).map(a => a.id);
assert.deepEqual(won({ record: 2e5 }, { kind: 'fly', home: true, crew: 3, max: 2e5, bodies: [], f: { end: 'land', got: [1, 2], wind: -10, cargo: [] } }), ['pop', 'whole', 'space', 'storm', 'crew']);
assert.deepEqual(won({ rigs: { exo: { board: Array(8).fill(0) } } }, { kind: 'fly', f: { end: 'crash', got: ['cap'] } }), ['wreck', 'bench', 'exo']);
assert.deepEqual(won({ seen: ['home', 'scrap', 'vault'], jobsDone: 5, rescued: 1 }, {}), ['walk', 'odd', 'found']);
assert.deepEqual(won({}, { kind: 'ship', boss: true, rocks: 3 }), ['swarm', 'warden']); assert.deepEqual(won({}, { kind: 'fly', threatWon: 'kestrel' }), ['kestrel']);
for (const k of Object.keys(Snd)) if (typeof Snd[k] === 'function' && !['unlock', 'toggle'].includes(k)) assert.doesNotThrow(() => Snd[k](1, .5), k);
console.log('ok:', Story.chapters.flat().length, 'chapter lines,', ids.length, 'achievements');

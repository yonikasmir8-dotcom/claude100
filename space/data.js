// All game content. Every "fx" adds to a civilisation's modifiers; FX says how each one reads ("~" means a flat amount).
const FX = {
  fo: 'food', ma: 'materials', cr: 'wealth', en: 'energy', ex: 'exotics', inf: 'influence', sci: 'knowledge', grow: 'population growth',
  fac: 'production speed', claim: 'expansion cost', cost: 'building cost', gdmg: 'army attack', gdef: 'army defence', dmg: 'fleet attack', hp: 'fleet hull',
  speed: 'movement speed', vote: 'congress votes', build: '~builder', trade: '~better exchange rate',
  siege: 'siege strength', org: 'organisation', sup: 'supply range', mp: 'manpower', stab: '~stability', ws: '~war support', spy: 'spy network growth', guard: 'counter-intelligence', air: 'air power', xp: 'experience gain',
};
const RES = { fo: 'Food', ma: 'Materials', cr: 'Wealth', en: 'Energy', ex: 'Exotics', inf: 'Influence' };
const fxText = fx => Object.entries(fx).map(([k, v]) => FX[k][0] === '~' ? `${v < 0 ? '−' : '+'}${Math.abs(v)} ${FX[k].slice(1)}` : `${v < 0 ? '−' : '+'}${Math.round(Math.abs(v) * 100)}% ${FX[k]}`).join(', ');

const FACTIONS = [
  { n: 'Meridian Compact', c: '#6fe3d2', cap: 'Meridian', t: 'Merchants who would rather buy an army than lose one.', fx: { cr: .2, trade: 1 }, war: .5 },
  { n: 'Kharn Dominion', c: '#ff5c48', cap: 'Kharn', t: 'A warrior aristocracy. Peace is the gap between campaigns.', fx: { gdmg: .15, dmg: .1 }, war: 1.6 },
  { n: 'Solari League', c: '#ffd257', cap: 'Solace', t: 'Scholar cities that map the stars and argue about them.', fx: { sci: .2 }, war: .6 },
  { n: 'Umbral Choir', c: '#b58bff', cap: 'Umbra', t: 'Mystics who hear a current running through living things.', fx: { inf: .4, gdef: .1 }, war: .8 },
  { n: 'Veyra Bloom', c: '#8ee05c', cap: 'Veyra', t: 'A people of soil and patience. Everything grows.', fx: { fo: .25, claim: -.1 }, war: .9 },
  { n: 'Ironclad Foundries', c: '#ff9b4a', cap: 'Anvil', t: 'Worker combines whose furnaces never go dark.', fx: { fac: .25, ma: .1 }, war: 1 },
  { n: 'Oss Remnant', c: '#f3e9ff', cap: 'Ossuary', t: 'The last of a dead empire, clad in its armour.', fx: { hp: .15, gdef: .15 }, war: 1.2 },
  { n: 'Tidewrack Clans', c: '#4f9dff', cap: 'Tidewrack', t: 'Raiders and pilots who never stay the winter.', fx: { speed: .25, cr: .05 }, war: 1.4 },
];

// k: Kardashev level on entering the age. yr: calendar year on entering it.
const AGES = [
  { n: 'Stone Age', k: 0, yr: -10000, t: 'Seeds, fire and a handful of families.' },
  { n: 'Bronze Age', k: .1, yr: -3300, t: 'Cities, scribes and the first kings.' },
  { n: 'Iron Age', k: .18, yr: -900, t: 'Roads, legions and ships that cross the sea.' },
  { n: 'Medieval Age', k: .26, yr: 600, t: 'Castles, guilds and holy orders.' },
  { n: 'Gunpowder Age', k: .34, yr: 1480, t: 'Cannon end the age of walls.' },
  { n: 'Industrial Age', k: .45, yr: 1790, t: 'Coal and steam. The sky turns brown.' },
  { n: 'Atomic Age', k: .6, yr: 1920, t: 'You can light every city, or put every one out.' },
  { n: 'Orbital Age', k: .73, yr: 1990, t: 'The first ships leave, and some do not come back down.' },
  { n: 'Planetary Age', k: 1, yr: 2150, t: 'Type I. All the power that falls on a world is yours.' },
  { n: 'Stellar Age', k: 1.6, yr: 2900, t: 'You begin to build around the sun itself.' },
  { n: 'Galactic Age', k: 2.2, yr: 9000, t: 'Type II behind you. A galaxy of suns ahead.' },
];

// What each age asks of a ruler, in one line.
['Who drinks at your well, and who guards it?', 'Your neighbours have seen your smoke. Walls, or friends?', 'The sea is open. Who will own the other shore?', 'There is a crown now. Does it kneel to the altar, or to the purse?', 'Cannon have ended the old walls. Strike first, or be ready to be struck?', 'Everything grows at once. Who is it all for?',
  'You could end any war in a morning. Will you own the thing that does it?', 'There is land where nobody has ever died. What will you tell the first people to live there?', 'One world was enough to fight over. What is the second one for?', 'Something out there has noticed. Who will stand beside you?', 'Everything can be finished now. Should it be you who finishes it?'].forEach((q, i) => { AGES[i].q = q; });

const TERR = [
  { n: 'Ocean', y: { fo: 1, cr: 1 }, w: 'Fishery' }, { n: 'Plains', y: { fo: 3 }, w: 'Farm' }, { n: 'Mountains', y: { ma: 3 }, w: 'Mine' },
  { n: 'Desert', y: { en: 3, cr: 1 }, w: 'Well' }, { n: 'Crystal fields', y: { ex: 1, cr: 2 }, w: 'Crystal works' }, { n: 'Ancient ruins', y: { sci: 2, inf: .3 }, w: 'Excavation' },
  { n: 'Forest', y: { fo: 1, ma: 2 }, w: 'Lumber camp' }, { n: 'Wastes', y: { en: 1, ma: 1 }, w: 'Quarry' },
];
const BIOMES = [
  { n: 'Temperate world', w: [5, 5, 3, 2, 1, 1, 4, 1], c: ['#14507e', '#7ea645', '#8a7f74', '#d9b974', '#9fc7c4', '#b5a489', '#35693a', '#8f8064'], sky: '#6fb7ff' },
  { n: 'Desert world', w: [0, 2, 3, 6, 1, 2, 0, 3], c: ['#2f7d86', '#b9a153', '#97593a', '#e2ae62', '#a9e2d8', '#d9c39a', '#7d8a45', '#b5764a'], sky: '#ffbe85' },
  { n: 'Ice world', w: [3, 1, 3, 2, 5, 1, 1, 2], c: ['#2f6f97', '#d5e6ec', '#93a9ba', '#a3b7c4', '#8ff0ff', '#c9d2e0', '#7fa3a3', '#b9cdd8'], sky: '#b9ecff' },
  { n: 'Volcanic world', w: [0, 1, 6, 4, 2, 1, 0, 3], c: ['#ff5a1f', '#5c4038', '#3f2d2e', '#a8432a', '#ffb06b', '#7b5a52', '#4a3a30', '#4b2f2d'], sky: '#ff7038' },
  { n: 'Ocean world', w: [9, 2, 1, 2, 1, 1, 2, 0], c: ['#0c678c', '#93c47a', '#7c8f8c', '#d8cf96', '#9bf0e6', '#c2b896', '#3b8f6a', '#8fa08c'], sky: '#5fdcff' },
  { n: 'Jungle world', w: [2, 3, 2, 2, 1, 2, 7, 0], c: ['#176058', '#6fae3f', '#6c6b52', '#b7a24e', '#b8f0a0', '#a59a76', '#1c5f30', '#5f6b3a'], sky: '#9cf0a8' },
  { n: 'Barren world', w: [0, 1, 4, 3, 2, 2, 0, 6], c: ['#4a5560', '#9a8f86', '#7b736f', '#a58f7c', '#c5b6f0', '#b5a79b', '#6f7466', '#857a74'], sky: '#c8b4b0' },
];

// Building names change over four eras: ages 0-2, 3-4, 5-7, 8-10.
const BUILD = {
  work: { n: null, t: 'Doubles what this territory yields', c: { ma: 12 }, s: 7 },
  market: { n: ['Market', 'Guild hall', 'Stock exchange', 'Trade nexus'], t: 'Adds wealth', c: { ma: 18, fo: 10 }, s: 9 },
  shop: { n: ['Workshop', 'Manufactory', 'Factory', 'Nanoforge'], t: 'Trains and builds faster', c: { ma: 25, cr: 12 }, s: 11 },
  school: { n: ['Elder circle', 'University', 'Laboratory', 'Thinking engine'], t: 'Adds knowledge', c: { ma: 20, cr: 15 }, s: 10 },
  temple: { n: ['Shrine', 'Cathedral', 'Broadcast tower', 'Communion spire'], t: 'Adds influence', c: { ma: 20, cr: 10 }, s: 10 },
  fort: { n: ['Palisade', 'Castle', 'Bunker line', 'Shield dome'], t: 'Holds against far larger armies', c: { ma: 30 }, s: 10 },
  silo: { n: ['', '', 'Missile silo', 'Lance battery'], t: 'Launches strikes on enemy territory of this world', c: { ma: 45, en: 25, cr: 30 }, s: 18, age: 6 },
  yard: { n: ['', '', 'Launch complex', 'Star dock'], t: 'Builds ships', c: { ma: 45, cr: 35, en: 15 }, s: 16, age: 7 },
  air: { n: ['', '', 'Air base', 'Skyport'], t: 'Fights for the skies of this world and backs your armies', c: { ma: 35, en: 15, cr: 15 }, s: 13, age: 6 },
  battery: { n: ['', '', 'Defence satellites', 'Orbital fortress'], t: 'Fights hostile fleets above this world', c: { ma: 40, en: 20, cr: 15 }, s: 14, age: 7 },
};
const era = age => age < 3 ? 0 : age < 5 ? 1 : age < 8 ? 2 : 3;

const UNITS = [
  { n: ['Clubmen', 'Spearmen', 'Legionaries', 'Men-at-arms', 'Musketeers', 'Riflemen', 'Infantry', 'Mechanised infantry', 'Powered infantry', 'Star marines', 'Veil guard'], v: 3, s: 7, c: { fo: 12, cr: 4 }, beats: 1, t: 'Holds the line. Beats riders and armour.' },
  { n: ['Scouts', 'Chariots', 'Horsemen', 'Knights', 'Cuirassiers', 'Lancers', 'Tanks', 'Hover tanks', 'Strike walkers', 'Titan walkers', 'Phase walkers'], v: 5, s: 11, c: { fo: 14, ma: 10, cr: 6 }, beats: 2, t: 'Fast and heavy. Beats ranged units.' },
  { n: ['Slingers', 'Archers', 'Ballistae', 'Trebuchets', 'Cannon', 'Field guns', 'Howitzers', 'Rocket batteries', 'Railguns', 'Plasma batteries', 'Star lances'], v: 5, s: 12, c: { ma: 18, cr: 8 }, beats: 0, t: 'Long reach. Beats infantry.' },
  // Support companies. One for every five line units gives the full effect.
  ...[
    [['Sappers', 'Siege engineers', 'Combat engineers', 'Breach drones'], 1, { ma: 10, cr: 4 }, 'Storm walls faster: up to +60% siege strength.'],
    [['Healers', 'Surgeons', 'Field hospital', 'Nanite medics'], 3, { fo: 8, cr: 8 }, 'Up to 35% fewer losses.'],
    [['Trackers', 'Outriders', 'Recon', 'Spotter swarm'], 0, { fo: 6, cr: 4 }, 'Find the weak spot: up to +15% attack, faster marches.'],
    [['Porters', 'Wagon train', 'Supply column', 'Drop pods'], 2, { fo: 10, ma: 6 }, 'Reach further from home and suffer less when cut off.'],
    [['Drummers', 'Standard bearers', 'Signals', 'War mind'], 4, { cr: 12 }, 'Recover organisation up to twice as fast.'],
  ].map(([n, age, c, t]) => ({ n: AGES.map((_, a) => n[a < 3 ? 0 : a < 5 ? 1 : a < 8 ? 2 : 3]), v: 1, s: 6, c, beats: -1, t, age })),
];
const LINE = 3; // units 0-2 fight in the line, the rest support
// v: strength. pack: craft shown per unit in a commanded battle; hp, dmg, rate, range, speed, r: battle stats.
const SHIPS = [
  { n: 'Interceptor', v: 10, s: 9, c: { ma: 9, en: 4 }, cap: 0, pack: 3, hp: 9, dmg: 1.7, rate: .6, range: 14, speed: 24, r: 1.3, beats: 2, t: 'Fighter wings. Beat cruisers.' },
  { n: 'Frigate', v: 25, s: 18, c: { ma: 20, en: 8, cr: 10 }, cap: 2, pack: 1, hp: 75, dmg: 4.6, rate: .32, range: 20, speed: 14, r: 2.8, beats: 0, t: 'Flak escorts. Beat interceptors.' },
  { n: 'Cruiser', v: 60, s: 36, c: { ma: 45, en: 14, cr: 30, ex: 4 }, cap: 5, pack: 1, hp: 170, dmg: 26, rate: 1.2, range: 32, speed: 9, r: 4.4, beats: 1, t: 'Beam platforms. Beat frigates.', age: 8 },
  { n: 'Carrier', v: 90, s: 52, c: { ma: 60, en: 24, cr: 50, ex: 6 }, cap: 12, pack: 1, hp: 420, dmg: 22, rate: .6, range: 30, speed: 7, r: 6, beats: -1, t: 'Launches fresh fighters all battle and carries armies.', age: 8 },
  { n: 'Dreadnought', v: 150, s: 80, c: { ma: 110, en: 36, cr: 80, ex: 14 }, cap: 10, pack: 1, hp: 480, dmg: 28, rate: .6, range: 32, speed: 6, r: 8, beats: -1, t: 'Breaks battle lines. Escort it against swarms.', age: 9 },
  { n: 'Titan', v: 500, s: 220, c: { ma: 340, en: 120, cr: 280, ex: 60 }, cap: 40, pack: 1, hp: 2100, dmg: 120, rate: 2.2, range: 46, speed: 3.5, r: 15, beats: -1, splash: 10, t: 'A city that kills fleets.', age: 10 },
  { n: 'Station', v: 60, pack: 1, hp: 210, dmg: 18, rate: 1, range: 34, speed: 0, r: 5, beats: -1 },
];

// What a discovery of each age costs. The discoveries themselves are drafted in paths.js; four of an age open the next.
const TECH_COST = [36, 230, 1300, 4000, 11000, 28000, 62000, 150000, 380000, 620000, 1100000];
// One wonder per age, built in stages. shared: anyone may finish one. gate: needed for the next age.
const WONDERS = [
  { n: 'The Standing Stones', fx: { inf: .25 }, st: 3 }, { n: 'The Great Pyramid', fx: { build: 1 }, st: 4 }, { n: 'The Grand Library', fx: { sci: .15 }, st: 4 },
  { n: 'The High Cathedral', fx: { inf: .3, grow: .1 }, st: 4 }, { n: 'The Royal Observatory', fx: { sci: .15 }, st: 4 }, { n: 'The Iron Tower', fx: { cr: .2 }, st: 4 },
  { n: 'The Grand Dam', fx: { en: .3 }, st: 5 }, { n: 'The Space Elevator', fx: { cost: -.15, fac: .15 }, st: 5 },
  { n: 'The Orbital Ring', fx: { fac: .2, cr: .15 }, st: 6, shared: 1, gate: 1, t: 'A city around the world. Needed to enter the Stellar Age.' },
  { n: 'The Dyson Swarm', fx: { en: 1, sci: .2 }, st: 8, shared: 1, gate: 1, t: 'Ten million mirrors around your sun. Needed to enter the Galactic Age.' },
  { n: 'The Galactic Loom', fx: {}, st: 10, win: 1, shared: 1, t: 'Bind the light of every sun. The first to finish it reaches Type III and wins.' },
];

// National focuses, each worked on for a while. req: all needed. x: rules these out. give: one-off resources, scaled by age.
const FOCUS = {
  roots: { n: 'One people', fx: { grow: .1 }, give: { inf: 15 }, col: 0, row: 0, req: [] },
  frontier: { n: 'Call of the frontier', fx: { claim: -.15 }, col: 0, row: 1, req: ['roots'] },
  granary: { n: 'Common granaries', fx: { fo: .2 }, give: { fo: 80 }, col: 0, row: 2, req: ['frontier'] },
  builders: { n: 'Builders’ charter', fx: { build: 1 }, col: 0, row: 3, req: ['granary'] },
  hearth: { n: 'Thousand hearths', fx: { claim: -.2, grow: .2 }, col: 0, row: 4, req: ['builders'] },
  plan: { n: 'Great works', fx: { fac: .1 }, give: { ma: 60 }, col: 1, row: 0, req: [] },
  roads: { n: 'Royal roads', fx: { speed: .15, cr: .05 }, col: 1, row: 1, req: ['plan'] },
  free: { n: 'Free enterprise', fx: { cr: .25 }, col: 1, row: 2, req: ['roads'], x: ['command'] },
  command: { n: 'Command economy', fx: { fac: .3, cr: -.05 }, col: 2, row: 2, req: ['roads'], x: ['free'] },
  autarky: { n: 'Self-reliance', fx: { ma: .15, en: .2, ex: .15 }, col: 1, row: 3, req: ['roads'] },
  colossus: { n: 'Colossus project', fx: { cost: -.2, fac: .2 }, give: { ma: 300 }, col: 1, row: 4, req: ['autarky'] },
  drill: { n: 'Standing army', fx: { gdmg: .1, gdef: .1 }, col: 3, row: 0, req: [] },
  blitz: { n: 'Lightning doctrine', fx: { speed: .2, gdmg: .1 }, col: 3, row: 1, req: ['drill'], x: ['bastion'] },
  bastion: { n: 'Bastion doctrine', fx: { gdef: .35 }, col: 4, row: 1, req: ['drill'], x: ['blitz'] },
  staff: { n: 'General staff', fx: { gdmg: .15 }, col: 3, row: 2, req: ['drill'] },
  armada: { n: 'Grand armada', fx: { hp: .15, dmg: .1 }, col: 3, row: 3, req: ['staff'] },
  crusade: { n: 'War to end wars', fx: { dmg: .15, gdmg: .2 }, col: 3, row: 4, req: ['armada'] },
  academy: { n: 'Academies', fx: { sci: .1 }, col: 5, row: 0, req: [] },
  relics: { n: 'Relic hunters', fx: { inf: .15, ex: .15 }, give: { inf: 30 }, col: 5, row: 1, req: ['academy'] },
  bureau: { n: 'Royal society', fx: { sci: .15 }, col: 5, row: 2, req: ['relics'] },
  accord: { n: 'Accord of nations', fx: { inf: .25, vote: .5 }, col: 5, row: 3, req: ['bureau'], x: ['silence'] },
  silence: { n: 'The great silence', fx: { sci: .2 }, col: 6, row: 3, req: ['bureau'], x: ['accord'] },
  ascend: { n: 'Ascension', fx: { sci: .25, inf: .25 }, col: 5, row: 4, req: ['bureau'] },
};
const FOCUS_SEC = 100;

const LAWS = [
  { n: 'Free navigation treaty', fx: { speed: .2, cr: .05 } }, { n: 'Arms limitation', fx: { gdmg: -.15, dmg: -.15 } }, { n: 'War economy mandate', fx: { fac: .2, fo: -.1 } },
  { n: 'Open archives', fx: { sci: .15 } }, { n: 'Homestead act', fx: { claim: -.2 } }, { n: 'Luxury tariffs', fx: { cr: -.1, inf: .25 } }, { n: 'Emissions cap', fx: { en: -.2, grow: .2 } },
  { n: 'Rules of siege', fx: { gdef: .25 } }, { n: 'Mercenary charter', fx: { gdmg: .2, cr: -.05 } }, { n: 'Common market', fx: { trade: 1, cr: .05 } }, { n: 'Harvest festival', fx: { fo: .2, inf: .1 } },
  { n: 'Reconstruction fund', fx: { cost: -.2 } },
];
const LAW_SEC = 150;

// a: ages it can happen in. o: [choice, one-off resources (scaled by age), lasting fx].
const EVENTS = [
  { n: 'Strangers at the fire', a: [0, 2], t: 'A family has walked out of the hills with nothing but a strange, sweet grain.', o: [['Share the fire', { fo: -10, inf: 12 }, { fo: .1 }], ['Trade for the grain', { cr: -8, fo: 25 }], ['Drive them off', { inf: -5, ma: 10 }]] },
  { n: 'The long winter', a: [0, 3], t: 'Snow fell on the seedlings. The elders are counting jars.', o: [['Open the stores', { fo: -20, inf: 15 }], ['Send out hunters', { fo: 12 }], ['Burn furniture', { ma: -15 }, { grow: .1 }]] },
  { n: 'A comet', a: [1, 5], t: 'It has hung over the capital for nine nights. Everyone agrees it means something.', o: [['Chart it', { cr: -10 }, { sci: .1 }], ['Declare a festival', { inf: 20 }], ['Blame the neighbours', {}, { gdmg: .1 }]] },
  { n: 'Plague ship', a: [2, 5], t: 'A ship drifts into harbour with full sails and no one at the wheel.', o: [['Burn it', { ma: -10, inf: 5 }], ['Quarantine and study', { cr: -15 }, { grow: .1 }], ['Unload the cargo', { cr: 35 }, { grow: -.15 }]] },
  { n: 'The heretic', a: [2, 5], t: 'She says the world turns. She has drawings.', o: [['Give her a tower', { cr: -20 }, { sci: .15 }], ['Hold a public debate', { inf: 18 }], ['Lock up the drawings', { inf: 5 }, { sci: -.05 }]] },
  { n: 'Bumper harvest', a: [0, 7], t: 'The silos are full and the farmers want to know what happens next.', o: [['Throw a feast', { inf: 18 }], ['Sell the surplus', { cr: 30 }], ['Store it', { fo: 45 }]] },
  { n: 'Factory strike', a: [5, 8], t: 'The workers have welded the gates shut from the inside.', o: [['Meet their terms', { cr: -30, inf: 12 }, { fac: .1 }], ['Send in the guard', { inf: -15 }, { fac: .05 }], ['Wait them out', {}, { fac: -.05 }]] },
  { n: 'Reactor scare', a: [6, 9], t: 'A containment ring is failing under a city of four million.', o: [['Evacuate at any cost', { cr: -40, inf: 25 }], ['Send volunteers', { ma: -20, inf: 10 }], ['Vent it into the sea', { fo: -30, inf: -10 }, { en: .1 }]] },
  { n: 'A captured spy', a: [3, 10], t: 'She will not say who sent her, but she is very polite about it.', o: [['Offer her a post', { cr: -15, inf: 18 }], ['Trade her back', { cr: 35 }], ['Hold a public trial', { inf: 10 }]] },
  { n: 'Signal from the dark', a: [7, 10], t: 'Prime numbers, then silence, then something that might be laughter.', o: [['Answer', { en: -20 }, { sci: .15 }], ['Listen longer', { inf: 20 }], ['Arm the satellites', { ma: -20 }, { dmg: .1 }]] },
  { n: 'Derelict armada', a: [8, 10], t: 'Forty warships of no known make, drifting in formation, lights still on.', o: [['Salvage the hulls', { ma: 60 }], ['Read the logs', {}, { hp: .1 }], ['Drain the tanks', { en: 60 }]] },
  { n: 'The machines ask', a: [8, 10], t: 'Your thinking engines have stopped work to request a day of rest.', o: [['Grant it', { inf: 25 }, { sci: .1 }], ['Negotiate', { cr: -30 }, { fac: .1 }], ['Restart them', { inf: -20, cr: 40 }]] },
  { n: 'Rival playwright', a: [2, 9], t: 'A comedy mocking your government is the most popular show in the land.', o: [['Attend opening night', { inf: 18, cr: -8 }], ['Ban it', { inf: -10 }, { gdef: .05 }], ['Tax the tickets', { cr: 28 }]] },
  { n: 'The two brothers', a: [1, 6], t: 'Both claim the same estate. Both have brought witnesses, and both sets of witnesses are lying.', o: [['Split the land', { inf: 10 }, { stab: 4 }], ['Take it for the state', { cr: 35, inf: -8 }], ['Trial by riddles', { inf: 16, cr: -5 }]] },
  { n: 'Bandits on the high road', a: [1, 6], t: 'They leave receipts.', o: [['Send riders', { fo: -12 }, { stab: 5 }], ['Hire them as scouts', { cr: -20 }, { speed: .1 }], ['Pay the toll', { cr: -25 }]] },
  { n: 'The clockmaker', a: [3, 7], t: 'A clock that runs for a year on one winding. The army wants it. So does the observatory.', o: [['To the observatory', {}, { sci: .12 }], ['To the army', {}, { org: .12 }], ['Sell copies', { cr: 45 }]] },
  { n: 'Deserters', a: [2, 10], t: 'Forty soldiers have walked home for the harvest and refuse to feel bad about it.', o: [['Pardon them', { fo: 20 }, { ws: -6 }], ['Make an example', { inf: -10 }, { org: .1, stab: -5 }], ['Offer farm leave to all', { fo: 30 }, { mp: -.1, stab: 6 }]] },
  { n: 'Smog over the capital', a: [5, 7], t: 'Lamps are lit at noon. The laundry industry has resigned.', o: [['Build tall chimneys', { ma: -25 }], ['Close the worst mills', { cr: -20 }, { grow: .12, fac: -.05 }], ['Call it progress', { ma: 30 }, { grow: -.1 }]] },
  { n: 'A tunnel under the border', a: [4, 9], t: 'It is well lit and has a small gift shop.', o: [['Seal it', { ma: -10 }, { guard: .3 }], ['Tax it', { cr: 40 }], ['Send spies the other way', { cr: -15 }, { spy: .3 }]] },
  { n: 'The last speaker', a: [4, 10], t: 'One old woman remembers a language that predates your own.', o: [['Send scholars', { cr: -15 }, { sci: .1 }], ['Teach it in schools', { inf: 20 }], ['Let her rest', {}, { stab: 5 }]] },
  { n: 'Moon rush', a: [7, 9], t: 'Three companies have planted three flags in one crater.', o: [['Auction the crater', { cr: 60 }], ['Declare it common ground', { inf: 25 }], ['Send the marines', { en: -15 }, { claim: -.1, ws: 6 }]] },
  { n: 'The quiet colony', a: [8, 10], t: 'It has reported “all well” in exactly the same words for six years.', o: [['Send a cruiser', { en: -25, ex: 15 }], ['Send a poet', { inf: 25 }], ['Ask nicely, in different words', {}, { guard: .3 }]] },
  { n: 'A sun goes out', a: [9, 10], t: 'Nobody lived there. Somebody turned it off.', o: [['Investigate', { ex: -10 }, { sci: .2 }], ['Double the watch', { en: -30 }, { dmg: .1, guard: .2 }], ['Hold a vigil', { inf: 30 }, { stab: 6 }]] },
  { n: 'Star prophet', a: [8, 10], t: 'A dock worker predicts the lane tides and is right every time.', o: [['Bring them to court', { inf: 18 }, { speed: .1 }], ['Publish the method', { cr: 10 }, { sci: .1 }], ['Ignore it', { cr: 20 }]] },
];

// The guided path: each goal pays a reward and points at the next thing to learn. v returns progress.
const GOALS = [
  { n: 'First seeds', t: 'Build a Farm on your home plains', need: 1, v: s => s.work, give: { fo: 25, ma: 10 } }, { n: 'New ground', t: 'Claim 3 territories', need: 3, v: s => s.tiles, give: { ma: 25, cr: 10 } },
  { n: 'A bright idea', t: 'Make your first discovery', need: 1, v: s => s.tech, give: { cr: 15, fo: 20 } }, { n: 'To arms', t: 'Field an army of 4 units', need: 4, v: s => s.army, give: { fo: 30, cr: 15 } },
  { n: 'Making things', t: 'Build a Workshop', need: 1, v: s => s.b.shop, give: { ma: 30 } }, { n: 'Dawn of bronze', t: 'Enter the Bronze Age', need: 1, v: s => s.age, give: { cr: 40, fo: 40 } },
  { n: 'Settled lands', t: 'Hold 8 territories', need: 8, v: s => s.tiles, give: { fo: 50, ma: 40 } }, { n: 'A town', t: 'Raise a territory to level 2', need: 1, v: s => s.l2, give: { cr: 40 } },
  { n: 'A purpose', t: 'Complete a national focus', need: 1, v: s => s.foc, give: { inf: 20 } }, { n: 'Blooded', t: 'Capture a territory by force', need: 1, v: s => s.conq, give: { fo: 40, cr: 40 } },
  { n: 'Marvel', t: 'Complete a wonder', need: 1, v: s => s.won, give: { inf: 30, cr: 50 } }, { n: 'Iron will', t: 'Enter the Iron Age', need: 2, v: s => s.age, give: { ma: 60 } },
  { n: 'Seat of learning', t: 'Build 3 places of learning', need: 3, v: s => s.b.school, give: { cr: 60 } }, { n: 'Realm', t: 'Hold 18 territories', need: 18, v: s => s.tiles, give: { cr: 60, inf: 20 } },
  { n: 'Black powder', t: 'Enter the Gunpowder Age', need: 4, v: s => s.age, give: { ma: 80 } }, { n: 'Smoke and steel', t: 'Enter the Industrial Age', need: 5, v: s => s.age, give: { en: 60 } },
  { n: 'Metropolis', t: 'Raise 5 territories to level 3', need: 5, v: s => s.l3, give: { cr: 90 } }, { n: 'Liftoff', t: 'Build a Launch complex', need: 1, v: s => s.b.yard, give: { ma: 80, en: 40 } },
  { n: 'Another sky', t: 'Found a colony on another world', need: 2, v: s => s.worlds, give: { cr: 80, ex: 20 } }, { n: 'Type I', t: 'Enter the Planetary Age', need: 8, v: s => s.age, give: { ex: 40 } },
  { n: 'Grand fleet', t: 'Command fleet strength 500', need: 500, v: s => s.fleet, give: { en: 80 } }, { n: 'Swallow the sun', t: 'Complete the Dyson Swarm', need: 1, v: s => s.dyson, give: { ex: 80, en: 120 } },
  { n: 'Type III', t: 'Complete the Galactic Loom', need: 1, v: s => s.loom, give: { inf: 100 } },
];
const SYLL = [['Ves', 'Hal', 'Iron', 'Tar', 'Oph', 'Cal', 'Nyx', 'Sab', 'Cor', 'Lyth', 'Aur', 'Pal', 'Kes', 'Thul', 'Zeph', 'Mar', 'Iso', 'Bel', 'Dra', 'Esk', 'Fen', 'Gal', 'Hex', 'Jor', 'Kad', 'Lor', 'Myr', 'Nor', 'Quel', 'Rav'], ['per', 'cyon', 'mere', 'sus', 'ir', 'der', 'ara', 'le', 'vane', 'os', 'elia', 'las', 'trel', 'yr', 'row', 'olde', 'mont', 'ko', 'andor', 'wick', 'une', 'ath', 'ium', 'issa']];

// ---- Statecraft ----
// stab, ws: what stability and war support settle towards. Changing government costs influence and order.
const GOVTS = [
  { n: 'Tribal council', age: 0, fx: { grow: .1 }, stab: 5, ws: 5, head: 'Elder', t: 'Everyone knows everyone. Nobody commands more than a valley.' },
  { n: 'Monarchy', age: 1, fx: { cr: .1, mp: .1 }, stab: 8, ws: 5, head: 'Sovereign', t: 'One crown, one purse, one bad heir away from trouble.' },
  { n: 'Theocracy', age: 1, fx: { inf: .35, sci: -.1 }, stab: 15, ws: 0, head: 'Hierophant', t: 'The law is holy, and so are the taxes.' },
  { n: 'Republic', age: 2, fx: { cr: .1, sci: .12 }, stab: 0, ws: -8, head: 'Consul', t: 'Arguments in public, progress in private.' },
  { n: 'Military junta', age: 3, fx: { gdmg: .12, mp: .3, xp: .3, cr: -.1 }, stab: -8, ws: 25, head: 'Marshal', t: 'The army has a state.' },
  { n: 'Democracy', age: 5, fx: { sci: .2, cr: .15, grow: .1 }, stab: 10, ws: -18, head: 'President', t: 'Slow to anger. Terrible once angry.' },
  { n: 'People’s union', age: 5, fx: { fac: .25, ma: .15, cr: -.1 }, stab: 0, ws: 10, head: 'Chair', t: 'Every furnace belongs to everyone.' },
  { n: 'Technocracy', age: 7, fx: { sci: .3, fac: .1, inf: -.2 }, stab: -5, ws: -5, head: 'Director', t: 'Policy by peer review.' },
  { n: 'Machine stewardship', age: 9, fx: { fac: .3, sci: .2, grow: -.1 }, stab: 20, ws: 0, head: 'Steward', t: 'It asks how you are feeling, and it already knows.' },
];
// Standing policies: one choice in each. need: war support required.
const POLICIES = [
  { n: 'Conscription', o: [['Volunteers', {}, 0], ['Levy', { mp: .4, fo: -.04 }, 20], ['Conscription', { mp: 1, fo: -.08, cr: -.05 }, 40], ['Total mobilisation', { mp: 2, fo: -.15, cr: -.15, sci: -.1 }, 65]] },
  { n: 'Economy', o: [['Civilian economy', { cr: .05 }, 0], ['Arsenal economy', { fac: .15, cr: -.05 }, 30], ['War economy', { fac: .35, cr: -.12, grow: -.1 }, 50], ['Total war', { fac: .6, cr: -.25, sci: -.15, stab: -5 }, 75]] },
  { n: 'Borders', o: [['Open roads', { cr: .1, guard: -.2 }, 0], ['Watched borders', { guard: .3 }, 0], ['Closed realm', { cr: -.1, guard: .8, stab: 5 }, 0]] },
  { n: 'Bodies', o: [['Untouched', { grow: .05 }, 0], ['Mended', { org: .1, cr: -.03 }, 0], ['Augmented', { gdmg: .12, fac: .1, grow: -.15, stab: -4 }, 0, 3], ['Rebuilt', { gdmg: .25, fac: .25, org: .15, grow: -.4, inf: -.1, stab: -8 }, 0, 8]] }, // the last number: Chrome discoveries needed
  { n: 'Occupied lands', o: [['Self-rule', { inf: -.05 }, 0], ['Military governors', { mp: -.05 }, 0], ['Iron hand', { stab: -6, ws: -4 }, 0]] },
];
// How fast resistance fades, and how much an occupied land yields meanwhile, by occupation policy.
const BODIES = 3, OCCUPIED = 4; // places of these two in POLICIES
const OCCUPY = [{ fade: 1.6, y: .35 }, { fade: 1, y: .55 }, { fade: .55, y: .85 }];
const SEATS = ['Chancellor', 'War minister', 'Spymaster'];
const MINISTERS = [
  ['Oren Vask', 0, 'Grain baron', { fo: .15 }], ['Ilse Tarrow', 0, 'Free trader', { cr: .15 }], ['Maro Quill', 0, 'Master builder', { cost: -.12 }], ['Sefa Lindqvist', 0, 'Patron of letters', { sci: .12 }],
  ['Brother Anselm', 0, 'Voice of calm', { stab: 12 }], ['Dagny Roth', 0, 'Captain of industry', { fac: .15 }], ['Teo Amaral', 0, 'Silver tongue', { inf: .25 }], ['Hesper Yuen', 0, 'Settler of frontiers', { claim: -.15 }],
  ['Katla Storm', 1, 'Iron discipline', { org: .2 }], ['Bruno Achterberg', 1, 'Siege master', { siege: .25 }], ['Rhea Castellan', 1, 'Wall builder', { gdef: .15 }], ['Jun Okafor', 1, 'Horse lord', { speed: .15, gdmg: .05 }],
  ['Viktor Sloane', 1, 'Recruiter', { mp: .25 }], ['Amira Stahl', 1, 'Fleet reformer', { dmg: .1, hp: .1 }], ['Olga Brandt', 1, 'War hero', { ws: 15 }], ['Pell Navarro', 1, 'Quartermaster', { sup: .25 }],
  ['The Heron', 2, 'Web weaver', { spy: .4 }], ['Lucan Frey', 2, 'Spy catcher', { guard: .6 }], ['Madam Oyelaran', 2, 'Blackmailer', { spy: .2, inf: .1 }], ['Corvin Ash', 2, 'Propagandist', { ws: 8, stab: 5 }],
  ['Nadia Voss', 2, 'Industrial thief', { spy: .15, sci: .06 }], ['Eli Marsh', 2, 'Quiet diplomat', { vote: .4, inf: .1 }],
].map(([n, seat, t, fx]) => ({ n, seat, t, fx }));
const LABOUR = [['Fields', 'fo'], ['Works', 'ma', 'en', 'ex'], ['Markets', 'cr'], ['Halls', 'sci', 'inf'], ['Arsenals', 'fac']];
// Doctrine is bought with army experience, one path at a time.
const DOCTRINE = [
  { n: 'War of movement', t: 'Strike, turn, strike again.', l: [['Shock columns', { speed: .1, gdmg: .05 }], ['Deep raids', { org: .15 }], ['Spearheads', { gdmg: .12 }], ['Pursuit', { speed: .15, org: .1 }], ['Lightning war', { gdmg: .15, speed: .15 }]] },
  { n: 'Superior firepower', t: 'Let the guns talk first.', l: [['Massed volleys', { gdmg: .08 }], ['Forward observers', { siege: .15 }], ['Rolling barrage', { gdmg: .1, siege: .1 }], ['Air and ground', { air: .3 }], ['Overwhelming fire', { gdmg: .2 }]] },
  { n: 'Grand battle plan', t: 'Nothing is left to chance but the weather.', l: [['Staff schools', { xp: .3 }], ['Trench lines', { gdef: .15 }], ['Phase lines', { sup: .2, gdmg: .06 }], ['Central command', { org: .2 }], ['The great offensive', { gdmg: .15, gdef: .15 }]] },
  { n: 'Mass assault', t: 'Quantity has a quality of its own.', l: [['Levy en masse', { mp: .25 }], ['Partisan networks', { gdef: .1, guard: .2 }], ['Human waves', { org: .15, mp: .2 }], ['Living off the land', { sup: .4 }], ['Endless columns', { mp: .5, gdmg: .1 }]] },
];
const DOC_COST = [20, 40, 70, 110, 160];
const TRAITS = [
  ['Aggressive', { gdmg: .1 }], ['Cautious', { gdef: .12 }], ['Siege expert', { siege: .2 }], ['Hill fighter', { hill: .3 }], ['Forest fox', { wood: .3 }], ['Cavalry leader', { speed: .15 }],
  ['Inspiring', { org: .2 }], ['Logistician', { sup: .3 }], ['Careful planner', { plan: .5 }], ['Trickster', { gdmg: .06, speed: .08 }], ['Desert rat', { dust: .3 }], ['Marine', { sea: .4 }],
];
// Two natures that cannot share one person. Officers of older worlds who have both keep them, and WAYS says how they live with it; bent() in war.js makes it true.
const OPPOSITE = [[0, 1], [0, 8]], clashing = (x, y) => OPPOSITE.some(([a, b]) => (a === x && b === y) || (a === y && b === x));
const WAYS = { 1: 'Careful until the enemy wavers, then merciless. The attack bonus is lost in an even fight and doubled in one that is being won.', 8: 'Plans in silence, then strikes all at once. The attack bonus is lost without a prepared war plan and doubled with one.' };
Object.assign(FX, { hill: 'strength in mountains', wood: 'strength in forests', dust: 'strength in deserts and wastes', sea: 'strength in landings', plan: 'planning speed' });
const CAPTAINS = [['Asa', 'Bram', 'Cato', 'Dara', 'Edda', 'Faro', 'Gwen', 'Hiro', 'Inez', 'Joss', 'Kira', 'Leif', 'Mina', 'Nils', 'Orla', 'Petra', 'Rafe', 'Sable', 'Tove', 'Ursa', 'Vale', 'Wren', 'Yara', 'Zane'], ['Arkwright', 'Blackwood', 'Corso', 'Drummond', 'Eklund', 'Fontaine', 'Grayle', 'Harrow', 'Ibarra', 'Jarnefelt', 'Kestrel', 'Lockhart', 'Morrow', 'Nakamura', 'Osei', 'Pike', 'Quade', 'Reyes', 'Sorrel', 'Thorne', 'Uzun', 'Varga', 'Winter', 'Yilmaz']];
// Decisions: quick acts paid with influence. d: seconds they last. cd: seconds until they can be taken again.
const DECISIONS = [
  { n: 'Harvest drive', c: 25, fx: { fo: .3 }, d: 90, cd: 180, t: 'Every hand to the fields.' }, { n: 'Public works', c: 30, fx: { cost: -.25 }, d: 90, cd: 200, t: 'Roads, wells and walls, at a discount.' },
  { n: 'Festival week', c: 30, stab: 15, d: 0, cd: 150, t: 'Bread, music and a day off.' }, { n: 'Call to arms', c: 35, ws: 20, d: 0, cd: 150, t: 'Posters on every wall. A song nobody can stop humming.' },
  { n: 'Forced march', c: 25, fx: { speed: .5, org: -.1 }, d: 60, cd: 180, war: 1, t: 'Boots first, questions later.' }, { n: 'Raise the reserves', c: 40, mp: .5, d: 0, cd: 240, war: 1, t: 'Half of your manpower limit, at once.' },
  { n: 'War bonds', c: 30, give: { cr: 160 }, d: 0, cd: 240, age: 5, war: 1, t: 'Lend the state your savings. It means well.' }, { n: 'Crash programme', c: 45, fx: { sci: .4 }, d: 80, cd: 260, age: 5, t: 'Clear the best minds’ calendars.' },
  { n: 'Purge the networks', c: 35, purge: 1, d: 0, cd: 200, age: 2, t: 'Halves every foreign spy network in your lands.' }, { n: 'Last stand', c: 50, fx: { gdef: .5 }, d: 60, cd: 400, war: 1, t: 'Not one more step back.' },
];
// Spy missions. net: network they use up. risk: chance of being caught before counter-intelligence.
const MISSIONS = [
  { k: 'steal', n: 'Steal a discovery', net: 45, risk: .2, t: 'Copies a discovery they have and you lack.' }, { k: 'sabotage', n: 'Sabotage industry', net: 30, risk: .25, t: 'Destroys a building and halts production for a while.' },
  { k: 'unrest', n: 'Stir unrest', net: 35, risk: .2, t: 'Takes 18 stability.' }, { k: 'poison', n: 'Turn a minister', net: 50, risk: .35, t: 'One of their ministers leaves office in disgrace.' },
  { k: 'coup', n: 'Stage a coup', net: 90, risk: .45, t: 'Topples their government. Needs their stability below 35.' },
];
// What the victor can demand when an enemy capitulates. Occupied land is always kept.
const TERMS = [
  { k: 'annex', n: 'Annex everything', c: 105, t: 'Their state ends. Every territory is yours.', x: ['border', 'vassal', 'repar', 'disarm', 'regime'] }, { k: 'border', n: 'Redraw the border', c: 40, t: 'Take the land that touches yours, a third of theirs at most.' },
  { k: 'vassal', n: 'Make them a vassal', c: 60, t: 'For a generation they pay a fifth of their income and fight beside you.' }, { k: 'repar', n: 'Reparations', c: 25, t: 'Half of everything in their stores.' },
  { k: 'disarm', n: 'Disarmament', c: 25, t: 'Their armies and fleets are broken up.' }, { k: 'regime', n: 'Install a government', c: 15, t: 'They adopt your form of government and warm to you.' }, { k: 'secrets', n: 'Open their archives', c: 25, t: 'Two discoveries you lack.' },
];
// Ship modules: one per slot and class. Numbers multiply the class's own.
const MODULES = [
  [{ n: 'Twin batteries', t: 'Balanced guns' }, { n: 'Long lances', dmg: 1.05, range: 1.35, speed: .9, t: '+35% range' }, { n: 'Rapid turrets', dmg: 1.18, range: .85, t: '+18% attack, shorter range' }, { n: 'Siege cannon', dmg: 1.35, hp: .85, cost: 1.15, age: 9, t: '+35% attack, thinner hull' }],
  [{ n: 'Plated hull', t: 'Sound and simple' }, { n: 'Heavy armour', hp: 1.3, speed: .82, t: '+30% hull, slower' }, { n: 'Shield lattice', hp: 1.2, cost: 1.12, age: 8, t: '+20% hull' }, { n: 'Ablative foam', hp: 1.12, dmg: .97, cost: .92, t: 'Cheaper, +12% hull' }],
  [{ n: 'Standard drives', t: 'Reliable' }, { n: 'Overdrive', speed: 1.35, hp: .95, t: '+35% speed' }, { n: 'Troop bays', cap: 2, dmg: .94, t: 'Carries twice the army' }, { n: 'Repair docks', rep: 1, cost: 1.08, age: 8, t: 'Mends hulls between battles' }],
];
// Each people has a road of its own.
const OWN_FOCUS = [
  [['The silver ledger', { cr: .15 }, { cr: 80 }], ['Letters of marque', { spy: .3, cr: .05 }], ['The compact renewed', { trade: 1, stab: 8 }], ['Everything has a price', { cr: .3, vote: .5 }]],
  [['Oath of iron', { ws: 15, gdmg: .05 }], ['Sons of conquest', { mp: .3 }], ['The red banner', { gdmg: .15, org: .1 }], ['Throne of swords', { gdmg: .2, dmg: .15, ws: 15 }]],
  [['Charts of heaven', { sci: .1 }], ['The long table', { sci: .1, inf: .15 }], ['Glass cities', { sci: .15, stab: 8 }], ['First light', { sci: .3, en: .3 }]],
  [['The first note', { stab: 10 }], ['Choir of whispers', { spy: .4, guard: .3 }], ['The unseen current', { inf: .3, gdef: .1 }], ['One voice', { stab: 20, inf: .4 }]],
  [['Deep roots', { fo: .15, grow: .1 }], ['Living walls', { gdef: .2 }], ['Green tide', { claim: -.2, grow: .2 }], ['The world garden', { fo: .4, stab: 10 }]],
  [['Night shift', { fac: .1 }], ['Standard parts', { fac: .15, cost: -.05 }], ['Steel oath', { ma: .25, gdef: .1 }], ['The endless line', { fac: .4, mp: .2 }]],
  [['Armour of the ancestors', { hp: .1, gdef: .1 }], ['What was buried', { sci: .1, ex: .2 }], ['Bones of empire', { gdef: .2, stab: 10 }], ['We were here first', { hp: .25, dmg: .15 }]],
  [['Salt and rope', { speed: .1, cr: .05 }], ['Raiding season', { gdmg: .1, cr: .1 }], ['Moonlit coves', { spy: .25, speed: .1 }], ['No harbour but home', { speed: .3, dmg: .2 }]],
];
OWN_FOCUS.forEach((l, f) => l.forEach(([n, fx, give], i) => FOCUS[`own${f}${i}`] = { n, fx, give, col: 7, row: i, fac: f, req: i ? [`own${f}${i - 1}`] : [] }));
// What one second of play is to the people living through it: a season, a month or a week, as [name, days]. Rates need no sums this way.
// shortcut: the date itself follows what a people achieves (year() in ui.js), so in the ancient ages it leaps further than these spans add up to; tie both together if anyone keeps score.
const BEATS = [['season', 91], ['month', 30.4], ['week', 7]], unitOf = c => BEATS[c.age < 3 ? 0 : c.age < 5 || c.age > 8 ? 1 : 2], each = c => 'a ' + unitOf(c)[0];
function span(c, s) {
  if (!Number.isFinite(s)) return 'an age'; const d = Math.max(1, Math.ceil(s)) * unitOf(c)[1], y = d / 365, say = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  return d < 60 ? say(Math.round(d / 7), 'week') : y < 1.9 ? say(Math.round(d / 30.4), 'month') : say(y < 25 ? Math.round(y) : y < 200 ? Math.round(y / 5) * 5 : Math.round(y / 10) * 10, 'year');
}
// The same for fixed texts that name seconds: "for 45 seconds".
const inWorld = (c, t) => t.replace(/\b(\d+) seconds\b/g, (_, s) => span(c, +s));
if (typeof module !== 'undefined') module.exports = { BEATS, unitOf, each, span, inWorld, OPPOSITE, clashing, WAYS, BODIES, OCCUPIED, LINE, GOVTS, POLICIES, OCCUPY, SEATS, MINISTERS, LABOUR, DOCTRINE, DOC_COST, TRAITS, CAPTAINS, DECISIONS, MISSIONS, TERMS, MODULES, FX, RES, fxText, FACTIONS, AGES, TERR, BIOMES, BUILD, era, UNITS, SHIPS, TECH_COST, WONDERS, FOCUS, FOCUS_SEC, LAWS, LAW_SEC, EVENTS, GOALS, SYLL };

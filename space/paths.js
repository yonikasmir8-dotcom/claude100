// What makes every game different: seven paths of advancement, drafted discoveries, powers, elements, origins, relics and world laws.
if (typeof module !== 'undefined') Object.assign(globalThis, require('./data.js'));
RES.ae = 'Aether'; Object.assign(FX, { ae: 'aether', pow: 'power of spells' });

// fx: what discoveries of this path improve. units: names for the three line kinds in four eras. ages: this path's own names for ages 3-10.
// great: the three great works that carry it from Type I to Type III.
const PATHS = [
  { n: 'Forge', c: '#ff9b4a', t: 'Steel, steam and fire. The world is a workshop.', fx: ['ma', 'fac', 'gdmg', 'siege', 'hp', 'cost'],
    ages: ['Age of Bellows', 'Age of Cannon', 'Age of Steam', 'Age of Engines', 'Age of Rockets', 'Age of Foundries', 'Age of Hammered Suns', 'Age of the Great Machine'],
    units: [['Hammermen', 'Iron guard', 'Steam infantry', 'Exo troopers'], ['Ox chariots', 'Plated knights', 'Land dreadnoughts', 'Siege striders'], ['Fire pots', 'Great bombards', 'Rail cannon', 'Mass drivers']],
    great: ['The Orbital Ring', 'The Dyson Swarm', 'The Galactic Loom'] },
  { n: 'Arcana', c: '#7fb4ff', t: 'Runes, ley lines and words that change things.', fx: ['ae', 'sci', 'pow', 'siege', 'dmg', 'claim'],
    ages: ['Age of Runes', 'Age of Towers', 'Age of Bound Spirits', 'Age of Wild Magic', 'Age of Skyholds', 'Age of the Ley Crown', 'Age of Captive Stars', 'Age of the Final Word'],
    units: [['Hedge wardens', 'Runeguard', 'Spellbound', 'Archons'], ['Elk riders', 'Gryphon knights', 'Clay golems', 'Star colossi'], ['Hex casters', 'Storm callers', 'Battlemages', 'Sunderers']],
    great: ['The Ley Crown', 'The Captive Sun', 'The Final Word'] },
  { n: 'Verdance', c: '#7fdc62', t: 'Grow it, graft it, let it off the leash.', fx: ['fo', 'grow', 'claim', 'gdef', 'xp', 'ma'],
    ages: ['Age of Hedges', 'Age of Grafting', 'Age of Broodhalls', 'Age of Living Cities', 'Age of Spore Ships', 'Age of the World Tree', 'Age of Sun Eaters', 'Age of the Great Bloom'],
    units: [['Thorn hunters', 'Bark wardens', 'Mycelid troops', 'Chitin guard'], ['Boar riders', 'Great stags', 'War mammoths', 'Behemoths'], ['Hornet slingers', 'Spore throwers', 'Acid mortars', 'Leviathan maws']],
    great: ['The World Tree', 'The Sun-Drinking Forest', 'The Great Bloom'] },
  { n: 'Choir', c: '#ff8fc7', t: 'Many voices, one thought.', fx: ['inf', 'org', 'spy', 'guard', 'vote', 'sci'],
    ages: ['Age of Hymns', 'Age of Dreams', 'Age of Mesmerists', 'Age of Shared Sleep', 'Age of Open Minds', 'Age of the Chorus', 'Age of Thinking Stars', 'Age of the Single Voice'],
    units: [['Chanters', 'Oathbound', 'Thralls', 'Harmonics'], ['Dream runners', 'White riders', 'Mind lancers', 'Echo walkers'], ['Drum circles', 'Bell towers', 'Resonators', 'Requiem engines']],
    great: ['The Chorus Belt', 'The Thinking Star', 'The Single Voice'] },
  { n: 'Altar', c: '#ffe08a', t: 'The gods are listening. Some of them answer.', fx: ['stab', 'inf', 'ws', 'gdef', 'grow', 'cr'],
    ages: ['Age of Saints', 'Age of Relics', 'Age of Prophets', 'Age of Miracles', 'Age of Pilgrim Fleets', 'Age of the Halo', 'Age of Burning Angels', 'Age of Heaven'],
    units: [['Zealots', 'Templars', 'Sainted rifles', 'Seraph guard'], ['Pilgrim riders', 'Holy lancers', 'Reliquary tanks', 'Chariots of fire'], ['Psalm slingers', 'Censer engines', 'Judgement guns', 'Voices of dawn']],
    great: ['The Halo', 'The Burning Angels', 'The Gate of Heaven'] },
  { n: 'Veil', c: '#a77bff', t: 'What is buried can still be useful.', fx: ['mp', 'spy', 'ae', 'gdmg', 'ex', 'pow'],
    ages: ['Age of Barrows', 'Age of Masks', 'Age of Séances', 'Age of Hollow Lamps', 'Age of Black Stars', 'Age of the Pale Court', 'Age of Eclipse', 'Age of the Open Dark'],
    units: [['Barrow men', 'Grave knights', 'Masked legion', 'Revenants'], ['Bone hounds', 'Pale riders', 'Hearses', 'Night stalkers'], ['Crow callers', 'Plague carts', 'Wailing guns', 'Maws of night']],
    great: ['The Pale Court', 'The Eclipse Engine', 'The Open Dark'] },
  { n: 'Circuit', c: '#5fe6dc', t: 'Teach the sand to think, then ask it things.', fx: ['sci', 'fac', 'speed', 'en', 'cost', 'air'],
    ages: ['Age of Clockwork', 'Age of Automata', 'Age of Difference Engines', 'Age of Signals', 'Age of Networks', 'Age of Machine Minds', 'Age of Computing Suns', 'Age of the Answer'],
    units: [['Watchmen', 'Clockwork guard', 'Drone infantry', 'Sentinels'], ['Relay runners', 'Brass steeds', 'Hunter killers', 'Phase drones'], ['Trap makers', 'Repeating ballistae', 'Guided rockets', 'Orbital uplinks']],
    great: ['The Lattice', 'The Computing Sun', 'The Answer'] },
  { n: 'Chrome', c: '#e8edf5', t: 'Flesh is a first draft. Revise it.', fx: ['org', 'mp', 'gdmg', 'fac', 'spy', 'xp'],
    ages: ['Age of Bone Saws', 'Age of Silver Hands', 'Age of Pistons', 'Age of Grafts', 'Age of Wired Nerves', 'Age of Spare Bodies', 'Age of Many-Armed Suns', 'Age of the Last Upgrade'],
    units: [['Pit fighters', 'Silver hands', 'Augmented infantry', 'Rebuilt'], ['Harness runners', 'Brace knights', 'Centaur frames', 'Myrmidon frames'], ['Bolt throwers', 'Shoulder cannon', 'Neural gunners', 'Many-armed batteries']],
    great: ['The Nerve Ring', 'The Many-Armed Sun', 'The Last Upgrade'] },
];
// Two discoveries for every path and age. Each people is dealt its own hand of seven from these.
const FINDS = [
  ['Banked fires|Knapped tools', 'Bronze casting|Lost wax', 'Bloomery iron|Siege rams', 'Water hammers|Plate armour', 'Blast furnaces|Corned powder', 'Steam power|Rifled barrels', 'Assembly lines|Tank corps', 'Smart alloys|Rocketry', 'Fusion forges|Deflector plate', 'Star lifting|Antimatter casting', 'Matter printing|Neutronium hulls'],
  ['Painted hands|Moon counting', 'First runes|Ley dowsing', 'Warding circles|Names of fire', 'Towers of glass|Familiars', 'Bottled lightning|Rune cannon', 'Spirit engines|Ley railways', 'Weather working|Golem yards', 'Skyholds|Mana reactors', 'Ley crowns|Spell lattices', 'Star binding|Folded rooms', 'True names|Causal knots'],
  ['Seed selection|Tamed wolves', 'Irrigation|Honey keeping', 'Grafted orchards|War hounds', 'Hedge walls|Healing moulds', 'Giant crops|Silk gardens', 'Broodhalls|Living leather', 'Gene splicing|City forests', 'Spore sails|Coral hulls', 'Weather gardens|Symbiotes', 'Vacuum flora|Leviathans', 'Worlds from dust|The long root'],
  ['Shared stories|Lullabies', 'Epic verse|Dream reading', 'Rhetoric|Massed chant', 'Polyphony|Quiet rooms', 'Mesmerism|Coded songs', 'Hypnosis wards|Crowd science', 'Shared sleep|Broadcast calm', 'Open minds|Empathy nets', 'The chorus|Thought ships', 'Star minds|Grief engines', 'Unison|The last argument'],
  ['Burial rites|Fire keepers', 'Temple granaries|Scripture', 'Pilgrim roads|Holy law', 'Knightly vows|Cathedral vaults', 'Reliquaries|Mission houses', 'Mass literacy|Field chaplains', 'Verified miracles|Saint batteries', 'Pilgrim fleets|Orbital shrines', 'Halo choirs|Tithes of light', 'Angel wrights|Burning swords', 'Audience|The last sermon'],
  ['Bone charms|Night eyes', 'Ancestor masks|Barrow law', 'Poison craft|Pacts below', 'Grave tithes|Black mirrors', 'Masked courts|Plague lore', 'Séance offices|Hollow lamps', 'Ghost currents|Night industry', 'Black star charts|Silent hulls', 'Pale etiquette|Shade labour', 'Eclipse mathematics|Hunger wells', 'Doors in the dark|Unmaking'],
  ['Knotted cords|Snares', 'The wheel|Abacus', 'Gear trains|Paved roads', 'Clock towers|Windmills', 'Automata|Printing press', 'Difference engines|Telegraph', 'Radar|Computing halls', 'Global network|Reusable rockets', 'Machine minds|Slipstream', 'Mind upload|Fold gates', 'Galactic mind|Beacon lattice'],
  ['Splints|War paint', 'Bronze teeth|Trepanning', 'Peg and hook|Fighting pits', 'Barber guilds|Silver hands', 'Clockwork hearts|Spring limbs', 'Piston arms|Anaesthetic', 'Pacemakers|Combat stims', 'Neural sockets|Subdermal armour', 'Spare bodies|Shared nerves', 'Vacuum skins|Swarm selves', 'The last upgrade|Bodies like cities'],
].map(l => l.map(s => s.split('|')));
// Rare discoveries also bend a rule. Each is checked by name in sim.js.
const PERKS = {
  skiff: ['Reed boats', 'Your settlers and armies cross oceans in any age.'], nofood: ['Tireless ranks', 'Your armies eat nothing.'], ember: ['Fireproof', 'Fire never harms your land or armies.'], reaper: ['Grave harvest', 'Every soldier who falls near you, friend or foe, becomes aether.'],
  leymarket: ['Ley markets', 'Markets on ley lines earn three times as much.'], hearth: ['Hearth wards', 'Your garrisons recover five times faster.'], glory: ['Songs of glory', 'War never tires your people.'], rainmaker: ['Rain dancers', 'Rain and storms over your land raise its yield.'],
  mirror: ['Mirror minds', 'Half of the spells aimed at you strike the caster’s land.'], swarm: ['Endless ranks', 'New divisions arrive with a third more troops.'], alchemy: ['Alchemy', 'Unused aether slowly becomes wealth and materials.'], roots: ['World roots', 'Forests heal your armies and hide them: +30% strength there.'],
  frostborn: ['Frostborn', 'Frozen land costs you nothing and slows your enemies twice as much.'], echo: ['Echoing halls', 'Every discovery you make gives 15 influence.'], undertow: ['Undertow', 'Shade feeds you: haunted land yields double instead of nothing.'], prism: ['Prism fields', 'Crystal fields yield from the first age.'],
};
// Two paths walked far enough flow together. Keyed by the two path numbers.
const CONFLUX = {
  '01': ['Rune forging', { gdmg: .15, ae: .2 }], '02': ['Ironwood', { hp: .15, ma: .2 }], '03': ['Work songs', { fac: .2, stab: 6 }], '04': ['Blessed steel', { gdmg: .1, gdef: .15 }], '05': ['Coffin factories', { mp: .4, fac: .1 }], '06': ['Mechatronics', { fac: .3 }],
  '12': ['Druidry', { ae: .25, fo: .15 }], '13': ['Telepathy', { spy: .4, pow: .15 }], '14': ['Theurgy', { pow: .25, stab: 6 }], '15': ['Forbidden books', { pow: .35, stab: -8 }], '16': ['Technomancy', { sci: .2, ae: .2 }],
  '23': ['The green dream', { grow: .25, stab: 8 }], '24': ['Sacred groves', { inf: .25, fo: .15 }], '25': ['Rot gardens', { fo: .2, gdef: .15 }], '26': ['Biocomputing', { sci: .25 }],
  '34': ['Great revival', { stab: 14, inf: .15 }], '35': ['Whisper network', { spy: .6 }], '36': ['Mass psychology', { vote: .8, inf: .2 }], '45': ['Cult of the dead', { ws: 14, mp: .25 }], '46': ['Prayer engines', { sci: .15, inf: .25 }], '56': ['Ghost in the wire', { spy: .3, sci: .15 }],
  '07': ['Powered frames', { gdmg: .2, fac: .1 }], '17': ['Rune tattoos', { pow: .2, gdmg: .1 }], '27': ['Living steel', { gdef: .15, org: .2 }], '37': ['Hive marriage', { org: .35 }], '47': ['Saints in armour', { ws: 12, gdmg: .1 }], '57': ['Second-hand bodies', { mp: .5 }], '67': ['Full conversion', { fac: .2, speed: .15 }],
};
// ---- Elements: what lies over a territory. They react with each other and with the ground. ----
const ELEM = {
  fire: { n: 'Burning', c: '#ff7a2c', s: 18, y: 0, t: 'Yields nothing, hurts armies and garrisons, spreads through forests.' }, rain: { n: 'Rain', c: '#6fb4ff', s: 30, y: 1.2, t: 'Fields yield more. Fire cannot take hold.' },
  frost: { n: 'Frozen', c: '#d8f4ff', s: 40, y: .6, t: 'Yields less and slows armies, but oceans can be crossed on foot.' }, storm: { n: 'Storm', c: '#c9b8ff', s: 16, y: .8, t: 'Breaks up armies. Lightning on crystal or ley nodes makes aether.' },
  rot: { n: 'Blighted', c: '#a8b03c', s: 45, y: .4, t: 'Yields little, sickens armies, spreads where it is wet.' }, bloom: { n: 'In bloom', c: '#ff9fd0', s: 50, y: 1.6, t: 'Yields far more and mends the land beneath.' },
  shade: { n: 'Haunted', c: '#8d5cff', s: 60, y: .5, t: 'Unsettles the people nearby. Temples can lay it to rest.' },
};
// REACT[what is there][what arrives]: the result, or '' when the two cancel out.
const REACT = {
  fire: { rain: '', frost: 'rain', storm: 'fire', rot: '', bloom: 'fire', shade: '' }, rain: { fire: '', frost: 'frost', storm: 'storm', rot: 'rot', bloom: 'bloom', shade: 'rain' }, frost: { fire: 'rain', rain: 'frost', storm: 'frost', rot: 'frost', bloom: 'rain', shade: 'shade' },
  storm: { fire: 'fire', rain: 'storm', frost: 'frost', rot: 'storm', bloom: 'bloom', shade: 'shade' }, rot: { fire: '', rain: 'rot', frost: 'frost', storm: 'rot', bloom: '', shade: 'shade' }, bloom: { fire: 'fire', rain: 'bloom', frost: '', storm: 'bloom', rot: '', shade: 'rot' }, shade: { fire: '', rain: 'shade', frost: 'shade', storm: 'shade', rot: 'rot', bloom: '' },
};
// Two of these hold for everyone in a world. storm, cold, haunt and so on scale how often things happen.
const OMENS = [
  { n: 'Twin suns', t: 'Energy is plentiful and summers are dangerous.', fx: { en: .3 }, burn: 3 }, { n: 'The long frost', t: 'Ice creeps out of the poles and stays.', fx: { gdef: .1 }, cold: 4 }, { n: 'Restless dead', t: 'Battlefields do not stay quiet.', fx: { mp: .15 }, haunt: 3 }, { n: 'Wild ley', t: 'Aether runs near the surface.', fx: { ae: .6 }, ley: 2 },
  { n: 'Old iron', t: 'The ruins of a forgotten age lie everywhere.', fx: { ma: .15 }, ruins: 4 }, { n: 'Storm season', t: 'It has been storm season for a century.', fx: { en: .1, speed: -.05 }, storm: 4 }, { n: 'Fat soil', t: 'Drop a seed and step back.', fx: { fo: .25, grow: .15 }, rain: 2 }, { n: 'Age of heroes', t: 'Commanders learn fast and live long.', fx: { xp: .6 } },
  { n: 'Silver tongues', t: 'Words weigh more than swords here.', fx: { inf: .3, vote: .3 } }, { n: 'Fever dreams', t: 'Everyone has been sleeping badly. Some have been learning things.', fx: { sci: .15, stab: -6 } }, { n: 'Beast country', t: 'Something large lives in the hills.', fx: { xp: .2 }, lairs: 3 }, { n: 'Sea of glass', t: 'Crystal grows like grass.', fx: { ex: .3 }, crystal: 4 },
  { n: 'Broken moon', t: 'Pieces of it still come down.', fx: { ex: .2 }, meteors: 1 }, { n: 'Hungry wood', t: 'The forests are spreading and nobody planted them.', fx: { ma: .1 }, wood: 1 },
];
// Where a people comes from. Three are offered at the start of every game. path: discoveries lean this way.
const ORIGINS = [
  { n: 'River farmers', t: 'You have always lived here. The soil knows you.', fx: { fo: .1, stab: 5 }, give: { fo: 60 }, path: 2 }, { n: 'Exiles', t: 'Thrown out of somewhere better. You remember the way back.', fx: { ws: 10, claim: -.1 }, units: [5, 0, 0], path: 0 }, { n: 'Heirs of a fallen age', t: 'Your grandmother’s house has a control panel.', fx: { sci: .08 }, relic: 1, path: 6 }, { n: 'Oath breakers', t: 'Nobody trusts you. They are right.', fx: { spy: .3, guard: .2, inf: -.05 }, path: 5 },
  { n: 'Dragon pact', t: 'It asked for a sheep a week and has kept its side.', fx: { gdmg: .05 }, units: [0, 3, 0], path: 1 }, { n: 'Star fallen', t: 'Your people arrived in a crater.', fx: { ae: .3 }, give: { ae: 40 }, path: 1 }, { n: 'Temple city', t: 'The city grew around a voice in a well.', fx: { inf: .15 }, give: { inf: 30 }, path: 4 }, { n: 'Nomads', t: 'Home is wherever the herd stops.', fx: { speed: .2, xp: .15 }, units: [1, 2, 0], path: 2 },
  { n: 'Guild of keys', t: 'Every lock in the valley is your work. So is every robbery.', fx: { cr: .12 }, give: { cr: 60 }, path: 6 }, { n: 'Sleepwalkers', t: 'You all had the same dream, and then you built it.', fx: { org: .15, stab: 4 }, path: 3 }, { n: 'Gravekeepers', t: 'You tend the barrows. In return they are quiet.', fx: { mp: .2 }, give: { ae: 20 }, path: 5 }, { n: 'Smith clan', t: 'Your first word was the sound of a hammer.', fx: { ma: .12 }, give: { ma: 60 }, path: 0 },
];
// Found in lairs and among the stars, and taken along with a fallen capital.
const RELICS = [
  ['The Quiet Crown', { stab: 10 }], ['Lantern of the Drowned', { sci: .1 }], ['Heart of Clay', { fac: .15 }], ['The Unlit Torch', { ae: .3 }], ['Bones of the First King', { ws: 10, gdmg: .05 }], ['The Honest Mirror', { guard: .6 }], ['Seed of Winter', { gdef: .15 }], ['The Second Moon', { inf: .2 }],
  ['Knife That Remembers', { gdmg: .12 }], ['A Very Old Map', { claim: -.2, speed: .1 }], ['The Singing Coin', { cr: .15 }], ['Egg of Something', { xp: .4 }], ['Glass Compass', { dmg: .1, speed: .1 }], ['The Last Page', { pow: .3 }], ['Bottled Dawn', { en: .25 }], ['Ark of Spores', { grow: .3 }],
];
const LAIRS = ['Dragon’s lair', 'Giant’s hall', 'Witch wood', 'Sunken vault', 'Hive', 'Barrow king', 'Sleeping machine', 'Thunder roost'];

// ---- Focus branches. Each people is dealt three, beside its own road. ----
{
  const old = { 0: 'land', 1: 'works', 2: 'works', 3: 'arms', 4: 'arms', 5: 'mind', 6: 'mind' };
  for (const f of Object.values(FOCUS)) if (f.fac === undefined) f.br = old[f.col];
  const add = (br, l) => l.forEach(([n, fx, give, x], i) => FOCUS[br + i] = { n, fx, give, br, col: x === undefined ? 0 : x, row: x === undefined ? i : 3, req: i ? [br + Math.min(i - 1, 2)] : [], ...(x !== undefined && { x: [br + (x ? 3 : 4)] }) });
  add('college', [['The unseen college', { ae: .25 }], ['Licensed wizards', { pow: .15, stab: 4 }], ['Towers in every town', { sci: .12, ae: .2 }], ['Magic for all', { fo: .15, cr: .15, stab: 5 }, null, 0], ['Magic for the crown', { pow: .4, gdmg: .1 }, null, 1]]);
  add('sea', [['Harbour towns', { cr: .1 }], ['Pilots’ school', { speed: .15 }], ['Admiralty', { dmg: .1 }], ['Merchant empire', { cr: .25, trade: 1 }, null, 0], ['Rule the waves', { dmg: .15, hp: .15 }, null, 1]]);
  add('zeal', [['Festival calendar', { stab: 8 }], ['Holy orders', { gdef: .1, inf: .1 }], ['One book', { stab: 6, sci: .05 }], ['The gentle creed', { grow: .2, stab: 12 }, null, 0], ['The burning creed', { ws: 25, gdmg: .15 }, null, 1]]);
  add('wild', [['Rangers', { claim: -.1 }], ['Beast masters', { xp: .2, gdmg: .05 }], ['Druid council', { fo: .15 }], ['Leave it wild', { gdef: .2, ae: .25 }, null, 0], ['Tame it all', { claim: -.25, fo: .15 }, null, 1]]);
  add('shadow', [['Night office', { spy: .25 }], ['Files on everyone', { guard: .4 }], ['Useful enemies', { inf: .15 }], ['The velvet hand', { vote: .6, stab: 6 }, null, 0], ['The hidden knife', { spy: .5, siege: .1 }, null, 1]]);
  add('gold', [['Common coin', { cr: .12 }], ['Counting houses', { cr: .1, inf: .1 }], ['Joint stock', { fac: .1, cr: .1 }], ['Buy peace', { stab: 14, inf: .1 }, null, 0], ['Buy soldiers', { mp: .4, ws: 8 }, null, 1]]);
  add('stars', [['Sky watchers', { sci: .08 }], ['Fallen metal', { ex: .15, ma: .1 }], ['The great telescope', { sci: .12 }], ['Listen', { inf: .2, sci: .1 }, null, 0], ['Launch', { hp: .15, speed: .2 }, null, 1]]);
}
const BRANCH = { land: 'The land', works: 'Great works', arms: 'The army', mind: 'Learning', college: 'The unseen college', sea: 'The sea', zeal: 'The creed', wild: 'The wild', shadow: 'The night office', gold: 'The coin', stars: 'The sky' };

// ---- Identity: four scales that move with what a people does. Each end has two traditions, at 35 and 70. ----
const ETHOS = [
  { n: ['Peaceful', 'Warlike'], tr: [[['Open hands', { cr: .08, stab: 4 }], ['The long table', { vote: .5, inf: .2 }]], [['Sword schools', { gdmg: .08 }], ['Blood and banners', { ws: 15, gdmg: .1, org: .1 }]]] },
  { n: ['Free', 'Ordered'], tr: [[['Loud markets', { cr: .1 }], ['Free thinkers', { sci: .15 }]], [['Census and seal', { fac: .08 }], ['The iron ledger', { stab: 10, guard: .4 }]]] },
  { n: ['Rooted', 'Industrious'], tr: [[['Kin to the soil', { fo: .1 }], ['Keepers of the green', { grow: .2, gdef: .1 }]], [['Smoke is progress', { ma: .1 }], ['Never idle', { fac: .2, cost: -.08 }]]] },
  { n: ['Reasoned', 'Devout'], tr: [[['Show your working', { sci: .08 }], ['Nothing is sacred', { sci: .15, spy: .2 }]], [['House shrines', { inf: .15 }], ['A people of the word', { stab: 8, ae: .25 }]]] },
];
// Where each people starts on the four scales, the path it leans to, and its two leaders' ways of speaking.
const NATURE = [
  { eth: [-15, -10, 5, 0], path: 6, adj: 'Meridian', land: 'Meridia', hail: ['Let us both be richer by sunset.', 'We have run the numbers on you.'] }, { eth: [30, 10, 0, 5], path: 0, adj: 'Kharnic', land: 'Kharn', hail: ['Speak while our swords are down.', 'We remember every border you have crossed.'] },
  { eth: [-10, -15, 0, -25], path: 1, adj: 'Solarian', land: 'Solace', hail: ['A question first, then business.', 'We have a theory about you. It is not kind.'] }, { eth: [0, 10, -5, 25], path: 3, adj: 'Umbral', land: 'Umbra', hail: ['We heard you coming in a dream.', 'Your song is out of tune.'] },
  { eth: [-5, -5, -30, 5], path: 2, adj: 'Veyran', land: 'Veyra', hail: ['Sit. Eat. Then talk.', 'You smell of smoke. We do not like smoke.'] }, { eth: [5, 25, 30, -5], path: 0, adj: 'Anvil', land: 'the Anvil', hail: ['State your business. The shift ends at six.', 'We build faster than you break.'] },
  { eth: [10, 15, 0, 15], path: 5, adj: 'Ossic', land: 'Oss', hail: ['We were old when your hills were mud.', 'We have buried better than you.'] }, { eth: [20, -30, -5, -5], path: 4, adj: 'Tidewrack', land: 'the Tides', hail: ['Fair wind. What have you got?', 'Nice harbour. Shame if it had visitors.'] },
];
// A state's name grows out of its government and character.
const STATE = [['Clans', 'Tribes'], ['Kingdom', 'Empire'], ['Holy See', 'Sacred Realm'], ['Republic', 'Free Cities'], ['Protectorate', 'Host'], ['Commonwealth', 'Federation'], ['Union', 'Combine'], ['Institute', 'Directorate'], ['Concordance', 'Custody']];
const EPITHET = [['Gentle', 'Warlike'], ['Free', 'Iron'], ['Green', 'Tireless'], ['Learned', 'Holy']];

// ---- Crossroads: once or twice an age a people must choose what it is. Every choice shuts something for good. ----
// open: path gained (two discoveries' worth). shut: paths that can never be walked again. bar: focus branches lost.
const CROSS = [
  { n: 'What fire is for', a: 1, t: 'The coals have not gone out in four generations. Your people argue about whose they are.', o: [['Fire is a tool', 'Put it under a pot, then under a rock.', { ma: .08 }, 0, [2], [2, 10]], ['Fire is a guest', 'Feed it, thank it, never turn your back.', { inf: .1 }, 4, [6], [3, 10]], ['Fire is a word', 'Somebody has learned how to say it.', { ae: .15 }, 1, [7], [3, -5]]] },
  { n: 'Who owns the dead', a: 1, t: 'The barrows are full and the ground is wanted for barley.', o: [['Plough them under', 'The dead would want us fed.', { fo: .1 }, 2, [5], [2, -8]], ['Seat them at the table', 'They keep good counsel and eat little.', { mp: .15 }, 5, [6], [3, 8]], ['Burn them and sing', 'Smoke goes up. So do they.', { stab: 5 }, 3, [5], [1, -5]]] },
  { n: 'The first machine', a: 2, t: 'Somebody has built a wheel that turns itself, with a river’s help.', o: [['Build a thousand', 'Let water do the work.', { fac: .1 }, 6, [1], [2, 12]], ['Ask the river first', 'It has a name, and opinions.', { grow: .08 }, 2, [0], [2, -12]], ['Break it', 'Hands are for work. Wheels are for carts.', { ws: 8 }, 7, [6], [1, 8]]] },
  { n: 'The book of laws', a: 2, t: 'One stone is ready to be carved, and everyone has an idea for the first line.', o: [['“All are equal”', 'It takes a while to define all.', { sci: .08 }, 3, [], [1, -20], ['shadow']], ['“Obey”', 'Short, and it fits the stone.', { fac: .08 }, 0, [], [1, 20], ['gold']], ['“The gods see you”', 'The mason adds eyes.', { stab: 6 }, 4, [5], [3, 15], ['college']]] },
  { n: 'The healer’s knife', a: 3, t: 'A surgeon has replaced a soldier’s lost hand with one of silver. The soldier says it is better.', o: [['Give everyone one', 'Why wait for the wound?', { org: .1 }, 7, [2], [2, 12]], ['Only for the wounded', 'A mercy, not a fashion.', { stab: 4 }, 3, [], [1, 5]], ['The body is a temple', 'Temples are not for renovation.', { grow: .1 }, 4, [7], [3, 12]]] },
  { n: 'Magic on trial', a: 3, t: 'A tower has exploded. The mage says it was only a small tower.', o: [['License the mages', 'Forms in triplicate, signed in blood.', { pow: .15 }, 1, [], [1, 10]], ['Burn the towers', 'Those that are left.', { gdef: .1, ws: 5 }, 4, [1, 5], [3, 15], ['college']], ['Learn to make smaller explosions', 'Then to aim them.', { siege: .12 }, 0, [], [3, -10]]] },
  { n: 'The printing of souls', a: 4, t: 'A press can print a thousand prayers a day. Or a thousand pamphlets.', o: [['Print the prayers', 'Heaven is receiving more post than ever.', { inf: .15 }, 4, [6], [3, 18], ['shadow']], ['Print everything', 'Including the pamphlet about you.', { sci: .12 }, 6, [4], [1, -18], ['zeal']], ['Print one book, for yourself', 'It has your enemies in it.', { spy: .25 }, 5, [3], [1, 12], ['gold']]] },
  { n: 'The two furnaces', a: 5, t: 'Coal burns hot and black. The ley burns cold and blue. The city can only pipe one.', o: [['Pipe the coal', 'Smoke you can trust.', { fac: .15 }, 0, [1], [2, 20], ['wild']], ['Pipe the ley', 'Lamps that hum. Kettles that know your name.', { ae: .3 }, 1, [0], [2, -5], ['works']], ['Pipe neither', 'Let the forest have the street.', { fo: .12, stab: 5 }, 2, [0, 6], [2, -25], ['works']]] },
  { n: 'The mechanical soldier', a: 5, t: 'It salutes, it marches, it does not write home.', o: [['Replace the army', 'No more letters.', { mp: .3 }, 6, [3], [2, 12]], ['Join it to the soldier', 'The letters get stranger.', { gdmg: .12 }, 7, [2, 4], [2, 10]], ['Let soldiers stay soldiers', 'Somebody should write home.', { ws: 10, xp: .2 }, 3, [7], [1, -10]]] },
  { n: 'The atom', a: 6, t: 'It opens. Of course it opens. Everything opens.', o: [['Light the cities', 'You could read a book on the moon.', { en: .3 }, 6, [], [0, -15]], ['Load the silos', 'Peace, of a kind.', { siege: .15, ws: 10 }, 0, [2], [0, 25], ['mind']], ['Close it again', 'It takes nine years and a hymn.', { stab: 8, ae: .15 }, 4, [0], [3, 15], ['arms']]] },
  { n: 'The shared dream', a: 6, t: 'Broadcast at the right pitch, a lullaby makes a million people dream the same thing.', o: [['Broadcast it nightly', 'Crime falls. So does poetry.', { stab: 10, vote: .3 }, 3, [7], [1, 20], ['shadow']], ['Sell advertising in it', 'You wake up wanting soap.', { cr: .2 }, 6, [4], [1, -12], ['zeal']], ['Smash the transmitter', 'Everyone’s dreams are terrible, and theirs.', { sci: .1 }, 7, [3], [1, -20]]] },
  { n: 'Leaving the cradle', a: 7, t: 'The first colony ship has one empty berth. What goes in it?', o: [['A seed bank', 'Wherever you land, there will be plums.', { claim: -.2 }, 2, [5], [2, -15]], ['A thinking engine', 'It has already chosen a window seat.', { speed: .2 }, 6, [2], [2, 10]], ['The ashes of the founder', 'She always said she would travel.', { stab: 6, mp: .15 }, 5, [6], [3, 12]]] },
  { n: 'The end of dying', a: 8, t: 'You can stop it now. There are three ways, and each makes the others impossible.', o: [['Copy the mind', 'The first copy asks which one is real. So does the second.', { sci: .2 }, 6, [5, 4], [3, -20]], ['Rebuild the body', 'Every ten years, from better parts.', { org: .2, gdmg: .1 }, 7, [2, 3], [2, 20]], ['Keep the door open', 'Let them come back when they like.', { mp: .4, ae: .2 }, 5, [7, 6], [3, 20]], ['Let it be', 'Somebody has to make room.', { grow: .25, stab: 10 }, 2, [5, 7], [2, -15]]] },
  { n: 'First voice from outside', a: 8, t: 'It is very old, very large, and wants to know if you are finished yet.', o: [['“Teach us”', 'It sighs, in a radio wavelength.', { sci: .15 }, 1, [], [0, -15], ['arms']], ['“Worship us”', 'A pause of eleven years.', { inf: .3 }, 4, [], [0, 15], ['mind']], ['“Come closer”', 'It does not like how you said that.', { dmg: .15 }, 7, [], [0, 25], ['sea']]] },
  { n: 'What a sun is worth', a: 9, t: 'Your sun is wrapped, tuned and billed by the second. It has started to flicker, in a pattern.', o: [['Answer it', 'It has been lonely.', { stab: 10, ae: .4 }, 3, [0], [3, 15]], ['Tighten the mirrors', 'It stops flickering.', { en: .5, fac: .2 }, 0, [3], [2, 25]], ['Marry it', 'The ceremony lasts one orbit.', { inf: .3, grow: .2 }, 4, [6], [3, 25]]] },
];

// ---- The gods. Eight of them take an interest in each world. ----
// likes / hates: things a people does, by the names used in sim.js. boons at 30, 60 and 90 favour. ire: element sent when favour sinks low. foe: the god they cannot stand.
const GODS = [
  { n: 'Orrun', d: 'the Hammer Below', p: 0, likes: 'shop', hates: 'bloom', fx: ['ma', 'fac', 'siege'], ire: 'fire', foe: 3 }, { n: 'Ysmere', d: 'Who Wrote the Stars', p: 1, likes: 'cast', hates: 'raze', fx: ['ae', 'pow', 'sci'], ire: 'storm', foe: 8 },
  { n: 'Vael', d: 'Mother of Tides', p: 4, likes: 'rain', hates: 'fire', fx: ['cr', 'speed', 'fo'], ire: 'rain', foe: 5 }, { n: 'Hathra', d: 'the Green Mouth', p: 2, likes: 'bloom', hates: 'shop', fx: ['fo', 'grow', 'gdef'], ire: 'rot', foe: 0 },
  { n: 'Tyrn', d: 'Lord of Spears', p: 4, likes: 'conquer', hates: 'peace', fx: ['gdmg', 'org', 'ws'], ire: 'fire', foe: 6 }, { n: 'Kessik', d: 'the Ash Fox', p: 5, likes: 'fire', hates: 'temple', fx: ['spy', 'speed', 'siege'], ire: 'fire', foe: 2 },
  { n: 'Ilune', d: 'Keeper of Thresholds', p: 3, likes: 'peace', hates: 'conquer', fx: ['stab', 'inf', 'vote'], ire: 'frost', foe: 4 }, { n: 'Morwen', d: 'the Patient', p: 5, likes: 'death', hates: 'grow', fx: ['mp', 'ae', 'gdef'], ire: 'shade', foe: 10 },
  { n: 'Quor', d: 'the Unblinking', p: 6, likes: 'discover', hates: 'cast', fx: ['sci', 'fac', 'air'], ire: 'storm', foe: 1 }, { n: 'Sorrel and Sable', d: 'the Twins at the Loom', p: 3, likes: 'quest', hates: 'war', fx: ['inf', 'xp', 'cost'], ire: 'shade', foe: 11 },
  { n: 'Aurix', d: 'the Rising', p: 4, likes: 'grow', hates: 'death', fx: ['grow', 'stab', 'en'], ire: 'fire', foe: 7 }, { n: 'Dreg', d: 'Eater of Crowns', p: 5, likes: 'war', hates: 'quest', fx: ['gdmg', 'mp', 'spy'], ire: 'rot', foe: 9 },
  { n: 'The Nine-Handed Smith', d: 'Who Improved Himself', p: 7, likes: 'train', hates: 'temple', fx: ['org', 'fac', 'gdmg'], ire: 'storm', foe: 13 }, { n: 'Little Wren', d: 'God of Small Things', p: 2, likes: 'claim', hates: 'strike', fx: ['claim', 'cost', 'fo'], ire: 'frost', foe: 12 },
  { n: 'Ommer', d: 'the Deep Tide', p: 1, likes: 'ley', hates: 'discover', fx: ['ae', 'hp', 'pow'], ire: 'rain', foe: 15 }, { n: 'Karst', d: 'the Mountain That Listens', p: 0, likes: 'fort', hates: 'ley', fx: ['gdef', 'ma', 'guard'], ire: 'frost', foe: 14 },
];
// Sooner or later something looks up. One of these comes for everyone once the first people reaches the stars.
const CRISES = [
  { n: 'The World Serpent wakes', el: 'rain', ship: 5, t: 'It was coiled around the galaxy’s core, asleep. It has uncoiled.' }, { n: 'The Pale Court rides', el: 'shade', ship: 4, t: 'Every star that ever went out is lit again, faintly, and moving.' }, { n: 'The Machines remember', el: 'storm', ship: 2, t: 'Something you all built, once, has finished counting.' },
  { n: 'The Red Bloom', el: 'rot', ship: 3, t: 'Spores between the stars. They have been saving up.' }, { n: 'War in heaven', el: 'fire', ship: 4, t: 'The gods have run out of patience with each other. You live on the battlefield.' },
];

// ---- Path branches of the focus tree: open once a people has three discoveries of a path. ----
const VOWS = [
  [['Vow of the hammer', { fac: .1, ma: .1 }], ['Every village a foundry', { cost: -.1, siege: .1 }], ['The engine nation', { fac: .25, gdmg: .1 }]], [['Vow of names', { ae: .2 }], ['Charter of the towers', { pow: .2, sci: .08 }], ['The spellbound realm', { ae: .4, pow: .25 }]],
  [['Vow of seeds', { fo: .12, grow: .1 }], ['Rights of rivers', { gdef: .12, stab: 5 }], ['The living nation', { fo: .25, gdef: .15, xp: .3 }]], [['Vow of listening', { stab: 5, inf: .1 }], ['The quiet hour', { org: .2, guard: .3 }], ['The nation that dreams', { org: .25, spy: .4, inf: .2 }]],
  [['Vow of light', { ws: 6, stab: 4 }], ['Pilgrim law', { inf: .2, cr: .08 }], ['The chosen nation', { stab: 12, ws: 12, gdef: .15 }]], [['Vow of silence', { spy: .15, mp: .1 }], ['Rights of the dead', { mp: .3, ae: .15 }], ['The nation below', { gdmg: .15, mp: .4, ae: .3 }]],
  [['Vow of proof', { sci: .1 }], ['Standard time', { fac: .1, speed: .1 }], ['The solved nation', { sci: .25, fac: .15, air: .3 }]],
  [['Vow of the open wound', { org: .1, mp: .1 }], ['Free limbs for all', { fac: .12, gdmg: .08 }], ['The rebuilt nation', { gdmg: .2, org: .25, fac: .2 }]],
];
// ---- Quests: branching stories tied to real places and real numbers. ----
// k: what is counted. go: march an army to the marked place. own: hold it. gain: counted from when the step began. have: total now. wait: seconds at peace. pay: resources.
// Each step ends in choices: [label, next step or null to end, reward]. Reward: fx for good, give, relic, units, eth [scale, amount], path (counts as two discoveries), el (element at the place), ley, line shown at the end.
const QUESTS = [
  { n: 'The sleeping giant', a: [0, 4], s: [
    { t: 'Shepherds say one of the hills is breathing. Send an army to look.', k: 'go', o: [['Wake it gently', 1, {}], ['Mine it while it sleeps', null, { give: { ma: 90 }, eth: [2, 10], line: 'It rolls over once, in the night. The mine is rich and nobody works there after dark.' }]] },
    { t: 'It is hungry, and it has very good manners. Fill the stores.', k: 'pay', c: { fo: 60 }, o: [['Ask it to guard the realm', 2, {}], ['Ask what it remembers', null, { fx: { sci: .08 }, path: 1, line: 'It remembers the sea arriving.' }]] },
    { t: 'It will fight for a people worth fighting for. Take two territories by force.', k: 'gain', s: 'conq', n: 2, o: [['March together', null, { units: [0, 9, 0], fx: { ws: 6 }, line: 'The giant learns your marching song and is terrible at it.' }]] }] },
  { n: 'The drowned library', a: [2, 6], sea: 1, s: [
    { t: 'At low tide there are bookshelves. Hold the place where they were seen.', k: 'own', o: [['Send divers', 1, {}], ['Drain the bay', 1, { el: 'fire', eth: [2, 10] }]] },
    { t: 'The books are blank until read aloud. Make two discoveries to learn how.', k: 'gain', s: 'tech', n: 2, o: [['Read them to everyone', null, { fx: { sci: .1, stab: 4 }, eth: [1, -12], line: 'Every tavern has a favourite chapter.' }], ['Read them alone', 2, { path: 5 }]] },
    { t: 'The last book reads you. Keep the peace for two minutes while the readers recover.', k: 'wait', n: 120, o: [['Close it', null, { relic: 1, line: 'You lock it in a box. The box is now also a book.' }], ['Finish it', null, { fx: { ae: .35, stab: -6 }, path: 1, line: 'You know how it ends.' }]] }] },
  { n: 'The iron prophet', a: [3, 7], s: [
    { t: 'A blacksmith’s statue has begun to give advice. Most of it is about plumbing. Build two workshops.', k: 'gain', s: 'shop', n: 2, o: [['Follow the blueprints', 1, { path: 0 }], ['Put it in a temple', 2, { path: 4, eth: [3, 12] }]] },
    { t: 'The blueprints describe a heart. It needs materials.', k: 'pay', c: { ma: 120, cr: 40 }, o: [['Start the heart', null, { fx: { fac: .15 }, units: [0, 4, 4], line: 'It beats once a minute. The whole city sets its clocks by it.' }], ['Give the heart to the statue', null, { relic: 1, path: 6, line: 'The statue goes for a walk. It writes.' }]] },
    { t: 'Pilgrims arrive faster than beds. Gather 60 influence.', k: 'pay', c: { inf: 60 }, o: [['Crown it', null, { fx: { stab: 10, inf: .15 }, line: 'The coronation is delayed while someone finds a ladder.' }], ['Melt it down', null, { give: { ma: 200 }, eth: [3, -25], line: 'Its last words are about drainage.' }]] }] },
  { n: 'Seven black candles', a: [2, 8], s: [
    { t: 'Someone lights a candle on a battlefield every night. Go and see who.', k: 'go', o: [['Ask their name', 1, { path: 5 }], ['Snuff the candle', null, { el: 'bloom', fx: { stab: 5 }, eth: [3, 8], line: 'Grass grows there by morning.' }]] },
    { t: 'She is counting the dead, and wants help. Hold two temples.', k: 'have', s: 'temple', n: 2, o: [['Give them graves', null, { fx: { stab: 8, ws: 8 }, eth: [3, 12], line: 'She thanks you by name. You never gave it.' }], ['Give them work', 2, { path: 5, el: 'shade' }]] },
    { t: 'The seventh candle needs a storm. Cast two powers.', k: 'gain', s: 'casts', n: 2, o: [['Light it', null, { units: [10, 0, 0], fx: { mp: .25 }, line: 'The night shift reports for duty.' }], ['Blow it out', null, { relic: 1, line: 'In the dark, something hands you a gift and leaves.' }]] }] },
  { n: 'The garden that walks', a: [1, 7], s: [
    { t: 'An orchard has crossed the river. Hold the land where it stopped.', k: 'own', o: [['Plant around it', 1, { el: 'bloom' }], ['Fence it in', null, { give: { fo: 140 }, eth: [2, 8], line: 'The apples are excellent. They look at you.' }]] },
    { t: 'It wants friends. Hold three forests.', k: 'have', s: 'forests', n: 3, o: [['Let it lead', 2, { path: 2, eth: [2, -15] }], ['Teach it to fight', null, { units: [2, 4, 0], path: 2, line: 'The pears take point.' }]] },
    { t: 'Where it walks, it leaves meadows. Have three territories in bloom at once.', k: 'have', s: 'bloom', n: 3, o: [['Follow it', null, { fx: { grow: .25, fo: .15 }, line: 'By spring the orchard is a country with a very small embassy.' }]] }] },
  { n: 'The thief of hours', a: [4, 9], s: [
    { t: 'Clocks in the capital lose an hour a day, and somebody is spending it. Run a spy network of 25 abroad.', k: 'have', s: 'net', n: 25, o: [['Catch the thief', 1, {}], ['Hire the thief', 2, { eth: [1, -10] }]] },
    { t: 'She stole them for someone who had none left. Pay the debt.', k: 'pay', c: { cr: 120 }, o: [['Let her go', null, { fx: { speed: .15, stab: 4 }, line: 'You find an extra hour in your coat.' }], ['Take the machine', null, { fx: { fac: .12 }, path: 6, line: 'It ticks backwards when nobody is looking.' }]] },
    { t: 'She brings the stolen hours to you. Make two discoveries with them.', k: 'gain', s: 'tech', n: 2, o: [['Keep the hours', null, { fx: { sci: .15 }, line: 'The scholars have started to look younger.' }], ['Give them back', null, { fx: { stab: 10 }, give: { inf: 40 }, line: 'The whole country sleeps in.' }]] }] },
  { n: 'The dragon’s lawyer', a: [1, 8], lair: 1, s: [
    { t: 'The creature in the hills has engaged counsel. March an army to the lair to hear the claim.', k: 'go', o: [['Contest it', 1, { eth: [0, 10] }], ['Settle', 2, { eth: [0, -10] }]] },
    { t: 'The court finds for whoever holds the hill.', k: 'own', o: [['Keep the hoard', null, { relic: 1, give: { cr: 160 }, line: 'The lawyer bills both sides.' }], ['Keep the dragon', null, { units: [0, 10, 0], line: 'It insists on a dental plan.' }]] },
    { t: 'The terms: a feast every season.', k: 'pay', c: { fo: 120 }, o: [['Sign in ink', null, { fx: { gdef: .15, cr: .08 }, line: 'It sleeps on the treasury roof now. Nobody has robbed the treasury.' }], ['Sign in blood', null, { fx: { gdmg: .12, pow: .15 }, path: 1, line: 'You run warm these days.' }]] }] },
  { n: 'The other capital', a: [5, 10], s: [
    { t: 'On certain evenings there is a second city across the bay, with your flag. Hold the shore facing it.', k: 'own', o: [['Send an envoy', 1, {}], ['Point the guns at it', 2, { eth: [0, 15] }]] },
    { t: 'They say you are the reflection. Raise stability to 70 to prove them wrong.', k: 'have', s: 'order', n: 70, o: [['Trade with them', null, { fx: { cr: .2 }, line: 'Their coins are dated next year.' }], ['Trade places', null, { fx: { sci: .1, inf: .15, stab: -5 }, path: 5, line: 'Everything is the same. The left-handed people are unhappy.' }]] },
    { t: 'They point theirs at you. Field an army of 25.', k: 'have', s: 'army', n: 25, o: [['Lower the guns', null, { fx: { stab: 8, org: .1 }, line: 'They lower theirs a moment before you do.' }], ['Fire', null, { units: [6, 3, 3], el: 'fire', line: 'The bay is empty. Your harbour is on fire.' }]] }] },
  { n: 'Signal from below', a: [6, 10], s: [
    { t: 'A mine has broken into a corridor. The lights came on. Send an army.', k: 'go', o: [['Go in', 1, { path: 6 }], ['Seal it', null, { fx: { guard: .4 }, el: 'rain', line: 'Something knocks, politely, for a week.' }]] },
    { t: 'The machine inside asks for power.', k: 'pay', c: { en: 120 }, o: [['Turn it on', 2, {}], ['Take it apart', null, { fx: { fac: .15, ma: .1 }, eth: [2, 10], line: 'It thanks you for the attention.' }]] },
    { t: 'It has been running a simulation of a farm, a war and a galaxy. It wants to compare notes. Make three discoveries.', k: 'gain', s: 'tech', n: 3, o: [['Compare notes', null, { fx: { sci: .2 }, relic: 1, line: 'It says your version has better music.' }], ['Ask who is playing', null, { fx: { ae: .4, inf: .2 }, path: 3, line: 'It changes the subject.' }]] }] },
  { n: 'A crown of thorns', a: [2, 9], s: [
    { t: 'A child is born with your enemy’s birthmark and your grandmother’s eyes. Meet another people and keep the peace for two minutes.', k: 'wait', n: 120, o: [['Raise them as your own', 1, {}], ['Send them across the border', 2, {}]] },
    { t: 'They grow up fast and argue well. Complete two focuses.', k: 'gain', s: 'foc', n: 2, o: [['Name them heir', null, { fx: { stab: 8, vote: .4 }, line: 'The first decree is about bedtimes.' }], ['Give them an army', null, { fx: { xp: .4, gdmg: .06 }, units: [4, 2, 1], eth: [0, 12], line: 'They never lose. They never sleep either.' }]] },
    { t: 'They now rule there. They write often. Hold a network of 40 abroad.', k: 'have', s: 'net', n: 40, o: [['Write back', null, { fx: { spy: .3, inf: .2 }, line: 'The letters are mostly about cats.' }], ['Call in the favour', null, { give: { cr: 260 }, fx: { guard: .3 }, line: 'It is paid in full, with a drawing.' }]] }] },
  { n: 'The last lighthouse', a: [7, 10], s: [
    { t: 'A lamp blinks from a dead star. Reach out to another world.', k: 'have', s: 'worlds', n: 2, o: [['Answer the lamp', 1, {}], ['Follow the beam', 2, { path: 6 }]] },
    { t: 'The keeper has been alone for a very long time. Send supplies.', k: 'pay', c: { fo: 150, en: 60 }, o: [['Relieve the keeper', null, { fx: { claim: -.2, speed: .15 }, relic: 1, line: 'They sleep for nine days, then ask who won the war. Any war.' }]] },
    { t: 'The beam points at something hiding. Command a fleet of 300.', k: 'have', s: 'fleet', n: 300, o: [['Turn the lamp on it', null, { fx: { dmg: .15 }, line: 'It leaves. You never do find out what it was.' }], ['Turn the lamp off', null, { fx: { hp: .1, spy: .4 }, path: 5, line: 'In the dark, you are the thing that hides.' }]] }] },
  { n: 'The river’s wedding', a: [0, 5], s: [
    { t: 'The river has proposed to the capital. Have rain fall on your land, or raise three farms while you wait.', k: 'have', s: 'wet', n: 1, o: [['Accept', 1, { eth: [2, -10] }], ['Ask for a dowry', null, { give: { fo: 80, cr: 50 }, eth: [0, -5], line: 'It arrives all at once, and so do the fish.' }]] },
    { t: 'The guest list is long. Grow to eight territories.', k: 'have', s: 'tiles', n: 8, o: [['Marry in spring', null, { fx: { fo: .15, stab: 6 }, ley: 1, line: 'The vows are mostly gurgling. Everyone cries.' }], ['Marry in flood', null, { fx: { ae: .25, fo: .08 }, el: 'rain', path: 2, line: 'Nobody’s shoes survive.' }]] }] },
];
if (typeof module !== 'undefined') module.exports = { CROSS, GODS, CRISES, ETHOS, NATURE, STATE, EPITHET, VOWS, QUESTS, PATHS, FINDS, PERKS, CONFLUX, ELEM, REACT, OMENS, ORIGINS, RELICS, LAIRS, BRANCH };

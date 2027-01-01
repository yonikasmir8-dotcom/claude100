// The construction bench: a small CAD tool. Mechanical parts go on hardpoints, electronics on a two-sided board joined by copper.
// The first half is pure logic (bench.test.js runs it in Node); the second half is the screen.
const Bench = (() => {
// ---------- parts ----------
// slot: hardpoint it fits, or none for board parts. v [min,max] volts it accepts, W draw, heat made (over 10 needs a heat sink touching it).
// pins [kind,x,y] inside a w x h footprint: out power source, in power, sig needs a controller, ctl controller line, mi/mo motor, li/lo laser.
const IO = [['in', 0, 1], ['sig', 1, 1]];
const COMPS = [
  { id: 'cell', slot: 'pack', name: 'AA cell box', tag: 'AA 6V', cost: 3, mass: .3, volts: 6, max: 45, E: 2150, note: 'Six volts, so no regulator needed.' },
  { id: 'lipo', slot: 'pack', name: 'Laptop pack', tag: '12V', cost: 60, mass: .9, volts: 12, max: 260, E: 22e3, note: 'Small parts need a 5 V regulator on this.' },
  { id: 'lion', slot: 'pack', name: 'Car battery pack', tag: '24V', cost: 900, mats: { copper: 4 }, mass: 3, volts: 24, max: 1300, E: 11e4, note: 'Serious power, serious burns.' },
  { id: 'fuelcell', slot: 'pack', name: 'Fuel cell', tag: 'FC 24V', cost: 14e3, mats: { copper: 8 }, mass: 5, volts: 24, max: 3200, E: 32e4, note: 'The longest runs you can get.' },
  { id: 'm1', slot: 'motor', name: 'Toy motors', tag: 'M1', cost: 4, mass: .2, v: [5, 13], W: 20, speed: 9.2, bears: 1.7, lift: 6, note: 'From four broken fans.' },
  { id: 'm2', slot: 'motor', name: 'Brushless motors', tag: 'M2', cost: 240, mats: { copper: 2 }, mass: .8, v: [10, 26], W: 110, speed: 14, bears: 5, lift: 20, note: 'Quick, quiet and efficient.' },
  { id: 'm3', slot: 'motor', name: 'Hub motors', tag: 'M3', cost: 2600, mats: { copper: 6, iron: 4 }, mass: 2.4, v: [20, 26], W: 420, speed: 19.5, bears: 16, lift: 50, note: 'The fastest set there is.' },
  { id: 'm4', slot: 'motor', name: 'Heavy actuators', tag: 'M4', cost: 7500, mats: { copper: 8, iron: 10 }, mass: 14, v: [20, 26], W: 800, speed: 15, bears: 75, lift: 60, types: ['rover', 'exo'], note: 'Legs for a suit, or wheels for a hauler.' },
  { id: 'claw', slot: 'arm', name: 'Servo claw', tag: 'CLAW', cost: 5, mass: .2, v: [4, 7], W: 2, lift: 4, note: 'Picks up what the motors can carry.' },
  { id: 'winch', slot: 'arm', name: 'Winch', tag: 'WINCH', cost: 220, mats: { iron: 2 }, mass: .9, v: [10, 26], W: 25, lift: 13, note: 'Hauls loads up on a cable.' },
  { id: 'manip', slot: 'arm', name: 'Manipulator arm', tag: 'ARM', cost: 2800, mats: { iron: 6, copper: 2 }, mass: 2.6, v: [20, 26], W: 90, lift: 32, note: 'Six joints and a firm grip.' },
  { id: 'las1', slot: 'laser', name: 'Disc burner laser', tag: 'LAS1', cost: 20, mass: .1, W: 10, laser: 1, dps: 4, note: 'Cuts thin metal and stings raiders. Needs a laser driver.' },
  { id: 'las2', slot: 'laser', name: 'Cutting laser', tag: 'LAS2', cost: 2400, mats: { crystal: 1 }, mass: 1.2, W: 180, laser: 2, dps: 14, note: 'Cuts anything. Needs a laser driver.' },
  { id: 'gun1', slot: 'weapon', name: 'Pulse gun', tag: 'PULSE', cost: 380, mats: { copper: 3, iron: 2 }, mass: .7, v: [10, 26], W: 45, dps: 12, note: 'Three times the sting of a disc burner.' },
  { id: 'gun2', slot: 'weapon', name: 'Heavy pulse cannon', tag: 'CANNON', cost: 8200, mats: { copper: 10, iron: 8, crystal: 1 }, mass: 3, v: [20, 26], W: 260, dps: 42, note: 'For things that shoot first.' },
  { id: 'weld', slot: 'tool', name: 'Arc welder', tag: 'WELD', cost: 650, mats: { copper: 3 }, mass: 1.4, v: [10, 26], W: 70, note: 'Needed to assemble machines on other worlds.' },
  { id: 'net', slot: 'cargo', name: 'Cargo net', cost: 12, mass: .1, lift: 4, note: 'Four more units of load.' },
  { id: 'rack', slot: 'cargo', name: 'Cargo rack', cost: 480, mats: { iron: 4 }, mass: 1.2, lift: 14, note: 'Fourteen more units of load.' },
  { id: 'shell', slot: 'armour', name: 'Bottle plastic shell', cost: 8, mass: .15, hp: 15, note: 'Better than nothing.' },
  { id: 'plate', slot: 'armour', name: 'Steel plates', cost: 260, mats: { iron: 8 }, mass: 2.2, hp: 45, note: 'Cut from a bus.' },
  { id: 'shieldp', slot: 'armour', name: 'Shield plate', cost: 1400, mats: { iron: 6, copper: 4 }, mass: 1.6, hp: 62, note: 'Layered against pulse fire, lighter than bus steel.' },
  { id: 'ceram', slot: 'armour', name: 'Ceramic armour', cost: 3e3, mats: { sand: 10 }, mass: 2, hp: 80, note: 'Heat shield tiles, second life.' },
  { id: 'life', slot: 'life', name: 'Life support', tag: 'LIFE', cost: 15e3, mats: { copper: 4, glass: 2 }, mass: 9, v: [10, 14], W: 60, note: 'Air, heat and a small fan that rattles. Runs on 12 V.' },

  { id: 'mcu1', name: 'Kettle controller', tag: 'MCU', cost: 5, mass: .05, w: 4, h: 3, v: [4, 7], W: 1, ports: 6, pins: [['in', 0, 0], ['ctl', 3, 0], ['ctl', 3, 2]], note: 'Runs six things at once.' },
  { id: 'mcu2', name: 'Flight computer', tag: 'FCU', cost: 320, mats: { copper: 1 }, mass: .1, w: 4, h: 4, v: [4, 7], W: 6, ports: 14, heat: 6, pins: [['in', 0, 0], ['ctl', 3, 0], ['ctl', 3, 3], ['ctl', 0, 3]], note: 'Runs fourteen, and steadies the flight.' },
  { id: 'reg5', name: '5 V regulator', tag: 'REG 5V', cost: 6, mass: .02, w: 3, h: 2, v: [7, 26], give: 5, max: 80, loss: .25, pins: [['in', 0, 1], ['out', 2, 1]], note: 'Turns 12 or 24 V into 5 V for small parts.' },
  { id: 'reg12', name: '12 V regulator', tag: 'REG 12V', cost: 90, mass: .1, w: 3, h: 2, v: [16, 26], give: 12, max: 600, loss: .1, pins: [['in', 0, 1], ['out', 2, 1]], note: 'Turns 24 V into 12 V.' },
  { id: 'drv1', name: 'Motor driver', tag: 'DRV', cost: 4, mass: .03, w: 3, h: 3, v: [5, 13], W: 1, max: 60, loss: .1, pins: [['in', 0, 0], ['sig', 0, 2], ['mo', 2, 1]], note: 'Feeds motors up to 60 W.' },
  { id: 'drv2', name: 'Power motor driver', tag: 'PWR DRV', cost: 190, mats: { copper: 1 }, mass: .2, w: 4, h: 3, v: [10, 26], W: 4, max: 900, loss: .035, pins: [['in', 0, 0], ['sig', 0, 2], ['mo', 3, 1]], note: 'Feeds motors up to 900 W. Gets hot with big ones.' },
  { id: 'ldrv', name: 'Laser driver', tag: 'LAS DRV', cost: 12, mass: .05, w: 3, h: 2, v: [5, 26], W: 1, max: 220, loss: .1, pins: [['in', 0, 0], ['sig', 0, 1], ['lo', 2, 1]], note: 'Feeds one cutting laser.' },
  { id: 'radio', name: 'Radio', tag: 'RADIO', cost: 6, mass: .03, w: 3, h: 2, v: [4, 7], W: 1, pins: [['in', 0, 1], ['sig', 2, 1]], note: 'Without it nobody can steer a drone or rover.' },
  { id: 'sonar', name: 'Salvage scanner', tag: 'SCAN', cost: 9, mass: .04, w: 2, h: 2, v: [4, 7], W: 1, scan: 1, pins: IO, note: 'Pings nearby wrecks.' },
  { id: 'lidar', name: 'Lidar', tag: 'LIDAR', cost: 700, mass: .3, w: 3, h: 3, v: [10, 14], W: 14, heat: 5, scan: 2, pins: [['in', 0, 2], ['sig', 2, 2]], note: 'Sees twice as far. Runs on 12 V.' },
  { id: 'jam', name: 'Jammer', tag: 'JAM', cost: 520, mats: { copper: 2 }, mass: .2, w: 2, h: 2, v: [10, 14], W: 18, heat: 4, pins: IO, note: 'Raiders notice you later and aim worse. Runs on 12 V.' },
  { id: 'gyro', name: 'Gyroscope', tag: 'GYRO', cost: 70, mass: .03, w: 2, h: 2, v: [4, 7], W: 1, pins: IO, note: 'Steadier and a little faster.' },
  { id: 'alt', name: 'Altimeter', tag: 'ALT', cost: 45, mass: .02, w: 2, h: 2, v: [4, 7], W: 1, pins: IO, note: 'Tells a rocket how high it is.' },
  { id: 'fuse', name: 'Parachute igniter', tag: 'CHUTE', cost: 40, mass: .02, w: 2, h: 2, v: [4, 13], W: 2, pins: IO, note: 'With an altimeter, opens the parachute for you.' },
  { id: 'relay', name: 'Booster relay', tag: 'BOOST', cost: 400, mass: .05, w: 2, h: 2, v: [4, 13], W: 2, pins: IO, note: 'Drops empty boosters for you.' },
  { id: 'valve', name: 'Throttle valve', tag: 'VALVE', cost: 900, mass: .2, w: 2, h: 2, v: [10, 14], W: 12, pins: IO, note: 'With an altimeter, eases off in thick air. Runs on 12 V.' },
  { id: 'cap', name: 'Burst capacitor', tag: 'CAP', cost: 30, mass: .1, w: 2, h: 2, v: [4, 26], W: 0, pins: [['in', 0, 1]], note: 'On the pack line, lets the pack give 30% more.' },
  { id: 'bank', name: 'Capacitor bank', tag: 'CAP BANK', cost: 260, mats: { copper: 3 }, mass: .5, w: 3, h: 2, v: [4, 26], W: 8, burst: 1.5, pins: [['in', 0, 1]], note: 'Lasers and guns hit half as hard again.' },
  { id: 'sink', name: 'Heat sink', cost: 3, mass: .1, w: 2, h: 2, cool: 20, pins: [], note: 'Place it touching a hot part. No wires.' },
  { id: 'can', name: 'Shielding can', tag: 'SHIELD', cost: 110, mats: { iron: 1 }, mass: .2, w: 3, h: 2, hp: 10, pins: [], note: 'Protects the board from dust and radiation. No wires.' },
];
const K = Object.fromEntries(COMPS.map(c => [c.id, c]));
const SLOTS = { pack: 'Battery', motor: 'Motors', arm: 'Arm', laser: 'Laser', weapon: 'Weapon', tool: 'Tool', cargo: 'Cargo', armour: 'Armour', life: 'Life support' };
const USUAL = ['pack', 'motor', 'arm', 'laser', 'weapon', 'tool', 'cargo', 'armour'];
const RIGS = {
  drone: { name: 'Drone', slots: USUAL, need: ['pack', 'motor'], k: 1, bodies: [
    { name: 'Coat-hanger frame', cost: 10, cols: 18, rows: 11, mass: .5, hp: 30, lift: 2 }, { name: 'Aluminium frame', cost: 420, mats: { iron: 4 }, cols: 21, rows: 12, mass: 1.1, hp: 42, lift: 6 }, { name: 'Carbon frame', cost: 5200, mats: { copper: 4, glass: 2 }, cols: 25, rows: 14, mass: 1.6, hp: 60, lift: 16 }] },
  rover: { name: 'Rover', slots: USUAL, need: ['pack', 'motor'], k: .8, bodies: [
    { name: 'Skateboard chassis', cost: 12, cols: 18, rows: 11, mass: .7, hp: 40, lift: 3 }, { name: 'Six-wheel chassis', cost: 900, mats: { iron: 8 }, cols: 21, rows: 12, mass: 3, hp: 60, lift: 10 }, { name: 'Expedition chassis', cost: 9e3, mats: { iron: 20, copper: 4 }, cols: 25, rows: 14, mass: 7, hp: 70, lift: 18 }] },
  exo: { name: 'Exosuit', slots: [...USUAL, 'life'], need: ['pack', 'motor', 'arm', 'life'], k: .7, bodies: [
    { name: 'Walker suit', cost: 32e3, mats: { iron: 30, copper: 12 }, cols: 23, rows: 13, mass: 30, hp: 70, lift: 12 }, { name: 'Titan suit', cost: 11e4, mats: { iron: 60, copper: 24, crystal: 4 }, cols: 25, rows: 14, mass: 38, hp: 70, lift: 28 }] },
  guide: { name: 'Guidance computer', slots: ['pack'], need: ['pack'], k: 0, bodies: [
    { name: 'Lunchbox case', cost: 40, cols: 15, rows: 10, mass: .3, hp: 20, lift: 0 }, { name: 'Sealed avionics bay', cost: 1200, mats: { copper: 4 }, cols: 22, rows: 12, mass: 1, hp: 40, lift: 0 }] },
};
const BASIC = { slots: { pack: 'cell', motor: 'm1', arm: 'claw', laser: 'las1' }, board: ['mcu1', 'drv1', 'radio', 'sonar', 'ldrv'] };
const TEMPLATES = {
  drone: BASIC, rover: BASIC,
  exo: { slots: { pack: 'lion', motor: 'm4', arm: 'manip', tool: 'weld', life: 'life' }, board: ['mcu2', 'drv2', 'reg5', 'reg12', 'sonar', 'sink'] },
  guide: { slots: { pack: 'cell' }, board: ['mcu1', 'gyro', 'alt'] },
};
const FIX = { pack: [0, 1], tool: [0, 4], weapon: [0, 7], life: [0, 10], motor: [1, 1], arm: [1, 4], laser: [1, 7] }; // [side, row] of each hardpoint's plug

// ---------- geometry ----------
const bodyOf = (rig, type) => RIGS[type].bodies[Math.max(0, Math.min(RIGS[type].bodies.length, rig.level || 1) - 1)];
const turn = ([k, x, y], w, h, r) => r === 1 ? [k, h - 1 - y, x] : r === 2 ? [k, w - 1 - x, h - 1 - y] : r === 3 ? [k, y, w - 1 - x] : [k, x, y];
function laid(b, i) { const c = K[b.id], r = b.r & 3; return { c, i, key: 'b' + i, x: b.x, y: b.y, r, w: r & 1 ? c.h : c.w, h: r & 1 ? c.w : c.h, pins: c.pins.map(p => { const [k, x, y] = turn(p, c.w, c.h, r); return { k, x: b.x + x, y: b.y + y }; }) }; }
// Everything on the board: plugs for the fitted hardpoints, then the placed parts.
function parts(rig, type) {
  const B = bodyOf(rig, type), out = [];
  for (const s of RIGS[type].slots) {
    const c = K[rig.slots[s]], f = FIX[s]; if (!c || !f) continue;
    const kinds = s === 'pack' ? ['out'] : s === 'motor' ? ['mi'] : s === 'laser' ? ['li'] : ['in', 'sig'], x = f[0] ? B.cols - 2 : 0;
    out.push({ c, key: s, plug: s, x, y: f[1], r: 0, w: 2, h: 2, pins: kinds.map((k, n) => ({ k, x: x + (f[0] ? 0 : 1), y: f[1] + n })) });
  }
  rig.board.forEach((b, i) => { if (K[b.id] && !K[b.id].slot) out.push(laid(b, i)); });
  return out;
}
const hits = (a, b, gap = 0) => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;
const plugSpots = (type, B) => RIGS[type].slots.filter(s => FIX[s]).map(s => ({ s, x: FIX[s][0] ? B.cols - 2 : 0, y: FIX[s][1], w: 2, h: 2 }));
function fits(rig, type, b, skip = -1) {
  const B = bodyOf(rig, type), me = laid(b, -1); if (me.x < 0 || me.y < 0 || me.x + me.w > B.cols || me.y + me.h > B.rows) return false;
  return !parts(rig, type).some(p => p.i !== skip && hits(me, p)) && !plugSpots(type, B).some(p => hits(me, p)); // plug spots stay free even when empty
}
function findSpot(rig, type, id) {
  const B = bodyOf(rig, type), ps = parts(rig, type), hot = K[id].cool && analyze(rig, type).parts.find(p => p.hot), list = [];
  for (let y = 0; y < B.rows; y++) for (let x = 2; x < B.cols; x++) { const b = { id, x, y, r: 0 }; if (fits(rig, type, b)) list.push(b); }
  if (hot) { const t = list.find(b => hits(laid(b), hot, 1)); if (t) return t; }
  const roomy = b => ps.every(p => !hits(laid(b), p, 2)) && b.x > 2 && b.x + K[id].w < B.cols - 2 && b.y; // leave lanes for copper
  return list.find(roomy) || list.find(b => ps.every(p => !hits(laid(b), p, 1))) || list[0] || null;
}

// ---------- circuit ----------
// Copper touching on one side joins. Pins go through both sides, and so do vias, stored as [x,y,x,y,2].
function wires(rig, type, ps) {
  const B = bodyOf(rig, type), up = new Int32Array(B.cols * B.rows * 2).map((_, i) => i), used = new Uint8Array(up.length), vias = new Set();
  const at = (x, y, l) => (y * B.cols + x) * 2 + l, root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, join = (a, b) => { up[root(a)] = root(b); };
  for (const [x1, y1, x2, y2, l = 0] of rig.traces) {
    if (l === 2) { const a = at(x1, y1, 0); used[a] = used[a + 1] = 1; join(a, a + 1); vias.add(a); continue; }
    const dx = Math.sign(x2 - x1), dy = Math.sign(y2 - y1); let x = x1, y = y1; used[at(x, y, l)] = 1;
    while (x !== x2 || y !== y2) { const a = at(x, y, l); x += dx; y += dy; used[at(x, y, l)] = 1; join(a, at(x, y, l)); }
  }
  for (const p of ps) for (const n of p.pins) { const a = at(n.x, n.y, 0); used[a] = used[a + 1] = 2; join(a, a + 1); vias.delete(a); }
  return { B, at, root, used, vias };
}
const FAMILY = { out: 'power', in: 'power', sig: 'signal', ctl: 'signal', mi: 'motor', mo: 'motor', li: 'laser', lo: 'laser' };
const names = a => [...new Set(a.map(p => p.c.name))].join(' and ');
function analyze(rig, type) {
  const ps = parts(rig, type), W = wires(rig, type, ps), nets = new Map(), faults = [], bad = (msg, ...on) => faults.push({ msg, on: on.map(p => p.key) });
  for (const p of ps) { p.load = 0; p.heat = 0; for (const n of p.pins) { n.net = W.root(W.at(n.x, n.y, 0)); if (!nets.has(n.net)) nets.set(n.net, { pins: [], src: [] }); nets.get(n.net).pins.push({ p, n }); } }
  const netOf = (p, k) => nets.get(p.pins.find(n => n.k === k)?.net), onNet = (net, k) => net ? net.pins.filter(q => q.n.k === k).map(q => q.p) : [];
  let short = false;
  for (const net of nets.values()) {
    net.family = FAMILY[net.pins[0].n.k];
    if (net.pins.some(q => FAMILY[q.n.k] !== net.family)) { short = net.short = true; bad(`Short circuit: ${names(net.pins.map(q => q.p))} ${new Set(net.pins.map(q => q.p)).size > 1 ? 'are joined by copper that should stay apart' : 'has copper across two different pins'}.`, ...net.pins.map(q => q.p)); }
  }
  // voltage spreads from the pack through the regulators
  const feed = (net, p, v) => { net.src.push(p); if (net.src.length > 1) { short = net.short = true; bad(`Short circuit: ${names(net.src)} feed the same copper.`, ...net.src); } else net.volts = v; };
  for (const p of ps) if (p.plug === 'pack') feed(netOf(p, 'out'), p, p.c.volts);
  const regs = ps.filter(p => p.c.give), live = new Set();
  for (let again = true; again;) { again = false; for (const p of regs) { const v = netOf(p, 'in').volts; if (!live.has(p) && v >= p.c.v[0] && v <= p.c.v[1]) { live.add(p); again = true; feed(netOf(p, 'out'), p, p.c.give); } } }
  for (const p of ps) {
    const net = netOf(p, 'in'); if (!net) continue; p.volts = net.volts; const [lo, hi] = p.c.v;
    if (!net.volts) bad(`${p.c.name} has no power.`, p);
    else if (net.volts > hi) bad(`${p.c.name} takes up to ${hi} V but gets ${net.volts} V. Put a ${hi < 10 ? 5 : 12} V regulator in between.`, p);
    else if (net.volts < lo) bad(`${p.c.name} needs at least ${lo} V but gets ${net.volts} V.`, p);
  }
  // motors and lasers are fed by their drivers
  for (const [plug, i, o] of [['motor', 'mi', 'mo'], ['laser', 'li', 'lo']]) for (const p of ps) if (p.plug === plug) {
    const d = onNet(netOf(p, i), o)[0]; if (!d) { bad(`${p.c.name}: not joined to a ${plug} driver.`, p); continue; }
    p.volts = d.volts; d.load += p.c.W;
    if (d.volts && p.c.v && (d.volts < p.c.v[0] || d.volts > p.c.v[1])) bad(`${p.c.name}: ${p.c.v[0]} to ${p.c.v[1]} V needed, but the driver passes on ${d.volts} V.`, p);
  }
  // signal lines
  const ctl = ps.filter(p => p.c.ports), talk = ps.filter(p => p.pins.some(n => n.k === 'sig'));
  for (const p of talk) { p.boss = onNet(netOf(p, 'sig'), 'ctl')[0]; if (!p.boss && ctl.length) bad(`${p.c.name} has no signal line to the controller.`, p); }
  for (const p of ctl) { const n = talk.filter(t => t.boss === p).length; if (n > p.c.ports) bad(`${p.c.name} can run ${p.c.ports} parts, not ${n}.`, p); }
  // load runs back to the pack
  const draw = p => p.c.give ? p.load / .9 : (p.c.W || 0) + p.load;
  const gather = (p, deep = 0) => { if (!short && deep < 9) for (const q of onNet(netOf(p, 'out'), 'in')) { if (q.c.give) { q.load = 0; if (live.has(q)) gather(q, deep + 1); } p.load += draw(q); } };
  const pack = ps.find(p => p.plug === 'pack');
  if (pack) {
    gather(pack); pack.max = pack.c.max * (onNet(netOf(pack, 'out'), 'in').some(p => p.c.id === 'cap') ? 1.3 : 1);
    if (pack.load > pack.max) bad(`Battery overloaded: ${pack.c.name} gives ${Math.round(pack.max)} W and the rig asks for ${Math.round(pack.load)} W.`, pack);
  }
  for (const p of ps) {
    if (p.c.loss && p.load > p.c.max) bad(`${p.c.name} is rated for ${p.c.max} W but carries ${Math.round(p.load)} W.`, p);
    p.heat = (p.c.heat || 0) + (p.c.loss || 0) * p.load; p.cool = 10 + ps.reduce((t, q) => t + (q.c.cool && hits(p, q, 1) ? q.c.cool : 0), 0);
    if (p.heat > p.cool) { p.hot = true; bad(`${p.c.name} runs too hot. Put a heat sink touching it.`, p); }
  }
  // what a rig cannot do without
  for (const s of RIGS[type].need) if (!K[rig.slots[s]]) bad(`Fit something at the ${SLOTS[s].toLowerCase()} hardpoint.`);
  if (!ctl.length) bad('The board needs a controller.');
  if (RIGS[type].k && type !== 'exo' && !ps.some(p => p.c.id === 'radio')) bad('The board needs a radio, or nobody can steer it.');
  return { parts: ps, nets, W, faults, short, pack };
}

// ---------- automatic routing ----------
function route(rig, type, from, to) { // breadth-first over both sides; from and to are net roots
  const ps = parts(rig, type), W = wires(rig, type, ps), { cols, rows } = W.B, n = cols * rows * 2, back = new Int32Array(n).fill(-2), q = [];
  for (let i = 0; i < n; i++) if (W.used[i] && W.root(i) === W.root(from)) { back[i] = -1; q.push(i); }
  const goal = new Set(to.map(W.root));
  for (let h = 0; h < q.length; h++) {
    const i = q[h];
    if (W.used[i] && goal.has(W.root(i))) { const pts = []; for (let k = i; k >= 0; k = back[k]) pts.push([(k >> 1) % cols, (k >> 1) / cols | 0, k & 1]); return compress(pts); }
    const x = (i >> 1) % cols, y = (i >> 1) / cols | 0, l = i & 1;
    for (const [a, b, c] of l ? [[x, y + 1, 1], [x, y - 1, 1], [x + 1, y, 1], [x - 1, y, 1], [x, y, 0]] : [[x + 1, y, 0], [x - 1, y, 0], [x, y + 1, 0], [x, y - 1, 0], [x, y, 1]]) {
      if (a < 0 || b < 0 || a >= cols || b >= rows) continue; const k = W.at(a, b, c);
      if (back[k] === -2 && (!W.used[k] || goal.has(W.root(k)))) { back[k] = i; q.push(k); }
    }
  }
  return null;
}
function compress(pts) { // grid steps to straight segments [x1,y1,x2,y2,side], with a via where the side changes
  const out = []; let s = pts[0];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], c = pts[i + 1];
    if (b[2] !== a[2]) { out.push([b[0], b[1], b[0], b[1], 2]); s = b; continue; }
    if (!c || c[2] !== b[2] || c[0] - b[0] !== b[0] - a[0] || c[1] - b[1] !== b[1] - a[1]) { out.push([s[0], s[1], b[0], b[1], b[2]]); s = b; }
  }
  return out;
}
// Routes every pin to something that suits it, trying a few orders. only: limit to one part's pins, keeping other copper.
function autoRoute(rig, type, only) {
  let best = null, seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const rank = j => j.k !== 'in' ? 3 : !j.p.c.give ? 2 : j.p.c.give > 6 ? 0 : 1, WANT = { sig: 'ctl', mi: 'mo', li: 'lo' };
  for (let t = 0; t < (only ? 1 : 24); t++) {
    const r = { ...rig, traces: only ? [...rig.traces] : [] };
    const jobs = parts(r, type).flatMap(p => p.pins.filter(n => n.k === 'in' || WANT[n.k]).map(n => ({ key: p.key, k: n.k, o: t ? rnd() : 0, p }))).filter(j => !only || j.key === only).sort((a, b) => rank(a) - rank(b) || a.o - b.o);
    for (const j of jobs) {
      const a = analyze(r, type), p = a.parts.find(q => q.key === j.key), pin = p.pins.find(n => n.k === j.k), net = a.nets.get(pin.net); let to;
      if (j.k === 'in') { if (net.volts) continue; const ok = a.parts.flatMap(q => q.pins.filter(n => n.k === 'out' && q !== p && a.nets.get(n.net).volts >= p.c.v[0] && a.nets.get(n.net).volts <= p.c.v[1]).map(n => ({ q, n }))).sort((x, y) => (y.q.plug ? 1 : 0) - (x.q.plug ? 1 : 0)); to = ok.slice(0, 1).map(o => o.n.net); }
      else { if (net.pins.some(q => q.n.k === WANT[j.k])) continue; to = a.parts.flatMap(q => q.pins.filter(n => n.k === WANT[j.k]).map(n => n.net)); }
      const path = to.length && route(r, type, pin.net, to); if (path) r.traces.push(...path);
    }
    const n = analyze(r, type).faults.length, len = r.traces.reduce((s, [a, b, c, d]) => s + Math.abs(a - c) + Math.abs(b - d), 0);
    if (!best || n < best.n || n === best.n && len < best.len) best = { n, len, traces: r.traces };
    if (!n && t > 5) break;
  }
  return best.traces;
}

// ---------- results ----------
function stats(rig, type) {
  const a = analyze(rig, type), B = bodyOf(rig, type), fit = RIGS[type].slots.map(s => K[rig.slots[s]]).filter(Boolean), all = [...fit, ...rig.board.map(b => K[b.id]).filter(Boolean)], has = id => all.some(c => c.id === id);
  const mass = B.mass + all.reduce((t, c) => t + c.mass, 0), m = K[rig.slots.motor], arm = K[rig.slots.arm], las = K[rig.slots.laser], faults = a.faults.map(f => f.msg);
  if (m && mass > m.bears * 2) faults.push(`Too heavy: ${mass.toFixed(1)} kg, and ${m.name.toLowerCase()} bear ${m.bears * 2} kg.`);
  const ok = !faults.length, rest = ['laser', 'weapon', 'tool'].reduce((t, s) => t + (K[rig.slots[s]]?.W || 0) * .7, m ? m.W * .35 : 0), used = (a.pack?.load || 0) - rest; // tools and full throttle are not on all the time
  const base = { ok, faults, mass: +mass.toFixed(2), cool: Math.max(0, Math.round(Math.min(...a.parts.map(p => p.cool - p.heat), 99))), modules: all.map(c => c.id), watts: Math.round(a.pack?.load || 0), watch: a };
  if (type === 'guide') return { ...base, hold: ok ? +((has('gyro') ? .2 + (has('can') ? .1 : 0) + (has('alt') ? .05 : 0) : 0) + (has('mcu2') ? .15 : 0)).toFixed(2) : 0, autoChute: ok && has('alt') && has('fuse'), autoThrottle: ok && has('alt') && has('valve'), autoBoost: ok && has('relay'), peakReadout: ok && has('alt') && has('mcu2') };
  const trim = m ? Math.max(.4, Math.min(1.12, Math.sqrt(m.bears / mass))) : 0;
  return { ...base, speed: m ? +Math.min(24, m.speed * trim * RIGS[type].k * (has('gyro') ? 1.05 : 1) * (has('mcu2') ? 1.05 : 1)).toFixed(1) : 0,
    lift: Math.round(Math.min(60, m ? m.lift : 0, B.lift + (arm?.lift || 0) + (K[rig.slots.cargo]?.lift || 0))), battery: a.pack?.load ? Math.round(Math.min(400, a.pack.c.E / Math.max(5, used))) : 0, armour: Math.min(150, B.hp + all.reduce((t, c) => t + (c.hp || 0), 0)),
    weapon: Math.round(all.reduce((t, c) => t + (c.dps || 0), 0) * (has('bank') ? K.bank.burst : 1)), jammer: has('jam'),
    tools: { arm: !!arm, laser: las ? las.laser : 0, scanner: Math.max(0, ...all.map(c => c.scan || 0)), welder: has('weld') } };
}
const blank = () => ({ level: 1, slots: {}, board: [], traces: [] });
function fromTemplate(type, level = 1) {
  const rig = { ...blank(), level, slots: { ...TEMPLATES[type].slots } };
  for (const id of TEMPLATES[type].board) { if (K[id].cool) rig.traces = autoRoute(rig, type); const b = findSpot(rig, type, id); if (b) rig.board.push(b); }
  rig.traces = autoRoute(rig, type); return rig;
}
const starter = () => ({ rigs: { drone: fromTemplate('drone'), rover: fromTemplate('rover'), exo: null, guide: null }, comps: {} });
// Takes destroyed parts off a rig. Copper stays, ready for replacements.
function repair(save, type, lost) { const rig = save.rigs[type]; if (!rig) return; for (const id of lost) { const s = K[id]?.slot; if (s) { if (rig.slots[s] === id) delete rig.slots[s]; } else { const i = rig.board.findIndex(b => b.id === id); if (i >= 0) rig.board.splice(i, 1); } } }
// Parts come from stock first, then cash and materials. Each returns '' or what is missing.
function lacks(save, cost, mats = {}) { const out = Object.keys(mats).filter(k => (save.mats[k] || 0) < mats[k]).map(k => `${mats[k] - (save.mats[k] || 0)} ${k}`); if (save.cash < cost) out.unshift('$' + Math.ceil(cost - save.cash).toLocaleString('en-US')); return out.length ? `You still need ${out.join(', ')}.` : ''; }
function pay(save, cost, mats = {}) { const why = lacks(save, cost, mats); if (why) return why; save.cash -= cost; for (const k in mats) save.mats[k] -= mats[k]; return ''; }
function take(save, id) { if (save.comps[id] > 0) { save.comps[id]--; return ''; } return pay(save, K[id].cost, K[id].mats); }
const give = (save, id) => { save.comps[id] = (save.comps[id] || 0) + 1; };

// ---------- screen ----------
const api = { COMPS, RIGS, SLOTS, active: false, starter, stats, analyze, repair, autoRoute, fromTemplate, _test: { K, fits, findSpot, take, blank, TEMPLATES }, open, close };
let ui; // everything that exists only while the bench is open
const COL = { out: '#ff6a5a', in: '#ff6a5a', sig: '#7fd6c2', ctl: '#7fd6c2', mi: '#ffb13d', mo: '#ffb13d', li: '#d49bff', lo: '#d49bff' };
const PIN = { out: 'power out', in: 'power in', sig: 'signal', ctl: 'controller', mi: 'motor in', mo: 'motor out', li: 'laser in', lo: 'laser out' };
const snd = (k, ...a) => { if (typeof Snd !== 'undefined') Snd[k]?.(...a); };
const cash = c => '$' + Math.round(c).toLocaleString('en-US'), cost = c => cash(c.cost) + Object.entries(c.mats || {}).map(([k, n]) => `, ${n} ${k}`).join('');
const small = () => innerWidth <= 900;
const CSS = `
#bn{position:fixed;inset:0;z-index:40;background:#0c1614;color:#e9f2ea;font:16px/1.35 Barlow,system-ui,sans-serif;display:grid;grid-template:auto minmax(0,1fr)/300px minmax(0,1fr) 300px;gap:8px;padding:8px}
#bn *{box-sizing:border-box;min-width:0}#bn p,#bn h2,#bn h3{margin:0}#bn [hidden]{display:none!important}
#bn h2,#bn h3{font-family:"Barlow Condensed",Barlow,sans-serif;font-weight:700;line-height:1.1;font-size:22px}#bn h3{font-size:18px;margin-top:8px}
#bn button{font:600 15px/1.15 Barlow,system-ui,sans-serif;color:#e9f2ea;background:#24403a;border:0;border-radius:8px;min-height:44px;padding:4px 12px;cursor:pointer}
#bn button:hover{background:#2f544c}#bn button:disabled{opacity:.4;cursor:default}#bn button[aria-pressed=true]{background:#7fd6c2;color:#0c1614}
#bn .hot{background:#ff6a2b;color:#1b0d05}#bn .hot:hover{background:#ff8349}#bn :focus-visible{outline:3px solid #fff;outline-offset:1px}
#bn header{grid-column:1/-1;display:flex;gap:6px;align-items:center;flex-wrap:wrap}#bn header h2{margin-right:8px}#bn header .sp{flex:1;text-align:right}
#bn .pn{background:#13211e;border-radius:12px;display:flex;flex-direction:column;overflow:hidden}
#bn-view{position:relative;flex:1;min-height:180px;overflow:hidden}#bn-view canvas{display:block;width:100%;height:100%;touch-action:none}
#bn #bn-view .hp{position:absolute;transform:translate(-50%,-50%);min-height:28px;font-size:13px;padding:3px 9px;border-radius:14px;background:#0c1614d9;white-space:nowrap}
#bn-view .hp::after{content:"";position:absolute;inset:-8px 0}#bn #bn-view .hp.no{color:#ffb13d}#bn #bn-view .hp[aria-pressed=true]{background:#7fd6c2;color:#0c1614}
#bn-stats{padding:10px 12px;display:grid;gap:4px;font-size:14px}#bn-stats div{display:grid;grid-template-columns:64px 1fr 62px;gap:8px;align-items:center}#bn-stats i{height:8px;border-radius:4px;background:#0c1614;overflow:hidden}#bn-stats i b{display:block;height:100%;background:#7fd6c2}#bn-stats span{text-align:right}
.bn-row{display:flex;gap:5px;flex-wrap:wrap;padding:8px}#bn .bn-row button{padding:4px 9px}
#bn-pcb{flex:1;overflow:auto;background:#0c1614;min-height:120px;display:flex}#bn-pcb svg{display:block;margin:auto;flex:none;touch-action:none;user-select:none;-webkit-user-select:none}
#bn-chk{padding:8px 12px;font-size:15px;max-height:112px;min-height:38px;overflow:auto;border-top:1px solid #24403a}#bn-chk li{margin:0 0 3px;color:#ffb9a0}#bn-chk ul{margin:0;padding-left:18px}#bn-chk .ok{color:#9ff0c0}
#bn-lib{overflow-y:auto;flex:1;padding:4px 10px 10px;display:flex;flex-direction:column;gap:6px}#bn-lib button{text-align:left;padding:8px 10px;flex:none;display:block;font-weight:400}#bn-lib b{display:flex;justify-content:space-between;gap:8px;font-size:15px}#bn-lib b span:last-child{text-align:right}#bn-lib small{font-size:13px;display:block;opacity:.85}#bn-lib .on{outline:2px solid #7fd6c2}
#bn-info{padding:10px 12px;border-bottom:1px solid #24403a;font-size:14px;min-height:84px}#bn .say{color:#ffb13d;font-weight:600}
#bn .pin{font-size:13px;display:inline-block;margin-right:8px}#bn .pin::before{content:"";display:inline-block;width:9px;height:9px;border-radius:50%;background:var(--c);margin-right:4px}
#bn-tabs2{display:none;grid-column:1/-1;gap:6px}#bn-tabs2 button{flex:1}
@keyframes bnflow{to{stroke-dashoffset:-2}}@keyframes bnhot{50%{opacity:.25}}#bn.test .flow{animation:bnflow .35s linear infinite}#bn.test .glow{animation:bnhot 1.2s ease-in-out infinite}
@media(max-width:900px){#bn{grid-template:auto auto minmax(0,1fr)/minmax(0,1fr);padding:6px;gap:6px}#bn-tabs2{display:flex}#bn .pn{display:none}#bn[data-pane=rig] .rig,#bn[data-pane=board] .brd,#bn[data-pane=parts] .lib{display:flex}#bn header h2{display:none}#bn header button{flex:1 1 auto;padding:4px 8px;font-size:14px}#bn header .sp{flex:1 0 100%;order:9;text-align:left;font-size:14px}.bn-row{padding:6px;gap:5px}#bn .bn-row button{padding:4px 8px;font-size:14px;flex:1 1 auto}}
@media(prefers-reduced-motion:reduce){#bn.test .flow,#bn.test .glow{animation:none}}`;

function open(save, { onChange = () => {}, type = 'drone' } = {}) {
  if (ui) close();
  save.rigs ||= starter().rigs; save.comps ||= {}; save.mats ||= {};
  const el = document.createElement('div'); el.id = 'bn'; el.dataset.pane = 'board'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Construction bench');
  el.innerHTML = `<style>${CSS}</style><header><h2>Construction bench</h2>${Object.keys(RIGS).map(t => `<button data-type="${t}">${t === 'guide' ? 'Guidance' : RIGS[t].name}</button>`).join('')}<span class="sp" id="bn-cash"></span><button id="bn-x" class="hot">Done</button></header>
<div id="bn-tabs2">${[['rig', 'Rig'], ['board', 'Board'], ['parts', 'Parts']].map(([k, n]) => `<button data-pane="${k}">${n}</button>`).join('')}</div>
<section class="pn rig"><div id="bn-view"></div><div class="bn-row"><button id="bn-ex"></button><button id="bn-up"></button></div><div id="bn-stats"></div></section>
<section class="pn brd"><div class="bn-row">${[['sel', 'Select'], ['trace', 'Trace'], ['cut', 'Cut trace']].map(([k, n]) => `<button data-tool="${k}">${n}</button>`).join('')}<button id="bn-side"></button><button id="bn-rot">Rotate</button><button id="bn-del">Remove</button><button id="bn-undo">Undo</button><button id="bn-zoom"></button></div>
<div id="bn-pcb" tabindex="0" role="group" aria-label="Circuit board. Arrow keys move the selected part, R rotates, Delete removes."></div><div id="bn-chk" role="status"></div><div class="bn-row"><button id="bn-auto">Auto-route</button><button id="bn-clear">Clear copper</button><button id="bn-tpl">Basic build</button><button id="bn-test" class="hot"></button></div></section>
<section class="pn lib"><div id="bn-info"></div><div id="bn-lib"></div></section>`;
  const back = document.activeElement; document.body.append(el);
  ui = { el, save, onChange, type: RIGS[type] ? type : 'drone', tool: 'sel', side: 0, sel: null, past: [], test: false, zoom: 1, say: '', explode: 1, $: id => el.querySelector('#bn-' + id), back };
  api.active = true; wire(); start3d(); draw(); ui.$('x').focus();
}
function close() {
  if (!ui) return; const u = ui; ui = null; api.active = false; cancelAnimationFrame(u.raf); u.ro.disconnect(); removeEventListener('keydown', u.onKey, true); clearInterval(u.tick);
  u.scene?.environment?.dispose(); u.el.remove(); dispatchEvent(new Event('resize')); u.back?.focus?.(); u.onChange(u.save);
}
const rigNow = () => ui.save.rigs[ui.type];
// Runs an edit with undo. The edit returns '' when done or the reason it was refused.
function edit(f, sound = 'click') {
  const { rigs, comps, cash, mats } = ui.save, before = JSON.stringify({ rigs, comps, cash, mats }), why = f();
  if (why) { Object.assign(ui.save, JSON.parse(before)); ui.say = why; snd('deny'); } else { ui.past.push(before); if (ui.past.length > 60) ui.past.shift(); ui.say = ''; ui.test = false; snd(sound); ui.onChange(ui.save); }
  draw(); return !why;
}
function choose(id) {
  const c = K[id], rig = rigNow(), { save } = ui, sound = save.comps[id] ? 'clunk' : 'buy';
  return c.slot ? edit(() => { const old = rig.slots[c.slot]; if (old === id) return 'That is already fitted.'; const why = take(save, id); if (why) return why; if (old) give(save, old); rig.slots[c.slot] = id; ui.sel = c.slot; return ''; }, sound)
    : edit(() => { const b = findSpot(rig, ui.type, id); if (!b) return 'There is no room left on this board.'; const why = take(save, id); if (why) return why; rig.board.push(b); ui.sel = 'b' + (rig.board.length - 1); ui.tool = 'sel'; return ''; }, sound);
}
const selBoard = () => /^b\d/.test(ui.sel) ? +ui.sel.slice(1) : -1;
function remove() {
  const i = selBoard(), rig = rigNow();
  if (i >= 0) edit(() => { give(ui.save, rig.board[i].id); rig.board.splice(i, 1); ui.sel = null; return ''; }, 'clunk');
  else if (rig.slots[ui.sel]) edit(() => { give(ui.save, rig.slots[ui.sel]); delete rig.slots[ui.sel]; return ''; }, 'clunk');
}
function shift(dx, dy, dr = 0) { const i = selBoard(); if (i >= 0) edit(() => { const o = rigNow().board[i], b = { ...o, x: o.x + dx, y: o.y + dy, r: (o.r + dr) & 3 }; if (!fits(rigNow(), ui.type, b, i)) return 'That does not fit there.'; rigNow().board[i] = b; return ''; }); }
function undo() { if (!ui.past.length) return; Object.assign(ui.save, JSON.parse(ui.past.pop())); ui.sel = null; ui.test = false; ui.say = ''; snd('click'); ui.onChange(ui.save); draw(); }
function template() {
  edit(() => {
    const { save, type } = ui, t = TEMPLATES[type], old = rigNow(), b = RIGS[type].bodies[0];
    if (old) { Object.values(old.slots).forEach(id => give(save, id)); old.board.forEach(p => give(save, p.id)); } else { const why = pay(save, b.cost, b.mats); if (why) return `${b.name}: ${why}`; }
    for (const id of [...Object.values(t.slots), ...t.board]) { const why = take(save, id); if (why) return `${K[id].name}: ${why}`; }
    save.rigs[type] = fromTemplate(type, old?.level); ui.sel = null; return '';
  }, 'craft');
}
function levelUp() {
  edit(() => {
    const { save, type } = ui, rig = rigNow(), b = RIGS[type].bodies[rig ? rig.level : 0], why = pay(save, b.cost, b.mats); if (why) return why;
    if (!rig) { save.rigs[type] = blank(); return ''; }
    rig.level++; if (rig.board.some((p, i) => !fits(rig, type, p, i))) return 'A part sits where the new plugs go. Move it off the edge first.';
    rig.traces = autoRoute(rig, type); return ''; // the right-hand plugs moved, so the old copper no longer lines up
  }, 'craft');
}

function wire() {
  const { el, $ } = ui;
  el.onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.type) { ui.type = d.type; ui.sel = null; ui.test = false; ui.say = ''; snd('click'); draw(); }
    else if (d.pane) { el.dataset.pane = d.pane; snd('click'); draw(); }
    else if (d.tool) { ui.tool = d.tool; snd('click'); draw(); }
    else if (d.slot) { ui.sel = d.slot; el.dataset.pane = 'parts'; snd('click'); draw(); }
    else if (d.comp) { if (choose(d.comp) && small()) { el.dataset.pane = K[d.comp].slot ? 'rig' : 'board'; draw(); } }
    else if (d.act === 'route') edit(() => { const t = autoRoute(rigNow(), ui.type, ui.sel); if (t.length === rigNow().traces.length) return 'Nothing to route, or no clear path.'; rigNow().traces = t; return ''; }, 'solder');
    else if (d.act === 'all') { ui.sel = null; draw(); }
  };
  const on = (id, f) => { $(id).onclick = f; };
  $('x').onclick = e => { e.stopPropagation(); snd('click'); close(); };
  on('side', () => { ui.side ^= 1; draw(); }); on('rot', () => shift(0, 0, 1)); on('del', remove); on('undo', undo); on('zoom', () => { ui.zoom = ui.zoom === 1 ? 1.8 : 1; draw(); });
  on('auto', () => edit(() => { rigNow().traces = autoRoute(rigNow(), ui.type); return ''; }, 'solder')); on('clear', () => edit(() => { rigNow().traces = []; return ''; })); on('tpl', template); on('up', levelUp);
  on('ex', () => { ui.explode ^= 1; draw(); });
  on('test', () => { ui.test = !ui.test; if (ui.test) { const s = stats(rigNow(), ui.type); snd(s.ok ? 'craft' : s.watch.short ? 'zap' : 'alarm'); } draw(); });
  ui.tick = setInterval(() => { if (ui.test) readouts(); }, 250);
  ui.onKey = e => {
    e.stopPropagation(); // the game underneath must not react
    if (e.key === 'Escape') { e.preventDefault(); return close(); }
    if (e.key === 'Tab') { const f = [...el.querySelectorAll('button:not(:disabled),[tabindex="0"]')].filter(x => x.offsetParent), i = f.indexOf(document.activeElement); if (i < 0 || (e.shiftKey ? i === 0 : i === f.length - 1)) { e.preventDefault(); f.at(e.shiftKey ? -1 : 0)?.focus(); } return; }
    if (e.ctrlKey || e.metaKey) { if (e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); } return; }
    if (!rigNow()) return; const mv = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], k = e.key.toLowerCase();
    if (mv && selBoard() >= 0) { e.preventDefault(); shift(...mv); } else if (k === 'r') shift(0, 0, 1); else if (k === 'delete' || k === 'backspace') remove(); else if (k === 't') { ui.tool = ui.tool === 'trace' ? 'sel' : 'trace'; draw(); } else if (k === 'v') { ui.side ^= 1; draw(); }
  };
  addEventListener('keydown', ui.onKey, true); boardInput();
}

function boardInput() {
  const box = ui.$('pcb'); let g = null;
  const at = e => { const r = box.querySelector('svg').getBoundingClientRect(), u = r.width / (ui.B.cols + 1); return [(e.clientX - r.left) / u - 1, (e.clientY - r.top) / u - 1]; };
  const cell = e => at(e).map((v, i) => Math.max(0, Math.min((i ? ui.B.rows : ui.B.cols) - 1, Math.round(v)))), ghost = s => { const o = ui.$('ghost'); if (o) o.innerHTML = s; };
  box.onpointerdown = e => {
    if (!rigNow() || g || e.button > 0) return; const [x, y] = at(e); box.setPointerCapture(e.pointerId);
    if (ui.tool === 'trace') { g = { pts: [[...cell(e), ui.side]] }; return; }
    if (ui.tool === 'cut') {
      let best = .7, n = -1; rigNow().traces.forEach(([x1, y1, x2, y2, l = 0], i) => { const d = Math.hypot(Math.max(Math.min(x1, x2) - x, 0, x - Math.max(x1, x2)), Math.max(Math.min(y1, y2) - y, 0, y - Math.max(y1, y2))) + (l === ui.side ? 0 : .15); if (d < best) { best = d; n = i; } });
      if (n >= 0) edit(() => { rigNow().traces.splice(n, 1); return ''; }); return;
    }
    const p = ui.watch.parts.find(p => x > p.x - .5 && x < p.x + p.w - .5 && y > p.y - .5 && y < p.y + p.h - .5); ui.sel = p ? p.key : null; snd('click');
    g = p && p.i >= 0 ? { part: p.i, ox: x - p.x, oy: y - p.y } : { sx: e.clientX, sy: e.clientY, l: box.scrollLeft, t: box.scrollTop }; draw();
  };
  box.onpointermove = e => {
    if (!g) return;
    if (g.pts) { // follow the pointer one grid step at a time; going back shortens the trace
      const [tx, ty] = cell(e);
      for (let n = 0; n < 60; n++) { const [x, y] = g.pts.at(-1); if (x === tx && y === ty) break; const q = Math.abs(tx - x) >= Math.abs(ty - y) ? [x + Math.sign(tx - x), y, ui.side] : [x, y + Math.sign(ty - y), ui.side], o = g.pts.findIndex(p => p[0] === q[0] && p[1] === q[1]); if (o >= 0) g.pts.length = o + 1; else g.pts.push(q); }
      ghost(`<polyline points="${g.pts.map(p => `${p[0]},${p[1]}`).join(' ')}" fill="none" stroke="#fff" stroke-width=".34" stroke-linejoin="round" stroke-linecap="round" opacity=".85"/>`);
    } else if (g.part !== undefined) {
      const [x, y] = at(e), o = rigNow().board[g.part], b = { ...o, x: Math.round(x - g.ox), y: Math.round(y - g.oy) }, ok = fits(rigNow(), ui.type, b, g.part), p = laid(b, 0); g.to = ok && (b.x !== o.x || b.y !== o.y) ? b : null;
      ghost(`<rect x="${p.x - .45}" y="${p.y - .45}" width="${p.w - .1}" height="${p.h - .1}" rx=".2" fill="${ok ? '#7fd6c2' : '#ff5a3a'}" opacity=".45"/>`);
    } else { box.scrollLeft = g.l - (e.clientX - g.sx); box.scrollTop = g.t - (e.clientY - g.sy); }
  };
  box.onpointerup = box.onpointercancel = e => {
    const d = g; g = null; if (!d) return; ghost(''); if (e.type === 'pointercancel') return;
    if (d.pts?.length > 1) edit(() => { // ends that meet copper on the other side get a via
      const { at: key, used } = ui.watch.W; for (const [x, y, l] of [d.pts[0], d.pts.at(-1)]) if (used[key(x, y, 1 - l)] === 1) rigNow().traces.push([x, y, x, y, 2]);
      rigNow().traces.push(...compress(d.pts)); return '';
    }, 'solder'); else if (d.to) edit(() => { rigNow().board[d.part] = d.to; return ''; }, 'clunk');
  };
}

// ---------- drawing ----------
function partSvg(p, a) {
  const { c } = p, x = p.x - .42, y = p.y - .42, w = p.w - .16, h = p.h - .16, cx = p.x + (p.w - 1) / 2, cy = p.y + (p.h - 1) / 2; let s = '';
  const rect = (d, more) => `<rect x="${x - d}" y="${y - d}" width="${w + d * 2}" height="${h + d * 2}" rx="${.16 + d / 2}" ${more}/>`, box = fill => rect(0, `fill="${fill}"`);
  if (a.faults.some(f => f.on.includes(p.key))) s += rect(.18, 'fill="none" stroke="#ff5a3a" stroke-width=".14" stroke-dasharray=".4 .22"');
  if (ui.sel === p.key) s += rect(.1, 'fill="none" stroke="#fff" stroke-width=".13"');
  s += `<rect x="${x + .08}" y="${y + .12}" width="${w}" height="${h}" rx=".18" fill="#000" opacity=".35"/>`;
  if (p.plug) s += box('#dfe6dc') + rect(-.14, 'fill="#b9c4b8"');
  else if (c.cool) s += box('#8d9a9c') + Array.from({ length: 6 }, (_, i) => `<rect x="${x + .12 + i * (w - .24) / 6}" y="${y + .06}" width="${(w - .24) / 11}" height="${h - .12}" fill="#d5dee0"/>`).join('');
  else if (c.id === 'cap') s += `<circle cx="${cx}" cy="${cy}" r=".86" fill="#27466b"/><circle cx="${cx}" cy="${cy}" r=".66" fill="#6f8296"/>`;
  else if (c.id === 'bank') s += box('#1b2224') + [-.75, 0, .75].map(d => `<circle cx="${cx + (p.r & 1 ? 0 : d)}" cy="${cy + (p.r & 1 ? d : 0)}" r=".36" fill="#27466b"/>`).join('');
  else if (['lidar', 'gyro', 'sonar', 'jam'].includes(c.id)) s += box('#1a2422') + `<circle cx="${cx}" cy="${cy - .15}" r="${Math.min(w, h) * .32}" fill="#3b4b49"/><circle cx="${cx}" cy="${cy - .15}" r="${Math.min(w, h) * .2}" fill="${{ gyro: '#8a6420', jam: '#4b2f66' }[c.id] || '#7c1d1d'}"/>`;
  else if (c.id === 'can') s += box('#66736f') + rect(-.15, 'fill="none" stroke="#a9b6b2" stroke-width=".06"');
  else if (c.give) s += box('#15191a') + `<rect x="${x}" y="${y}" width="${w}" height=".34" rx=".1" fill="#b8c2c4"/>`;
  else s += box(c.ports ? '#101517' : '#1b2224') + `<circle cx="${x + w - .25}" cy="${y + .25}" r=".09" fill="#5b6a6c"/>` + (c.id === 'radio' ? `<path d="M${x + .3} ${y + .3}h${w - 1}v.2h-${w - 1}" fill="none" stroke="#e8b04a" stroke-width=".09"/>` : '');
  if (ui.test && p.heat > 1) s += rect(0, `class="glow" fill="#ff4a1a" opacity="${Math.min(.75, p.heat / p.cool * .6)}"`);
  for (const n of p.pins) s += `<circle cx="${n.x}" cy="${n.y}" r=".3" fill="#d9a85c"/><circle cx="${n.x}" cy="${n.y}" r=".2" fill="${COL[n.k]}"/><circle cx="${n.x}" cy="${n.y}" r=".07" fill="#0c1614"/>`;
  if (c.tag && p.plug) { const tx = p.x + (FIX[p.plug][0] ? 1 : 0), size = Math.min(.56, 3 / c.tag.length); s += `<text transform="translate(${tx} ${cy}) rotate(-90)" y="${size * .35}" font-size="${size}" text-anchor="middle" fill="#1a2a26">${c.tag}</text>`; }
  else if (c.tag) { const size = Math.min(.56, (p.w - .3) / c.tag.length * 2); s += `<text x="${cx}" y="${cy + (p.h > 2 ? size * .35 : -.1)}" font-size="${size}" text-anchor="middle" fill="#e9f2ea">${c.tag}</text>`; }
  return s;
}
function drawBoard(a) {
  const box = ui.$('pcb'), rig = rigNow(), B = ui.B = a.W.B, fit = Math.min((box.clientWidth - 8) / (B.cols + 1), (box.clientHeight - 8) / (B.rows + 1), 60), u = Math.max(8, fit) * ui.zoom, keep = [box.scrollLeft, box.scrollTop];
  const line = ([x1, y1, x2, y2, l = 0]) => {
    const net = a.nets.get(a.W.root(a.W.at(x1, y1, l))), pts = `x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-linecap="round"`, flow = ui.test && net && !a.short && (net.volts || net.family !== 'power' && net.pins.length > 1);
    return `<line ${pts} stroke="${net?.short ? '#ff3b2a' : l ? '#5f9fd0' : '#e39a52'}" stroke-width=".3" opacity="${l === ui.side ? 1 : .6}"/>` + (flow ? `<line class="flow" ${pts} stroke="${net.family === 'signal' ? '#c9fff2' : '#fff3b0'}" stroke-width=".13" stroke-dasharray=".5 1.5"/>` : '');
  };
  const side = l => rig.traces.filter(t => (t[4] || 0) === l).map(line).join(''), spot = (x, y, r, r2) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#d9a85c"/><circle cx="${x}" cy="${y}" r="${r2}" fill="#0c1614"/>`;
  const empty = plugSpots(ui.type, B).filter(p => !rig.slots[p.s]).map(p => `<g opacity=".55"><rect x="${p.x - .42}" y="${p.y - .42}" width="1.84" height="1.84" rx=".15" fill="none" stroke="#a9d8c9" stroke-width=".06" stroke-dasharray=".25 .2"/><text x="${p.x + .5}" y="${p.y + .65}" font-size=".5" text-anchor="middle" fill="#a9d8c9">${p.s}</text></g>`).join('');
  box.innerHTML = `<svg width="${(B.cols + 1) * u}" height="${(B.rows + 1) * u}" viewBox="-1 -1 ${B.cols + 1} ${B.rows + 1}" font-family="Barlow Condensed,Barlow,sans-serif" font-weight="700" aria-hidden="true"><defs><pattern id="bn-dots" width="1" height="1" patternUnits="userSpaceOnUse" x="-.5" y="-.5"><circle cx=".5" cy=".5" r=".055" fill="#6fb39f" opacity=".75"/></pattern></defs><rect x="-.95" y="-.95" width="${B.cols + .9}" height="${B.rows + .9}" rx=".5" fill="#0e4438"/><rect x="-.5" y="-.5" width="${B.cols}" height="${B.rows}" fill="url(#bn-dots)"/>${[[-.55, -.55], [B.cols - .45, -.55], [-.55, B.rows - .45], [B.cols - .45, B.rows - .45]].map(p => spot(...p, .24, .12)).join('')}${empty}${side(1 - ui.side)}${side(ui.side)}${[...a.W.vias].map(k => spot((k >> 1) % B.cols, (k >> 1) / B.cols | 0, .28, .12)).join('')}${a.parts.map(p => partSvg(p, a)).join('')}<g id="bn-ghost" pointer-events="none"></g></svg>`;
  [box.scrollLeft, box.scrollTop] = keep; box.style.cursor = ui.tool === 'sel' ? 'default' : 'crosshair';
}
function readouts() {
  const s = ui.stats; if (!s) return void (ui.$('stats').innerHTML = ''); const wob = ui.test ? 1 + (Math.random() - .5) * .03 : 1, row = (n, v, max, unit) => `<div>${n}<i><b style="width:${Math.min(100, v / max * 100)}%"></b></i><span>${v} ${unit}</span></div>`;
  const power = row('Power', Math.round(s.watts * wob), s.watch.pack?.max || 100, 'W');
  ui.$('stats').innerHTML = ui.type === 'guide'
    ? power + [['Steadiness', s.hold ? `+${Math.round(s.hold * 100)}%` : 'none'], ['Opens parachute', s.autoChute], ['Eases throttle', s.autoThrottle], ['Drops boosters', s.autoBoost], ['Shows coast height', s.peakReadout]].map(([n, v]) => `<div style="grid-template-columns:1fr auto">${n}<span>${v === true ? 'yes' : v || 'no'}</span></div>`).join('')
    : row('Speed', s.speed, 24, 'm/s') + row('Lift', s.lift, 60, 'units') + row('Battery', s.battery, 400, 's') + row('Armour', s.armour, 150, '') + row('Weapon', s.weapon, 80, '/s') + row('Mass', s.mass, (K[rigNow().slots.motor]?.bears || 1) * 2, 'kg') + power;
  if (ui.test) for (const e of ui.el.querySelectorAll('[data-live]')) e.textContent = (e.dataset.live * wob).toFixed(1);
}
function draw() {
  const { $, el, save, type } = ui, rig = rigNow(), R = RIGS[type];
  el.classList.toggle('test', ui.test);
  for (const [k, v] of [['type', type], ['pane', el.dataset.pane], ['tool', ui.tool]]) el.querySelectorAll(`button[data-${k}]`).forEach(b => { b.setAttribute('aria-pressed', b.dataset[k] === v); if (k === 'tool') b.disabled = !rig; });
  $('cash').textContent = [cash(save.cash), ...['iron', 'copper', 'crystal', 'glass', 'sand'].filter(k => save.mats[k]).map(k => `${save.mats[k]} ${k}`)].join(', ');
  $('side').textContent = ui.side ? 'Side: back' : 'Side: front'; $('zoom').textContent = ui.zoom > 1 ? 'Fit' : 'Zoom'; $('ex').textContent = ui.explode ? 'Assemble' : 'Explode'; $('test').textContent = ui.test ? 'Stop test' : 'Test power';
  for (const k of ['side', 'zoom', 'auto', 'clear', 'test', 'ex']) $(k).disabled = !rig; $('rot').disabled = !rig || selBoard() < 0; $('del').disabled = !rig || selBoard() < 0 && !rig.slots[ui.sel]; $('undo').disabled = !ui.past.length;
  const next = R.bodies[rig ? rig.level : 0]; $('up').hidden = !next; if (next) $('up').textContent = `${rig ? 'Upgrade to' : 'Build'} ${next.name.toLowerCase()}, ${cost(next)}`;
  const s = ui.stats = rig ? stats(rig, type) : null, a = ui.watch = s?.watch, say = ui.say ? `<p class="say">${ui.say}</p>` : '';
  $('chk').innerHTML = say + (!rig ? '' : s.faults.length ? `<ul>${s.faults.map(f => `<li>${f}</li>`).join('')}</ul>` : `<p class="ok">${ui.test ? 'Power on. Everything runs.' : 'Design check passed.'}</p>`);
  if (rig) drawBoard(a); else $('pcb').innerHTML = `<p style="margin:auto;padding:20px;max-width:36ch;text-align:center">You have not built ${type === 'exo' ? 'an exosuit' : 'a guidance computer'} yet. Press Basic build for a working one, or build the bare ${R.bodies[0].name.toLowerCase()} for ${cost(R.bodies[0])} and design your own.</p>`;
  // selected part and library
  const p = a?.parts.find(q => q.key === ui.sel), slotSel = R.slots.includes(ui.sel) ? ui.sel : null, c = p?.c || K[rig?.slots[slotSel]], flow = p ? p.load + (c.give || c.volts ? 0 : c.W || 0) : 0, key = l => `<p>${l.map(([k, n]) => `<span class="pin" style="--c:${COL[k]}">${n}</span>`).join('')}</p>`;
  $('info').innerHTML = (small() ? say : '') + (c ? `<h3 style="margin:0">${c.name}</h3><p>${c.note}</p>` + (p ? key(p.pins.map(n => [n.k, PIN[n.k]])) + `<p>${p.volts ? `${p.volts} V, ` : ''}<span data-live="${flow}">${Math.round(flow)}</span> W${p.heat > 1 ? `, heat ${Math.round(p.heat)} of ${p.cool}` : ''}</p>` : '') + (p?.pins.length && p.plug !== 'pack' ? '<button data-act="route">Route this part</button>' : '')
    : slotSel ? `<h3 style="margin:0">${SLOTS[slotSel]}</h3><p>Nothing fitted here yet.</p>` : `<h3 style="margin:0">Parts</h3><p>Pick a part to add it. Then join matching pin colours with copper.</p>` + key([['in', 'power'], ['sig', 'signal'], ['mi', 'motor'], ['li', 'laser']])) + (slotSel ? ' <button data-act="all">Show all parts</button>' : '');
  const row = k => `<button data-comp="${k.id}" class="${rig?.slots[k.slot] === k.id ? 'on' : ''}" ${!rig || !save.comps[k.id] && lacks(save, k.cost, k.mats) ? 'disabled' : ''}><b><span>${k.name}</span><span>${save.comps[k.id] ? `${save.comps[k.id]} in stock` : cost(k)}</span></b><small>${[k.volts && `${k.volts} V, ${k.max} W`, k.v && `${k.v[0]} to ${k.v[1]} V`, k.W && `${k.W} W`, k.loss && `up to ${k.max} W`, k.lift && `lift ${k.lift}`, k.dps && `weapon ${k.dps}`, k.hp && `armour +${k.hp}`, k.mass + ' kg'].filter(Boolean).join(', ')}</small><small>${k.note}</small></button>`;
  const list = COMPS.filter(k => (k.slot ? R.slots.includes(k.slot) : type === 'guide' ? !/drv|radio|sonar|lidar|jam|bank/.test(k.id) : !/^(alt|fuse|relay|valve)$/.test(k.id)) && (!k.types || k.types.includes(type))), lib = $('lib'), top = lib.scrollTop, had = document.activeElement?.dataset?.comp;
  lib.innerHTML = slotSel ? list.filter(k => k.slot === slotSel).map(row).join('') : '<h3>Electronics</h3>' + list.filter(k => !k.slot).map(row).join('') + R.slots.map(sl => `<h3>${SLOTS[sl]}</h3>` + list.filter(k => k.slot === sl).map(row).join('')).join('');
  lib.scrollTop = top; if (had) lib.querySelector(`[data-comp=${had}]`)?.focus({ preventScroll: true });
  readouts(); build3d();
}

// ---------- 3D view ----------
const SPOT = { pack: [0, .15, -1], motor: [1.05, .2, .8], arm: [0, -.85, .6], laser: [-.6, -.15, 1.05], weapon: [-1.05, .35, .1], tool: [.75, -.55, .2], cargo: [-.3, -.95, -.5], armour: [0, 1, .15], life: [.45, .65, -1] };
function start3d() {
  const view = ui.$('view'), size = () => { if (!ui) return; const w = view.clientWidth, h = view.clientHeight; if (w && h && ui.gl) { const r = Math.min(devicePixelRatio, 2); ui.gl.setPixelRatio(1); ui.gl.setSize(w * r, h * r, false); ui.cv.width = w * r; ui.cv.height = h * r; ui.cv.style.cssText = `width:${w}px;height:${h}px;display:block;touch-action:none`; ui.cam.aspect = w / h; ui.cam.updateProjectionMatrix(); } if (ui.$('pcb').clientWidth && rigNow() && ui.watch) drawBoard(ui.watch); };
  ui.ro = new ResizeObserver(size); ui.ro.observe(view); ui.ro.observe(ui.$('pcb')); if (typeof THREE === 'undefined' || typeof RENDER === 'undefined') return;
  // borrows the game's renderer and copies each frame into the bench; game.js sizes it back on the resize event fired by close()
  const H = THREE, gl = ui.gl = RENDER, cv = ui.cv = document.createElement('canvas'), pen = cv.getContext('2d'), sc = ui.scene = new H.Scene(), cam = ui.cam = new H.PerspectiveCamera(36, 1, .1, 50);
  sc.background = new H.Color('#0a2028'); view.append(cv);
  if (H.RoomEnvironment) { const pm = new H.PMREMGenerator(gl); sc.environment = pm.fromScene(new H.RoomEnvironment(), .04).texture; pm.dispose(); }
  const key = new H.DirectionalLight('#ffe6c4', 2.4), grid = new H.GridHelper(8, 32, '#3f7a6c', '#1f3f38'); key.position.set(3, 5, 4); grid.position.y = -1.9; sc.add(key, new H.HemisphereLight('#bfe8dd', '#2a2018', 1), grid);
  ui.tags = document.createElement('div'); view.append(ui.tags); ui.yaw = .6; ui.ex = 0; let d = null;
  cv.onpointerdown = e => { d = e.clientX; cv.setPointerCapture(e.pointerId); }; cv.onpointermove = e => { if (d !== null) { ui.yaw -= (e.clientX - d) * .01; d = e.clientX; } }; cv.onpointerup = cv.onpointercancel = () => { d = null; };
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches, v = new H.Vector3();
  const loop = () => {
    if (!ui) return; ui.raf = requestAnimationFrame(loop); if (!view.clientWidth) return;
    ui.ex += (ui.explode - ui.ex) * (still ? 1 : .12); const r = 6 * Math.max(1, .9 / cam.aspect) + ui.ex * .8, k = .62 + ui.ex * .75;
    cam.position.set(Math.sin(ui.yaw) * r, r * .38, Math.cos(ui.yaw) * r); cam.lookAt(0, -.1, 0);
    for (const m of ui.mods) { m.g.position.copy(m.at).multiplyScalar(k); m.line.scale.setScalar(k); m.line.visible = ui.ex > .1; }
    if (ui.test && ui.stats?.ok && !still) ui.rig3d.traverse(m => { if (m.userData.spin) m.rotation.y += .6; });
    gl.render(sc, cam); if (cv.width) pen.drawImage(gl.domElement, 0, 0, cv.width, cv.height);
    for (const t of ui.tags.children) { const s = ui.mods.find(m => m.slot === t.dataset.slot); if (s) { v.copy(s.at).multiplyScalar(k * 1.18).project(cam); t.style.left = Math.max(17, Math.min(83, (v.x + 1) * 50)) + '%'; t.style.top = Math.max(6, Math.min(94, (1 - v.y) * 50)) + '%'; } }
  }; ui.mods = []; ui.raf = requestAnimationFrame(loop);
}
function build3d() {
  if (!ui.scene) return; const H = THREE, rig = rigNow(), { type } = ui, sig = type + JSON.stringify(rig?.slots) + rig?.level;
  ui.tags.innerHTML = rig ? RIGS[type].slots.map(s => `<button class="hp ${rig.slots[s] || !RIGS[type].need.includes(s) ? '' : 'no'}" data-slot="${s}" aria-pressed="${ui.sel === s}" aria-label="${SLOTS[s]}: ${K[rig.slots[s]]?.name || 'empty'}">${SLOTS[s]}${rig.slots[s] ? '' : ' +'}</button>`).join('') : '';
  if (sig === ui.sig) return; ui.sig = sig; if (ui.rig3d) ui.scene.remove(ui.rig3d);
  const g = ui.rig3d = new H.Group(), mt = (color, metalness = .3, o) => new H.MeshStandardMaterial({ color, metalness, roughness: .45, ...o }), M = (geo, m, x = 0, y = 0, z = 0) => { const o = new H.Mesh(geo, m); o.position.set(x, y, z); return o; }, box = (w, h, d, m, ...p) => M(new H.BoxGeometry(w, h, d), m, ...p), tube = (r, h, m, ...p) => M(new H.CylinderGeometry(r, r, h, 24), m, ...p), lie = o => { o.rotation.x = Math.PI / 2; return o; };
  const hull = mt('#c9d2cf', .5), dark = mt('#26312f', .4), made = { drone: typeof droneModel === 'function' && droneModel, rover: typeof roverModel === 'function' && roverModel, exo: typeof exoModel === 'function' && exoModel }[type], body = made ? made(rig?.level || 1) : new H.Group();
  if (made) ;
  else if (type === 'drone') { body.add(box(.9, .28, 1.2, hull), box(.5, .16, .7, mt('#ff6a2b'), 0, .2, 0)); for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const a = box(1.3, .09, .12, dark, x * .6, .05, z * .6), p = box(.95, .02, .08, dark, x * 1.05, .28, z * 1.05); a.rotation.y = -Math.atan2(z, x); p.userData.spin = 1; body.add(a, tube(.12, .22, hull, x * 1.05, .15, z * 1.05), p); } }
  else if (type === 'rover') { body.add(box(1.1, .4, 1.8, hull, 0, .1, 0), box(.7, .1, 1, mt('#234a9c'), 0, .36, -.2)); for (const x of [-.75, .75]) for (const z of [-.75, 0, .75]) { const w = tube(.3, .25, dark, x, -.25, z); w.rotation.z = Math.PI / 2; body.add(w); } }
  else if (type === 'exo') { body.add(box(.8, .9, .5, hull, 0, .35, 0), M(new H.SphereGeometry(.3, 24, 16), mt('#1f4a5c', .2), 0, 1.02, .05)); for (const x of [-1, 1]) body.add(box(.2, .8, .24, dark, x * .6, .3, 0), box(.24, .7, .28, hull, x * .6, -.35, .1), box(.28, .8, .32, dark, x * .24, -.55, 0), box(.32, .2, .55, hull, x * .24, -1.05, .08)); }
  else { body.add(box(1.5, .7, 1.1, hull), box(1.3, .04, .9, mt('#0e4438', .1), 0, .38, 0)); for (let i = 0; i < 5; i++) body.add(box(.2, .1, .16, dark, -.45 + i * .22, .44, (i % 2 - .5) * .4)); }
  if (!rig) body.traverse(m => { if (m.material) { m.material = m.material.clone(); m.material.transparent = true; m.material.opacity = .25; } });
  g.add(body); ui.mods = [];
  const gun = (r, c) => [lie(tube(r, .6, mt('#39424d', .6))), lie(M(new H.TorusGeometry(r * 1.25, .03, 8, 24), mt(c, 0, { emissive: c, emissiveIntensity: 1.5 }), 0, 0, .28)), box(r * 2.2, r * 1.6, .22, hull, 0, 0, -.2)];
  const LOOK = { // one small recognisable shape per hardpoint
    pack: c => [box(.55, .3, .34, mt({ cell: '#e8c04a', lipo: '#3b4650', lion: '#3f7fc0', fuelcell: '#e9f2ea' }[c.id])), box(.1, .08, .1, mt('#d92b2b'), -.15, .19, 0), box(.1, .08, .1, dark, .15, .19, 0)],
    motor: c => [tube(.2, .24, mt(c.id === 'm1' ? '#d9a85c' : '#8d979f', .8)), tube(.05, .2, mt('#eee', .9), 0, .2, 0), tube(.21, .05, mt('#c56a2e', .7), 0, -.03, 0)],
    arm: () => [box(.12, .5, .12, mt('#ff6a2b')), box(.34, .08, .12, dark, 0, -.28, 0), box(.07, .22, .1, hull, -.15, -.4, 0), box(.07, .22, .1, hull, .15, -.4, 0)],
    laser: () => gun(.08, '#b060ff'), weapon: c => gun(c.id === 'gun2' ? .17 : .12, '#ff5a2a'),
    tool: () => [box(.16, .16, .4, mt('#f2c230')), M(new H.ConeGeometry(.06, .22, 12), hull, 0, -.18, .12)],
    cargo: () => [box(.8, .05, .6, mt('#47545f')), box(.3, .25, .3, mt('#a9743c', 0), -.18, .15, 0), box(.25, .2, .25, mt('#7fd6c2'), .2, .12, .05)],
    armour: c => [M(new H.SphereGeometry(.62, 24, 10, 0, Math.PI * 2, 0, .8), mt({ shell: '#9fd6ee', plate: '#8a949a', shieldp: '#4f8fc0', ceram: '#f1eee6' }[c.id], c.id === 'plate' ? .9 : .1, { side: H.DoubleSide }), 0, -.45, 0)],
    life: () => [tube(.14, .55, mt('#7fd6c2'), -.17, 0, 0), tube(.14, .55, mt('#7fd6c2'), .17, 0, 0), box(.5, .12, .2, hull, 0, .05, .08)],
  };
  if (rig) for (const s of RIGS[type].slots) {
    const at = new H.Vector3(...SPOT[s]), m = new H.Group(), c = K[rig.slots[s]], line = new H.Line(new H.BufferGeometry().setFromPoints([new H.Vector3(), at]), new H.LineBasicMaterial({ color: '#7fd6c2', transparent: true, opacity: .55 }));
    m.add(...(c ? LOOK[s](c) : [M(new H.OctahedronGeometry(.13), mt('#ffb13d', 0, { wireframe: true }))])); g.add(m, line); ui.mods.push({ slot: s, g: m, at, line });
  }
  ui.scene.add(g);
}
return api;
})();
if (typeof module !== 'undefined') module.exports = Bench;

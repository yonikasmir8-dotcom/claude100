// Parts list and flight physics. No DOM here, so sim.test.js can run it in Node.
const C = 299792458, LY = 9.4607e15, AU = 1.496e11, YR = 3.156e7, R = 6.371e6, WARP_MIN = 1e9, MAX_PARTS = 20, GM = 9.81 * R * R;

// Order is unlock order. `at`: height (m) that unlocks a part outright; any new record also unlocks the next one.
// m dry kg, fuel kg, f thrust N, ve exhaust m/s, a frontal area m2, life mission seconds, stab steadiness,
// solid: no throttle, q dynamic pressure a tank survives (Pa), cda parachute drag area, vmax speed that rips it (m/s), heat shield rating,
// zones how many science zones an instrument covers. warp speed in multiples of c (mdot kg/s used instead of f/ve). r,l are drawing sizes, not real ones.
const PARTS = [
  { id: 'cap', cost: 0, kind: 'pod', name: 'Bottle cap', at: 0, m: .01, cd: .6, a: 0.004, life: 7200, stab: 0, r: .3, l: .35, note: 'Blunt, free, slightly sticky.' },
  { id: 'bottle', cost: 2, kind: 'tank', name: 'Plastic bottle', at: 0, m: .04, fuel: .5, q: 6e3, a: .0095, r: .5, l: 1.7, note: 'Water and pumped-up air.' },
  { id: 'nozzle', cost: 3, kind: 'engine', name: 'Bottle nozzle', at: 0, m: .01, f: 40, ve: 45, solid: 1, a: .002, r: .3, l: .35, note: 'Pull the cork and stand back.', jet: '#bfe9ff' },
  { id: 'cardfins', cost: 4, kind: 'fins', name: 'Cardboard fins', at: 30, m: .015, stab: .55, r: .5, l: 0, note: 'Keeps the pointy end up.' },
  { id: 'binbag', cost: 3, kind: 'chute', name: 'Bin bag parachute', at: 30, m: .01, cda: .9, vmax: 50, r: .3, l: .25, note: 'Opens below about 50 m/s, or it rips.' },
  { id: 'mint', cost: 12, kind: 'engine', name: 'Cola and mint jet', at: 60, m: .02, f: 75, ve: 95, solid: 1, a: .002, r: .32, l: .4, note: 'Twice the push, all of the mess.', jet: '#c98a55' },
  { id: 'kit', cost: 8, kind: 'sci', name: 'Weather kit', at: 60, m: .01, mult: 1, zones: 3, r: .32, l: .3, note: 'Thermometer and a jam jar. Works up to 50 km.' },
  { id: 'foam', cost: 10, kind: 'pod', name: 'Foam nose cone', at: 130, m: .02, cd: .25, a: 0.008, life: 7200, stab: .1, r: .5, l: 1.2, note: 'Half the drag.' },
  { id: 'tube', cost: 15, kind: 'tank', name: 'Cardboard tube', at: 200, m: .1, fuel: 1.2, q: 1.1e5, a: .008, r: .5, l: 2, note: 'Packed by hand, carefully.' },
  { id: 'powder', cost: 30, kind: 'engine', name: 'Firework motor', at: 300, m: .08, f: 160, ve: 700, solid: 1, a: .003, r: .36, l: .5, note: 'First real flame.', jet: '#ffb13d' },
  { id: 'sticks', cost: 40, kind: 'boost', name: 'Strap-on fireworks', at: 1200, m: .2, fuel: 1, f: 300, ve: 750, a: .004, r: .2, l: 2, note: 'A pair. They drop off when spent.', jet: '#ff7a5c' },
  { id: 'nylon', cost: 60, kind: 'chute', name: 'Nylon parachute', at: 1200, m: 2, cda: 30, vmax: 140, r: .5, l: .35, note: 'Good for 100 kg, below 140 m/s.' },
  { id: 'alu', cost: 120, kind: 'tank', name: 'Aluminium tube', at: 2500, m: 10, fuel: 90, q: 4e5, a: .05, r: .62, l: 2.4, note: 'The shed is now a workshop.' },
  { id: 'sugar', cost: 180, kind: 'engine', name: 'Sugar rocket motor', at: 4000, m: 5, f: 5200, ve: 950, solid: 1, a: .05, r: .45, l: .7, note: 'Runs on baking supplies.', jet: '#ffd27a' },
  { id: 'skate', cost: 150, kind: 'rover', name: 'Mini rover', at: 4000, m: 6, r: .6, l: .8, note: 'Land softly near a wreck and it drives out.' },
  { id: 'cone', cost: 250, kind: 'pod', name: 'Instrument cone', at: 12e3, m: 8, cd: .16, a: 0.06, life: 864e2, stab: .5, r: .62, l: 1.9, note: 'Gyroscope holds it straighter.' },
  { id: 'spectro', cost: 600, kind: 'sci', name: 'Camera and spectrometer', at: 12e3, m: 12, mult: 2, zones: 6, r: .6, l: .5, note: 'Works up to 100,000 km.' },
  { id: 'steel', cost: 900, kind: 'tank', name: 'Steel tank', at: 35e3, m: 700, fuel: 8e3, q: 200000, a: 2, r: .8, l: 2.8, note: 'Checkerboard paint included.' },
  { id: 'alcohol', cost: 1500, kind: 'engine', name: 'Alcohol engine', at: 60e3, m: 400, f: 26e4, ve: 2200, a: 1, r: .6, l: 1.1, note: 'Liquid fuel and a turbopump.', jet: '#ffa04a' },
  { id: 'canvas', cost: 400, kind: 'chute', name: 'Canvas parachute', at: 60e3, m: 25, cda: 400, vmax: 155, r: .8, l: .45, note: 'Good for 1.2 tonnes, below 155 m/s.' },
  { id: 'cork', cost: 500, kind: 'shield', name: 'Cork heat shield', at: 60e3, m: 40, a: 2, heat: 90, r: .85, l: .25, note: 'For falls from a few thousand km.' },
  { id: 'steelfins', cost: 300, kind: 'fins', name: 'Steel fins', at: 1e5, m: 60, stab: .8, r: .8, l: 0, note: 'Rock steady in thick air.' },
  { id: 'kero', cost: 4000, kind: 'engine', name: 'Kerosene engine', at: 3e5, m: 500, f: 95e4, ve: 3000, a: 1, r: .62, l: 1.2, note: 'The orbital workhorse.', jet: '#ffc45e' },
  { id: 'orange', cost: 5000, kind: 'tank', name: 'Foam-clad tank', at: 6e5, m: 2e3, fuel: 45e3, q: 100000, a: 10, r: 1, l: 3.4, note: 'Forty-five tonnes of go.' },
  { id: 'srb', cost: 6000, kind: 'boost', name: 'Solid boosters', at: 15e5, m: 7e3, fuel: 8e4, f: 3.6e6, ve: 2600, a: 4, r: .36, l: 4, note: 'A pair. No off switch.', jet: '#fff0c0' },
  { id: 'capsule', cost: 9000, kind: 'pod', name: 'Crew capsule', at: 4e6, m: 2500, cd: .3, a: 10, life: 14 * 86400, crew: 3, stab: .6, r: .95, l: 1.6, note: 'Two weeks of air and snacks.' },
  { id: 'ring', cost: 3500, kind: 'chute', name: 'Ring-sail parachutes', at: 4e6, m: 400, cda: 6e3, vmax: 220, r: .95, l: .5, note: 'Good for 18 tonnes, below 220 m/s.' },
  { id: 'ablate', cost: 5e3, kind: 'shield', name: 'Ablative heat shield', at: 4e6, m: 600, a: 10, heat: 600, r: 1, l: .3, note: 'Burns away so the crew does not.' },
  { id: 'kinetic', cost: 2500, kind: 'rover', name: 'Interceptor', at: 4e6, m: 250, rock: 1, r: .6, l: 1.4, note: 'One shot. Fire it when an asteroid is level with you.' },
  { id: 'hydro', cost: 8000, kind: 'engine', name: 'Hydrogen engine', at: 2e7, m: 1500, f: 2e6, ve: 4400, a: 2, r: .75, l: 1.5, note: 'The best chemistry can do.', jet: '#9fd0ff' },
  { id: 'lander', cost: 12e3, kind: 'rover', name: 'Lander with rover', at: 2e7, m: 1800, moon: 1, r: 1, l: 1.5, note: 'Sets a rover down on other worlds.' },
  { id: 'mega', cost: 11000, kind: 'tank', name: 'Stainless mega tank', at: 1e8, m: 8e3, fuel: 2e5, q: 110000, a: 40, r: 1.25, l: 4, note: 'Welded in a field.' },
  { id: 'probe', cost: 10000, kind: 'pod', name: 'Deep space probe', at: 6e9, m: 600, cd: .3, a: 3, life: 50 * YR, stab: 1, r: .9, l: 1.5, note: 'Phones home for fifty years.' },
  { id: 'array', cost: 25e3, kind: 'sci', name: 'Deep field array', at: 6e9, m: 300, mult: 4, zones: 99, r: .8, l: .7, note: 'Works anywhere there is a sky.' },
  { id: 'nuclear', cost: 40000, kind: 'engine', name: 'Nuclear thermal engine', at: 5e10, m: 4e3, f: 6e6, ve: 9e3, a: 4, r: .8, l: 1.7, note: 'Hydrogen through a hot reactor.', jet: '#ff8fb0' },
  { id: 'ion', cost: 30000, kind: 'engine', name: 'Ion drive', at: 2e13, m: 1500, f: 900, ve: 9e4, a: 2, r: .7, l: .8, note: 'Only for upper stages, already in space.', jet: '#6fb6ff' },
  { id: 'pulse', cost: 90000, kind: 'engine', name: 'Nuclear pulse drive', at: 6e13, m: 2e4, f: 4e7, ve: 2.5e5, a: 20, r: 1.2, l: 1.6, note: 'Rides its own explosions.', jet: '#fff3d0' },
  { id: 'biodome', cost: 8e5, kind: 'pod', name: 'The biodome', at: 6e13, m: 8e5, cd: .5, a: 400, life: 300 * YR, crew: 120, stab: 1, r: 1.9, l: 4.5, note: 'The whole dome, cut loose from the ground. Everyone is inside.' },
  { id: 'deut', cost: 60000, kind: 'tank', name: 'Deuterium spheres', at: 5e14, m: 6e3, fuel: 3e5, q: 90000, a: 40, r: 1.3, l: 2.6, note: 'Star fuel, kept very cold.' },
  { id: 'fusion', cost: 200000, kind: 'engine', name: 'Fusion torch', at: 15e14, m: 3e4, f: 9e6, ve: 6e6, a: 20, r: 1, l: 2, note: 'A small sun pointed backwards.', jet: '#8ff5ff' },
  { id: 'cryo', cost: 100000, kind: 'pod', name: 'Cryosleep pod', at: 2.5 * LY, m: 2e4, cd: .3, a: 20, life: 250 * YR, crew: 6, stab: 1, r: 1.1, l: 2.2, note: 'Sleep for 250 years.' },
  { id: 'anti', cost: 500000, kind: 'engine', name: 'Antimatter engine', at: 12 * LY, m: 5e4, f: 3e7, ve: 1.2e8, a: 20, r: 1.1, l: 2, note: 'Close to light speed, never past it.', jet: '#ff8cf0' },
  { id: 'exotic', cost: 300000, kind: 'tank', name: 'Magnetic bottle', at: 60 * LY, m: 2e3, fuel: 4e5, q: 150000, a: 30, r: 1.2, l: 3.2, note: 'Bottles again. Holds exotic matter.' },
  { id: 'warp', cost: 1200000, kind: 'engine', name: 'Warp ring', at: 150 * LY, m: 4e4, warp: 40, mdot: 4e5 / (50 * YR), a: 60, r: 1.5, l: 1.2, note: 'Forty times light speed. Starts past 1 million km.', jet: '#7f9bff' },
  { id: 'ark', cost: 6e6, kind: 'pod', name: 'The Ark', at: 1000 * LY, m: 4e5, cd: .4, a: 60, life: 300 * YR, crew: 120, stab: 1, r: 1.7, l: 4.5, note: 'The biodome, refitted for deep space. Assembled once the dome is in orbit.' },
  { id: 'hyper', cost: 3000000, kind: 'engine', name: 'Hyperdrive', at: 2500 * LY, m: 6e4, warp: 2e4, mdot: 4e5 / (60 * YR), a: 60, r: 1.4, l: 1.8, note: 'Across the galaxy in one tank.', jet: '#59ffe0' },
  { id: 'crystal', cost: 2000000, kind: 'pod', name: 'Time crystal cabin', at: 1e6 * LY, m: 1e4, cd: .3, a: 20, life: 5000 * YR, stab: 1, r: 1, l: 2.2, note: 'Five thousand years go by outside.' },
  { id: 'worm', cost: 10000000, kind: 'engine', name: 'Wormhole engine', at: 3e7 * LY, m: 8e4, warp: 3e8, mdot: 4e5 / (60 * YR), a: 60, r: 1.5, l: 2, note: 'The edge of everything is now in range.', jet: '#ffffff' },
];
const P = Object.fromEntries(PARTS.map(p => [p.id, p]));

const PAY = ['chute', 'shield', 'rover', 'sci'];
// Stack is listed top to bottom. Parachutes, shields, rovers and instruments right under the nose stay with it to the end.
// A tank below an engine starts a new stage; engines in a row fire together.
const payloadOf = stack => { const out = []; for (const id of stack.slice(1)) { if (!PAY.includes(P[id].kind)) break; out.push(P[id]); } return out; };
// Returns stages in firing order (bottom first).
function stagesOf(stack) {
  const out = []; let s = null;
  for (const id of stack.slice(1 + payloadOf(stack).length)) {
    const p = P[id];
    if (!s || (p.kind === 'tank' && s.engines.length)) out.push(s = { parts: [], engines: [], boosters: [], dry: 0, fuel: 0, f: 0, mdot: 0, warp: 0, stab: 0, a: 0, q: 4e5, cda: 0, solid: false });
    s.parts.push(p); s.a = Math.max(s.a, p.a || 0);
    if (p.kind === 'boost') { s.boosters.push({ p, dry: p.m, fuel: p.fuel }); continue; }
    s.dry += p.m; s.fuel += p.fuel || 0; s.stab = Math.max(s.stab, p.kind === 'fins' ? p.stab : 0); s.cda += p.cda || 0;
    if (p.kind === 'tank') s.q = Math.min(s.q, p.q);
    if (p.kind === 'engine') { s.engines.push(p); s.f += p.f || 0; s.mdot += p.warp ? p.mdot : p.f / p.ve; s.warp = Math.max(s.warp, p.warp || 0); s.solid ||= !!p.solid; }
  }
  for (const s of out) { s.fuel0 = s.fuel; s.ve = s.warp ? 0 : s.f / s.mdot; }
  return out.reverse();
}
const stageMass = s => s.dry + s.fuel + s.boosters.reduce((b, x) => b + x.dry + x.fuel, 0);
const payMass = stack => payloadOf(stack).reduce((t, p) => t + p.m, P[stack[0]].m);
const massOf = (stages, i, pay) => { let t = pay; for (let k = i; k < stages.length; k++) t += stageMass(stages[k]); return t; };
const liftOf = (s, mass) => ((s.warp ? 0 : s.f) + s.boosters.reduce((t, b) => t + b.p.f, 0)) / (mass * 9.81);

function problem(stack) {
  const st = stagesOf(stack);
  if (!st.length) return 'Add a tank and an engine.';
  for (const [i, s] of st.entries()) {
    if (!s.engines.length) return `Stage ${i + 1} needs an engine under its tanks.`;
    if (!s.fuel) return `Stage ${i + 1} needs a tank above its engine.`;
    if (s.warp && s.engines.some(e => !e.warp)) return `Stage ${i + 1} mixes faster-than-light and ordinary engines. Put a tank between them.`;
  }
  if (st[0].warp) return 'Faster-than-light engines only start in deep space. Add an ordinary stage below.';
  if (liftOf(st[0], massOf(st, 0, payMass(stack))) <= 1.05) return 'Too heavy to lift off. Add engines or remove weight.';
  return '';
}

const EMPTY = { parts: [], engines: [], boosters: [], dry: 0, fuel: 0, fuel0: 1, f: 0, mdot: 1, ve: 0, warp: 0, stab: 0, a: 0, q: 4e5, cda: 0 };
const newFlight = (stack, { wind = 0, crew = 0, guide = null, rock = false, tough = 1 } = {}) => {
  const pay = payloadOf(stack), sum = k => pay.reduce((t, p) => t + (p[k] || 0), 0);
  return { stack, pod: P[stack[0]], pay, payM: payMass(stack), cda: sum('cda'), area: Math.max(P[stack[0]].a, ...pay.map(p => p.a || 0)), vmax: Math.min(...pay.filter(p => p.cda).map(p => p.vmax)), shield: sum('heat'), sci: pay.filter(p => p.kind === 'sci'), rovers: pay.filter(p => p.kind === 'rover'),
    stages: stagesOf(stack), guide: guide || {}, tough, rock: rock ? 'coming' : '', i: 0, h: 0, u: 0, v: 0, x: 0, vx: 0, T: 0, t: 0, tilt: 0, spin: 0, gust: 0, wind, crew, throttle: 1, chute: '', max: 0, warp: 1, burning: false, ftl: false,
    stress: 0, strain: 0, heat: 0, scorch: 0, data: [], cargo: [], got: [], bodies: [], mats: {}, site: null, ev: [], end: '' };
};
const stageNow = f => f.stages[f.i] || EMPTY;
const landsSoftly = (m, cda) => Math.sqrt(m * 19.62 / (1.225 * cda)) <= 12;

// Dropped pieces come home only if they are low and slow enough to survive the fall.
// An incoming asteroid hangs at ROCK metres; an interceptor must be fired close to level with it.
const ROCK = 5e6, rockNear = f => !f.end && f.rock === 'coming' && f.rovers.some(r => r.rock) && f.h > ROCK * .7 && f.h < ROCK * 1.3;
function intercept(f) {
  if (!rockNear(f)) return false; const k = f.rovers.findIndex(r => r.rock), p = f.rovers.splice(k, 1)[0];
  f.pay.splice(f.pay.indexOf(p), 1); f.payM -= p.m; const hit = Math.abs(f.h / ROCK - 1) < .08; if (hit) f.rock = 'hit'; f.ev.push(hit ? 'rockhit' : 'rockmiss'); return true;
}
const canOrbit = f => !f.end && f.pod.id === 'biodome' && f.h > 4e5 && f.h < 1e8;
function dropStage(f) {
  const s = f.stages[f.i]; if (!s || f.end || f.t < .5) return false;
  if (s.cda && f.h > 30 && f.h < 12e4 && Math.abs(f.v) < 3000 && landsSoftly(s.dry, s.cda)) { f.got.push(...s.parts.filter(p => p.kind !== 'boost').map(p => p.id)); f.ev.push('saved'); }
  dropBoosters(f); f.i++; f.ev.push('stage'); return true;
}
function dropBoosters(f) {
  const s = stageNow(f); if (!s.boosters.length || f.end || f.t < .5) return false;
  // boosters carry their own small parachutes, which only work once the fuel is gone
  for (const b of s.boosters) if (b.fuel <= 0 && f.h > 30 && f.h < 12e4) { f.got.push(b.p.id); f.ev.push('saved'); }
  s.boosters = []; f.ev.push('booster'); return true;
}
function openChute(f) { if (!f.cda || f.chute || f.end || f.h < 1) return false; f.chute = 'open'; f.ev.push('chute'); return true; }

const ZONES = [[2e3, 'ground air', 6], [12e3, 'weather layer', 60], [5e4, 'stratosphere', 400], [1e5, 'edge air', 1500], [2e6, 'low space', 6e3], [1e8, 'high space', 2e4], [1e10, 'lunar space', 6e4], [1e12, 'the planets', 6e4], [1e14, 'the outer dark', 1e5], [1e16, 'interstellar space', 3e5], [Infinity, 'the galaxy', 2e6]];
const zoneOf = h => ZONES.findIndex(z => h < z[0]);
const canRead = f => { const z = zoneOf(f.h); return f.h > 5 && !f.end ? f.sci.filter(p => z < p.zones && !f.data.some(d => d.z === z && d.id === p.id)) : []; };
function readScience(f) { const a = canRead(f), z = zoneOf(f.h); for (const p of a) f.data.push({ z, id: p.id, v: ZONES[z][2] * p.mult }); if (a.length) f.ev.push('data'); return a.length; }

// Worlds a lander can reach, and Earth sites (x metres downrange) a rocket can land beside.
const BODIES = [{ id: 'moon', name: 'the Moon', at: 3.844e8, g: 1.6, pay: 2e4 }, { id: 'mars', name: 'Mars', at: 7.8e10, g: 3.7, pay: 6e4 }, { id: 'europa', name: 'Europa', at: 6.29e11, g: 1.3, pay: 1e5 }, { id: 'titan', name: 'Titan', at: 1.28e12, g: 1.4, pay: 15e4 }, { id: 'pluto', name: 'Pluto', at: 5.76e12, g: .6, pay: 2e5 }, { id: 'prox', name: 'Proxima b', at: 4.25 * LY, g: 5, pay: 6e5 }, { id: 'haven', name: 'Haven', at: 1200 * LY, g: 4, pay: 3e6 }];
const SITES = [{ id: 'complex', name: 'Old launch complex', x: 25e3, tol: 4e3, pay: 500 }, { id: 'vault', name: 'Seed vault', x: 12e4, tol: 15e3, pay: 3e3 }];
const bodyNear = f => BODIES.find(b => f.h > b.at * .75 && f.h < b.at * 1.3 && !f.bodies.includes(b.id));
const canLand = f => !f.end && bodyNear(f) && (f.pod.id === 'ark' ? bodyNear(f).id === 'haven' : f.rovers.some(r => r.moon)) ? bodyNear(f) : null;
const peakOf = f => { const e = f.u * f.u / 2 - GM / (R + f.h); return e >= 0 ? Infinity : Math.max(f.h, -GM / e - R); };
const fallPoint = f => { const g = 9.81; return f.x + f.vx * (f.v + Math.sqrt(Math.max(0, f.v * f.v + 2 * g * f.h))) / g; };

// dt is player seconds; f.warp is how many mission seconds pass in each of them.
function step(f, dt, steer, rnd = Math.random) {
  if (f.end) return;
  const s = stageNow(f), { pod } = f, rho = Math.exp(-f.h / 8500), open = f.chute === 'open';
  f.t += dt;
  // Attitude runs in player time so steering feels the same at any time warp.
  const air = rho * Math.min(1, Math.hypot(f.v, f.vx) / 30), stab = Math.min(1.5, s.stab + pod.stab + (f.guide.hold || 0));
  // the guidance computer from the electronics bench
  if (f.guide.autoBoost && s.boosters.length && s.boosters.every(b => b.fuel <= 0)) dropBoosters(f);
  if (f.guide.autoChute && f.v < 0 && f.h < 3000 && Math.hypot(f.v, f.vx) < f.vmax * .9) openChute(f);
  f.gust += -f.gust * 1.5 * dt + (rnd() - .5) * 9 * (.6 + f.wind / 8) * Math.sqrt(dt);
  f.spin += (air * ((f.v > 0 ? (1 - stab) * 2.5 * Math.sin(f.tilt) : 0) + f.gust * Math.max(.15, 1 - .6 * stab)) + steer * 4 - f.spin * (1 + 2 * stab) - (open ? 8 * Math.sin(f.tilt) : 0)) * dt;
  f.tilt += f.spin * dt;

  const ready = !s.warp || f.h > WARP_MIN, power = s.solid || s.warp ? 1 : f.throttle * (f.guide.autoThrottle && f.stress > .7 ? .35 : 1), fuelled = s.fuel > 0 && ready && power > 0;
  f.burning = fuelled || s.boosters.some(b => b.fuel > 0);
  f.ftl = fuelled && s.warp > 0;
  const ramp = (f.T - 4) / 1.5, waiting = s.fuel <= 0 && f.i < f.stages.length - 1;
  let w = fuelled ? Math.min(ramp, s.fuel0 / s.mdot / 8) : waiting && f.v > 0 ? f.T / 30 : ramp;
  const esc = f.u * f.u * (R + f.h) / (2 * GM);
  if (fuelled && f.u > 0 && esc > .9 && esc < 1.02) w /= 8; // slow down near escape speed so a cut-off can be timed
  if (f.v < 0) w = Math.min(w, (f.h + 2) / -f.v / (f.h > 2e5 ? 1.5 : 4));
  const body = f.rovers.length || pod.id === 'ark' ? canLand(f) : null;
  if (body) w = Math.min(w, body.at * .55 / Math.max(1, Math.abs(f.v)) / 6);
  if (rockNear(f)) w = Math.min(w, ROCK * .6 / Math.max(1, Math.abs(f.v)) / 7);
  f.warp = Math.max(1, w);

  const span = Math.min(f.warp * dt, pod.life - f.T), n = Math.min(60, Math.ceil(span / .1)) || 1, d = span / n, cos = Math.cos(f.tilt), sin = Math.sin(f.tilt);
  let area = f.area, rating = 4e5; for (const x of f.stages.slice(f.i)) { area = Math.max(area, x.a); rating = Math.min(rating, x.q); }
  for (let k = 0; k < n && !f.end; k++) {
    const m = massOf(f.stages, f.i, f.payM), dens = 1.225 * Math.exp(-f.h / 8500); let push = 0;
    if (fuelled) { const q = Math.min(s.fuel, s.mdot * power * d); s.fuel -= q; push = q * s.ve; }
    for (const b of s.boosters) { const q = Math.min(b.fuel, b.p.f / b.p.ve * d); b.fuel -= q; push += q * b.p.ve; }
    f.u += push / m * cos - 9.81 * (R / (R + f.h)) ** 2 * d; f.vx += push / m * sin;
    const wx = f.h > 20 ? f.wind * Math.min(1, f.h / 2000) : 0, rx = f.vx - wx, sp = Math.hypot(f.u, rx), q = .5 * dens * sp * sp;
    const along = sp > 1 ? (f.u * cos + rx * sin) / sp : 1;
    if (f.chute === 'open' && sp > f.vmax) { f.chute = 'ripped'; f.ev.push('rip'); }
    const cda = (pod.cd + (1.1 - pod.cd) * (1 - along) / 2) * area + (f.chute === 'open' ? f.cda : 0), slow = 1 + .5 * dens * cda * sp / m * d;
    f.u /= slow; f.vx = wx + rx / slow;
    f.stress = f.u > 0 ? q * (1 + 6 * Math.sqrt(Math.max(0, 1 - along * along))) / rating : 0;
    f.strain = Math.max(0, f.strain + (f.stress - 1) * d * 2);
    f.heat = Math.sqrt(dens / 1.225) * (sp / 1000) ** 3 / (f.u < 0 && f.shield && cos > .5 ? f.shield : 18);
    f.scorch = Math.max(0, f.scorch + (f.heat - 1) * d * 1.5);
    if (f.strain > 1) f.end = 'break'; else if (f.scorch > 1) f.end = 'burn';
    if (f.h <= 0 && f.u < 0) { f.u = 0; f.vx = 0; }
    f.v = f.ftl ? s.warp * C : C * Math.tanh(f.u / C); // u is rapidity x c, so thrust alone never passes light speed
    const was = f.h; f.h += f.v * d; f.x += f.vx * d; f.T += d; f.max = Math.max(f.max, f.h);
    if (f.h <= 0 && was > 0 && f.max > 1) touchdown(f, rnd);
    f.h = Math.max(0, f.h);
  }
  if (f.end === 'break') salvage(f, .3, rnd); else if (f.end === 'burn') salvage(f, .08, rnd);
  if (!f.end && f.T >= pod.life * .999999) f.end = 'life';
  if (!f.end && f.max <= 1 && f.t > 8) f.end = 'pad';
}
const aboard = f => f.stages.slice(f.i).flatMap(s => [...s.parts.filter(p => p.kind !== 'boost').map(p => p.id), ...s.boosters.map(b => b.p.id)]);
// Whatever survives a wreck can be picked up again. Each part gets its own chance; nothing falls back from deep space.
function salvage(f, chance, rnd, ids = [f.pod.id, ...f.pay.map(p => p.id), ...aboard(f)]) { f.lostParts = ids.length; if (f.h < 2e6) for (const id of ids) if (rnd() < chance * f.tough) { f.got.push(id); f.lostParts--; } }
function touchdown(f, rnd) {
  const hit = Math.hypot(f.v, f.vx * .5); f.hit = hit;
  f.end = hit <= 7 ? 'land' : hit <= 14 ? 'hard' : 'crash';
  if (f.end === 'crash') return salvage(f, Math.max(.06, .6 * Math.exp((14 - hit) / 60)), rnd);
  f.got.push(f.pod.id, ...f.pay.map(p => p.id)); // the nose and what is packed under it ride out a hard landing
  if (f.end === 'land') f.got.push(...aboard(f)); else salvage(f, .6, rnd, aboard(f));
  f.site = f.end === 'land' && f.rovers.some(r => !r.rock) ? SITES.find(s => Math.abs(f.x - s.x) < s.tol) || null : null;
}

// How many parts are open after a flight: everything the new record reaches, and always at least one more.
const unlockCount = (count, height, record) => height <= record ? count : Math.min(PARTS.length, Math.max(count + 1, PARTS.filter(p => p.at <= height).length));

const PLACES = [[10, 'a tree', 10], [93, 'the Statue of Liberty', 40], [330, 'the Eiffel Tower', 120], [828, 'the Burj Khalifa', 300], [2000, 'the clouds', 700], [8849, 'Mount Everest', 1000], [11e3, 'airliners', 1200], [3e4, 'weather balloons', 2000], [1e5, 'the edge of space', 6000], [4.08e5, 'the space station', 12000], [2.02e7, 'GPS satellites', 60000], [3.844e8, 'the Moon', 120000], [7.8e10, 'the orbit of Mars', 1.5e5], [6.29e11, 'Jupiter', 1e5], [1.28e12, 'Saturn', 1e5], [5.76e12, 'Pluto', 1.2e5], [2.5e13, 'Voyager 1', 1.5e5], [3e14, 'the Oort cloud', 4e5], [4.25 * LY, 'Proxima Centauri', 1.5e6], [26e3 * LY, 'the centre of the Milky Way', 10000000], [2.5e6 * LY, 'Andromeda', 20000000], [5.4e7 * LY, 'the Virgo cluster', 50000000], [4.65e10 * LY, 'the edge of the observable universe', 1000000000]];

const num = x => x >= 1e9 ? num(x / 1e9) + ' billion' : x >= 1e6 ? num(x / 1e6) + ' million' : x >= 100 ? Math.round(x).toLocaleString('en-US') : x >= 10 ? x.toFixed(1) : x.toFixed(2);
const fmtDist = h => h < 1e4 ? (h < 100 ? h.toFixed(1) : num(h)) + ' m' : h < AU * .5 ? num(h / 1e3) + ' km' : h < LY * .1 ? num(h / AU) + ' AU' : num(h / LY) + ' light years';
const fmtSpeed = v => Math.abs(v) < 1e4 ? Math.round(v).toLocaleString('en-US') + ' m/s' : Math.abs(v) < .01 * C ? num(v / 1e3) + ' km/s' : num(v / C) + ' × light speed';
const fmtTime = t => t < 120 ? t.toFixed(0) + ' s' : t < 7200 ? (t / 60).toFixed(0) + ' min' : t < 172800 ? (t / 3600).toFixed(0) + ' hours' : t < YR * 2 ? (t / 86400).toFixed(0) + ' days' : num(t / YR) + ' years';
const fmtKg = m => m < 1 ? Math.round(m * 1000) + ' g' : m < 1000 ? +m.toFixed(1) + ' kg' : +(m / 1000).toFixed(1) + ' t';

const fmtCash = c => '$' + (c < 1e6 ? Math.round(c).toLocaleString('en-US') : num(c));

// ---- The dome's books. Pure functions on the save object, so the test can play the whole story. ----
const START = () => ({ v: 2, open: 3, record: 0, cash: 60, days: 12, people: 120, stock: { cap: 2, bottle: 3, nozzle: 2 }, stack: ['cap', 'bottle', 'nozzle'], crew: false, sci: {}, placed: 0, ch: 0, told: -1, day: 1, wind: 2, mats: {}, ship: 0, terra: 0, forms: 0, worlds: {}, domeUp: false, ach: [], ended: false, threat: null, met: [], drop: null, twists: [], done: [], track: 0, jobs: [], jobsDone: 0, rescued: 0, seen: [], food: 14, water: 14, power: 60, up: { garden: 1, recycler: 1, scrubber: 0, solar: 1, bunks: 1 }, ai: 0, shards: 1, programs: [], broken: {}, awake: [], beds: [{ g: 1 }, { g: .5 }, { g: 0 }, null, null, null], events: 0 });
const needs = (save, stack = save.stack) => { const left = { ...save.stock }, buy = []; for (const id of stack) if (left[id] > 0) left[id]--; else buy.push(id); return { buy, left, cost: buy.reduce((t, id) => t + P[id].cost, 0) }; };
// Why this rocket cannot fly today, or ''.
function missionProblem(save) {
  const why = problem(save.stack), n = needs(save), pod = save.stack[0], locked = n.buy.find(id => !known(save, id));
  if (pod === 'biodome' && save.domeUp) return 'The biodome is already in orbit.';
  if (pod === 'ark' && !save.domeUp) return 'Lift the biodome into orbit first. The Ark is built around it.';
  if (save.drop && n.buy.includes(save.drop)) return `Your ${P[save.drop].name.toLowerCase()} came down in the wasteland. Go outside and fetch it, or cancel the order.`;
  return why || (locked ? `You have no more of these: ${P[locked].name}.` : n.cost > save.cash ? `You need ${fmtCash(n.cost - save.cash)} more.` : '');
}
const crewOf = save => P[save.stack[0]].crew === 120 ? save.people : save.crew ? Math.min(P[save.stack[0]].crew || 0, save.awake.length) : 0; // you always fly; crew are the people you took along
const known = (save, id) => PARTS.indexOf(P[id]) < save.open;
function startMission(save, guide) { const n = needs(save); if (missionProblem(save)) return null; save.cash -= n.cost; save.stock = n.left; return newFlight([...save.stack], { wind: save.wind, crew: crewOf(save), guide: has(save, 'pilot') || knows(save, 'flight') ? { ...guide, hold: (guide?.hold || 0) + (has(save, 'pilot') ? .15 : 0) + (knows(save, 'flight') ? .1 : 0) } : guide, tough: has(save, 'mech') ? 1.6 : 1, rock: save.threat?.id === 'kestrel' }); }
// Buys what the rocket still lacks. Now and then the dearest part comes down short and has to be fetched: returns its id.
function order(save, rnd = Math.random) {
  const n = needs(save); if (missionProblem(save) || !n.buy.length) return '';
  save.cash -= n.cost; const big = n.buy.reduce((a, b) => P[a].cost >= P[b].cost ? a : b), down = save.ch >= 2 && !save.drop && P[big].cost >= 30 && save.day - (save.dropDay || 0) > 3 && rnd() < .3;
  let held = down; for (const id of n.buy) if (held && id === big) held = false; else save.stock[id] = (save.stock[id] || 0) + 1;
  if (down) { save.drop = big; save.dropDay = save.day; return big; } return '';
}
const cancelDrop = save => { if (save.drop) { save.cash += P[save.drop].cost / 2; save.drop = null; } };
// Threats arrive with the story and run on a deadline. toll: people lost if it is missed.
const THREATS = [
  { id: 'raiders', after: 4, days: 6, toll: 8, name: 'Raider machines in the scrapyard', goal: 'Destroy 3 of them outside', pay: 2e3, done: r => r.kills >= 3 && r.kind === 'drone' && !r.lost },
  { id: 'kestrel', after: 6, days: 8, toll: 35, name: 'Asteroid Kestrel', goal: 'Fly an interceptor to 5,000 km and hit it', pay: 8e4, done: r => r.f?.rock === 'hit' },
  { id: 'swarm', after: 11, days: 10, toll: 45, name: 'Three asteroids inbound', goal: 'Break up all three with your ship', pay: 6e5, done: r => r.rocks >= 3 },
  { id: 'warden', after: 13, days: 8, toll: 60, name: 'The Warden', goal: 'Destroy the flagship with your ship', pay: 4e6, done: r => r.boss },
];
// Call after every report. Returns {won, lost, now} threat ids and the twists they uncover.
function threats(save, r, passed = 1) {
  const out = { won: null, lost: null, now: null, toll: 0, twists: [] }, t = save.threat && THREATS.find(x => x.id === save.threat.id);
  if (t) {
    if (t.done(r)) { save.cash += t.pay; save.days += 3; save.threat = null; out.won = t; }
    else if ((save.threat.left -= passed) <= 0) { out.toll = Math.min(t.toll, save.people); save.people -= out.toll; save.threat = null; out.lost = t; }
  }
  if (!save.threat && !out.won && !out.lost) { const n = THREATS.find(x => save.done.includes(x.after) && !save.met.includes(x.id)); if (n) { save.met.push(n.id); save.threat = { id: n.id, left: n.days + (save.ai >= 4 ? 2 : 0) + (knows(save, 'radio') ? 1 : 0) }; out.now = n; } }
  const tw = (k, on) => { if (on && !save.twists.includes(k)) { save.twists.push(k); out.twists.push(k); } };
  tw('A', save.met.includes('kestrel') && save.threat?.id !== 'kestrel'); tw('B', r.bodies?.includes('mars') && save.twists.includes('A')); tw('C', save.terra >= 50); tw('D', out.now?.id === 'warden'); tw('E', r.bodies?.includes('haven'));
  return out;
}
// ---- life in the biodome ----
// You are a machine and need none of this. The pod hall takes one unit of air, water and food a day; every waking person takes another. `days` is the store of air. Sleepers only need power.
const SLEEPERS = [
  { id: 'botany', name: 'Ines Moreau', role: 'Botanist', skill: 'Grows 2 more food a day', line: 'Who let the basil bolt?' },
  { id: 'mech', name: 'Tobias Renn', role: 'Mechanic', skill: 'Wrecked parts survive more often', line: 'Nothing is scrap until I say so.' },
  { id: 'power', name: 'Adaeze Obi', role: 'Power engineer', skill: 'Makes 8 more power a day', line: 'Do not touch the red one. Or the other red one.' },
  { id: 'pilot', name: 'Kaito Mori', role: 'Pilot', skill: 'Rockets fly steadier', line: 'I dreamed about flying the whole time.' },
  { id: 'water', name: 'Lena Brandt', role: 'Hydrologist', skill: 'Recycles 2 more water a day', line: 'You have been drinking that? Brave.' },
  { id: 'geo', name: 'Samir Haddad', role: 'Geologist', skill: 'A quarter more materials from every trip', line: 'Bring me rocks. Any rocks.' },
  { id: 'guard', name: 'Noor Aziz', role: 'Ranger', skill: 'Your rigs hit harder and take more', line: 'Something out there is watching the dome.' },
  { id: 'astro', name: 'Elio Ferri', role: 'Astronomer', skill: 'Science pays a quarter more', line: 'The stars moved. Good. So did we.' },
  { id: 'medic', name: 'Grace Lindqvist', role: 'Doctor', skill: 'Failing pods are easier to save', line: 'Sit. You look terrible.' },
  { id: 'air', name: 'Mateo Cruz', role: 'Air engineer', skill: 'Cleans 2 more air a day', line: 'Breathe normally. Well. Try.' },
];
const has = (save, id) => save.awake.includes(id);
const BUILDS = { garden: 'Garden', recycler: 'Water recycler', scrubber: 'Air scrubber', solar: 'Power core', bunks: 'Bunks' };
function flows(save) {
  const u = save.up, b = k => save.broken[k] ? .3 : 1, mouths = 1 + save.awake.length, asleep = Math.max(0, save.people - save.awake.length);
  return {
    air: { have: save.days, make: u.scrubber * b('scrubber') + (has(save, 'air') ? 2 : 0), use: save.domeUp ? 0 : mouths },
    water: { have: save.water, make: (u.recycler * 1.5 - .5) * b('recycler') + (has(save, 'water') ? 2 : 0), use: mouths },
    food: { have: save.food, make: (u.garden * 1.5 - .5) * b('garden') + (has(save, 'botany') ? 2 : 0) + (knows(save, 'agri') ? 1 : 0), use: mouths },
    power: { have: save.power, make: (6 + u.solar * 4) * b('solar') + (has(save, 'power') ? 8 : 0), use: asleep * .05 + mouths + u.garden + u.recycler + u.scrubber },
  };
}
const canWake = (save, id) => { const s = SLEEPERS.find(x => x.id === id), f = flows(save); return !s || has(save, id) ? 'Already awake.' : save.awake.length >= save.up.bunks * 2 ? 'No free bunk. Build more bunks.' : ['air', 'water', 'food'].some(k => f[k].have < 4) ? 'Not enough stored air, water and food for another person. Keep 4 days of each.' : ''; };
function wake(save, id) { if (canWake(save, id)) return false; save.awake.push(id); return true; }
function sleepAgain(save, id) { const i = save.awake.indexOf(id); if (i < 0) return false; save.awake.splice(i, 1); return true; }
const upgradeCost = (save, k) => { const l = save.up[k]; return { cash: Math.round(90 * 3.2 ** l), mats: l ? { iron: 4 * l, copper: 2 * l } : { scrap: 2 } }; };
const upgradeProblem = (save, k) => { if (save.up[k] >= 6) return 'Fully built.'; const c = upgradeCost(save, k), lack = Object.keys(c.mats).filter(m => (save.mats[m] || 0) < c.mats[m]).map(m => `${c.mats[m] - (save.mats[m] || 0)} ${m}`); if (save.cash < c.cash) lack.unshift(fmtCash(c.cash - save.cash)); return lack.length ? `Still needed: ${lack.join(', ')}.` : ''; };
function upgrade(save, k) { if (upgradeProblem(save, k)) return false; const c = upgradeCost(save, k); save.cash -= c.cash; for (const m in c.mats) save.mats[m] -= c.mats[m]; save.up[k]++; if (k === 'garden') save.beds = save.beds.map((b, i) => b || i >= 3 + save.up.garden ? b : { g: 0 }); return true; }
// Beds: null is empty, g runs 0 to 1 over four days.
function harvest(save, i) { const b = save.beds[i]; if (!b || b.g < 1) return 0; save.beds[i] = null; save.food += 3; return 3; }
function plant(save, i) { if (save.beds[i] || i >= save.beds.length) return false; save.beds[i] = { g: 0 }; return true; }
// Your own core memory. The voice in your head is what is left of it, and every repair brings more back.
const AI = [
  { name: 'Cracked voice', gives: 'Basic tips, and how to fix your pod' },
  { name: 'Clear voice', gives: 'Mission advice', cash: 60, mats: { copper: 4 } },
  { name: 'Diagnostics', gives: 'Names the fault in every emergency', cash: 900, mats: { copper: 10, glass: 2 } },
  { name: 'Flight computer', gives: 'Exact flight readouts', cash: 9e3, mats: { copper: 20, crystal: 1 } },
  { name: 'Watchtower', gives: 'Two more days of warning before every threat', cash: 12e4, mats: { copper: 40, crystal: 4 } },
  { name: 'Whole again', gives: 'You remember everything', cash: 1e6, mats: { crystal: 12 } },
];
const aiProblem = save => { const n = AI[save.ai + 1]; if (!n) return 'Your memory is whole.'; const lack = Object.keys(n.mats).filter(m => (save.mats[m] || 0) < n.mats[m]).map(m => `${n.mats[m] - (save.mats[m] || 0)} ${m}`); if (save.cash < n.cash) lack.unshift(fmtCash(n.cash - save.cash)); return lack.length ? `Still needed: ${lack.join(', ')}.` : ''; };
function upgradeAI(save) { if (aiProblem(save)) return false; const n = AI[++save.ai]; save.cash -= n.cash; for (const m in n.mats) save.mats[m] -= n.mats[m]; return true; }
// Lost programming. Shards of it lie out in the wasteland, and every mission shakes one loose from your own core.
const PROGRAMS = [
  { id: 'nav', name: 'Navigation', shards: 1, gives: 'Every place you have heard of shows on the map' },
  { id: 'salvage', name: 'Salvage', shards: 1, gives: 'A fifth more materials from every trip' },
  { id: 'agri', name: 'Agriculture', shards: 2, gives: 'The garden makes 1 more food a day' },
  { id: 'power', name: 'Power management', shards: 2, gives: 'You and your vehicles run a fifth longer' },
  { id: 'fab', name: 'Fabrication', shards: 2, needs: ['salvage'], gives: 'Fabricated parts come out one star better' },
  { id: 'defence', name: 'Defence', shards: 3, needs: ['nav'], gives: 'Your weapons hit a quarter harder' },
  { id: 'medic', name: 'Life support', shards: 3, needs: ['agri'], gives: 'Failing pods are much easier to save' },
  { id: 'flight', name: 'Flight control', shards: 3, needs: ['nav'], gives: 'Rockets hold steadier in the wind' },
  { id: 'armour', name: 'Damage control', shards: 4, needs: ['defence'], gives: 'You and your vehicles take a fifth less damage' },
  { id: 'radio', name: 'Signals', shards: 4, needs: ['defence'], gives: 'You hear threats coming a day earlier' },
  { id: 'negotiate', name: 'Negotiation', shards: 5, needs: ['radio', 'medic'], gives: 'Strangers join you, and some raiders let you pass' },
  { id: 'order', name: 'The Order directive', shards: 6, needs: ['negotiate', 'armour'], gives: 'What you were really built to do' },
];
const knows = (save, id) => save.programs.includes(id);
const programProblem = (save, id) => { const p = PROGRAMS.find(x => x.id === id), miss = (p.needs || []).filter(n => !knows(save, n)); return knows(save, id) ? 'Installed.' : miss.length ? `Needs ${miss.map(n => PROGRAMS.find(x => x.id === n).name).join(' and ')} first.` : save.shards < p.shards ? `Needs ${p.shards - save.shards} more memory shard${p.shards - save.shards > 1 ? 's' : ''}.` : ''; };
function install(save, id) { if (programProblem(save, id)) return false; save.shards -= PROGRAMS.find(x => x.id === id).shards; save.programs.push(id); return true; }
const EVENTS = ['leak', 'fire', 'scrubber', 'pump', 'blackout', 'podfail', 'blight', 'storm', 'shard', 'knock'];
// What an emergency costs. fixed: 0 (ignored) to 1 (handled perfectly).
function domeEvent(save, id, fixed) {
  const bad = 1 - Math.max(0, Math.min(1, fixed)), take = (k, n) => { const v = Math.min(save[k], Math.round(n * bad * 10) / 10); save[k] -= v; return v; }, brk = k => { if (fixed < .5) save.broken[k] = true; else delete save.broken[k]; return save.broken[k]; }; save.events++;
  const lost = (n, what) => n > 0 ? `You lost ${+n.toFixed(1)} ${what}.` : 'Nothing was lost.';
  if (id === 'leak' || id === 'shard') return { text: lost(take('days', id === 'leak' ? 4 : 6), 'days of air') };
  if (id === 'scrubber') return { text: brk('scrubber') ? 'The air scrubber is crippled until you repair it.' : lost(take('days', 3), 'days of air') };
  if (id === 'pump') return { text: brk('recycler') ? 'The water recycler is crippled until you repair it.' : lost(take('water', 4), 'days of water') };
  if (id === 'blackout' || id === 'storm') return { text: brk('solar') ? 'The power core is crippled until you repair it.' : lost(take('power', 30), 'power') };
  if (id === 'blight') { let n = 0; save.beds = save.beds.map(b => b && Math.random() < bad ? (n++, null) : b); return { text: n ? `${n} beds died.` : 'The garden is clean.' }; }
  if (id === 'fire') return { text: lost(take('food', 5), 'days of food') + (brk('garden') ? ' The garden is damaged.' : '') };
  if (id === 'podfail') { const gone = fixed < .55 - (has(save, 'medic') ? .25 : 0) - (knows(save, 'medic') ? .2 : 0) && save.people > save.awake.length; if (gone) save.people--; return { text: gone ? 'The sleeper in the pod died.' : 'The sleeper is stable.', died: gone }; }
  if (id === 'knock') { if (fixed >= .5) { save.people++; save.rescued++; return { text: 'A stranger joins you. They take an empty pod.' }; } return { text: 'The knocking stops.' }; }
  return { text: '' };
}
// Every mission or trip outside takes a day.
function nextDay(save, rnd = Math.random) {
  save.day++; let lost = 0; save.terra = Math.min(100, save.terra + save.forms * 1.5);
  const f = flows(save), r1 = v => Math.round(v * 10) / 10, short = k => { const n = f[k].have + f[k].make - f[k].use; save[k === 'air' ? 'days' : k] = Math.max(0, r1(k === 'power' ? Math.min(100, n) : n)); return n < 0; };
  const dry = ['air', 'water', 'food', 'power'].filter(short); save.beds = save.beds.map(b => b && { g: Math.min(1, b.g + .25) });
  // whoever the dome cannot carry: first a waking helper, then sleepers, whose pods you have to strip
  for (const k of dry) { if (k !== 'power' && save.awake.length) { save.awake.pop(); lost++; save.people--; } else { const n = Math.min(4, save.people); lost += n; save.people -= n; } }
  save.wind = Math.round((rnd() < .25 ? 9 + rnd() * 6 : rnd() * 7) * (rnd() < .5 ? -1 : 1)); if (save.cash < 20) save.cash = 20; return lost;
}
const filterCost = save => Math.round(40 * 3 ** Math.min(7, save.ch * .7));
// Minerals and machine blocks: what the dome pays for one, in the order a hold is packed.
const MATS = { core: 900, heater: 30, pump: 30, algae: 40, frame: 8, glass: 3, crystal: 400, copper: 5, iron: 3, ice: 6, sand: 1, scrap: 1 };
const addMats = (to, m = {}) => { for (const k in m) if (MATS[k] && m[k] > 0) to[k] = (to[k] || 0) + m[k]; return to; };
function loadHold(save, cap) { const out = {}; for (const k in MATS) { const n = Math.min(cap, save.mats[k] || 0); if (n) { out[k] = n; save.mats[k] -= n; cap -= n; } } return out; }
const SHIPS = [null, { name: 'Swift', cost: 15e4, mats: { iron: 20, copper: 8 }, hold: 60 }, { name: 'Heron', cost: 9e5, mats: { iron: 60, copper: 30, crystal: 4 }, hold: 120 }, { name: 'Albatross', cost: 6e6, mats: { iron: 150, copper: 60, crystal: 16 }, hold: 240 }];
const shipProblem = save => { const n = SHIPS[save.ship + 1]; if (!n) return 'This is the best ship there is.'; const lack = Object.keys(n.mats).filter(k => (save.mats[k] || 0) < n.mats[k]).map(k => `${n.mats[k] - (save.mats[k] || 0)} ${k}`); if (n.cost > save.cash) lack.unshift(fmtCash(n.cost - save.cash)); return lack.length ? 'Still needed: ' + lack.join(', ') + '.' : ''; };
function buildShip(save) { if (shipProblem(save)) return false; const n = SHIPS[++save.ship]; save.cash -= n.cost; for (const k in n.mats) save.mats[k] -= n.mats[k]; return true; }
// Work done on a world by a rover: keeps what was built there.
function keepWorld(save, id, res) { if (['mars', 'moon', 'haven'].includes(id) && res.world && !res.lost) save.worlds[id] = res.world; if (id === 'mars' && !res.lost) save.forms = Math.max(save.forms, res.terraformers || 0); }
// Drone trips and ship flights. res comes from the Field and Ship modes.
function settleTrip(save, kind, res, rnd = Math.random) {
  const lines = [], items = res.lost && kind === 'ship' ? [] : res.items || [], cash = bank(save, items) + (res.lost ? 0 : res.cash || 0), mats = res.lost && kind === 'ship' ? {} : { ...res.mats }; // what already reached base is safe even if the rig is not
  const more = (has(save, 'geo') ? 1.25 : 1) * (knows(save, 'salvage') ? 1.2 : 1); for (const k in mats) mats[k] = Math.round(mats[k] * more);
  save.cash += res.lost ? 0 : res.cash || 0; addMats(save.mats, mats);
  if (cash) lines.push(['Salvage sold', cash]);
  for (const id of res.jobsDone || []) { const j = save.jobs.find(x => x.id === id); if (!j) continue; save.jobs.splice(save.jobs.indexOf(j), 1); save.jobsDone++; save.cash += j.pay; if (j.kind === 'filters') save.days += 3; lines.push(['Side job done', j.pay]); }
  if (res.people) { save.people += res.people; save.rescued += res.people; }
  if (res.seen) save.seen = [...new Set([...save.seen, ...res.seen])];
  if (res.lost && kind === 'ship') { const fix = Math.min(save.cash, 2e4 * save.ship ** 2); save.cash -= fix; lines.push(['Ship tow and repairs', -fix]); }
  const starved = nextDay(save, rnd); return { kind, ...res, items, mats, lines, starved, dead: 0, fresh: [], bodies: res.dest && !res.lost ? [res.dest] : [] };
}
const FIELDS = [{ id: 'scrap', name: 'Ring road scrapyard', lv: 1, pay: 12, parts: ['bottle', 'nozzle', 'mint', 'tube', 'powder', 'binbag', 'sticks'] }, { id: 'suburb', name: 'Drowned suburb', lv: 2, pay: 110, parts: ['tube', 'powder', 'alu', 'sugar', 'nylon', 'kit', 'cone'] }, { id: 'airfield', name: 'Dead airfield', lv: 3, pay: 1100, parts: ['steel', 'alcohol', 'canvas', 'cork', 'spectro', 'kero'] }];
function bank(save, items) { let cash = 0; for (const c of items) { if (c.t === 'cash') cash += c.v; else if (c.t === 'days') save.days += c.v; else if (c.t === 'shard') save.shards += c.v || 1; else if (c.t === 'part') { save.stock[c.id] = (save.stock[c.id] || 0) + 1; if (c.drop) save.drop = null; } } save.cash += cash; return cash; }

// Turns a finished flight into money, parts, people and story progress. Returns lines for the debrief.
function settle(save, f, rnd = Math.random) {
  const lines = [], home = f.end === 'land' || f.end === 'hard', alive = home || f.end === 'lost' && !f.crew || f.end === 'ark' || f.end === 'orbit', was = save.open, old = save.record;
  let n = save.placed, grant = 0; while (n < PLACES.length && f.max >= PLACES[n][0]) grant += PLACES[n++][2];
  save.placed = n; if (f.crew && home) grant *= 1.5;
  if (grant) lines.push([f.crew && home ? 'Height grants, crewed bonus' : 'Height grants', grant]);
  const share = (has(save, 'astro') ? 1.25 : 1) * (home ? 1 : ['life', 'lost', 'ark', 'orbit'].includes(f.end) ? .4 : 0); let sci = 0;
  for (const d of f.data) { const k = d.z + d.id; sci += d.v * share * (save.sci[k] ? .2 : 1); if (share) save.sci[k] = 1; }
  if (f.data.length) lines.push([home ? 'Science data, brought home' : share ? 'Science data, by radio at 40%' : 'Science data, destroyed', sci]);
  const cargo = home ? f.cargo : f.cargo.filter(c => c.t === 'cash').map(c => ({ ...c, v: c.v * share })); const cargoCash = bank(save, cargo);
  if (f.cargo.length) lines.push([home ? 'Cargo sold' : 'Samples, by radio', cargoCash]);
  const worth = f.got.reduce((t, id) => t + P[id].cost, 0), fee = Math.round(worth * Math.min(.5, Math.abs(f.x) / 4e5)); for (const id of f.got) save.stock[id] = (save.stock[id] || 0) + 1;
  if (fee) lines.push([`Recovery truck, ${fmtDist(Math.min(2e7, Math.abs(f.x)))} away`, -fee]);
  save.cash = Math.max(0, save.cash + grant + sci - fee);
  const dead = f.crew && !alive ? f.crew : 0; save.people -= dead; if (dead) save.awake.splice(0, dead);
  save.open = unlockCount(save.open, f.max, old); save.record = Math.max(old, f.max);
  if (home) addMats(save.mats, f.mats); if (f.end === 'orbit') save.domeUp = true;
  const starved = nextDay(save, rnd);
  return { kind: 'fly', f, home, lines, worth, dead, starved, old, max: f.max, crew: f.crew, data: f.data, bodies: f.bodies, site: f.site?.id, fresh: PARTS.slice(was, save.open).map(p => p.id) };
}

// Story goals. `who` lines are spoken by Pell before the goal; done() looks at the last report.
// Story missions. Several can be open at once: `need` lists the missions that must be done first.
const STORY = [
  { need: [], goal: 'Fly a bottle rocket higher than 30 m', pay: 40, done: r => r.max > 30 },
  { need: [], goal: 'Go outside with the drone and bring something home', pay: 60, done: r => r.kind === 'drone' && !r.lost && (r.items.length || Object.keys(r.mats).length) },
  { need: [0], goal: 'Land a rocket in one piece under a parachute', pay: 120, done: r => r.f?.end === 'land' && r.f.chute === 'open' && r.max > 40 },
  { need: [0], goal: 'Bring home science data from above 2 km', pay: 600, done: r => r.home && r.data.some(d => d.z >= 1) },
  { need: [2], goal: 'Land a mini rover at the old launch complex, 25 km east', pay: 4e3, done: r => r.site === 'complex' && r.f.cargo.length },
  { need: [3], goal: 'Pass 100 km and bring the nose home', pay: 15e3, done: r => r.home && r.max > 1e5 },
  { need: [5], goal: 'Fly a crew past 100 km and bring them home alive', pay: 6e4, done: r => r.home && r.crew && r.max > 1e5 },
  { need: [6], goal: 'Put a lander on the Moon and bring its samples home', pay: 4e5, done: r => r.home && r.bodies.includes('moon') && r.f.cargo.length },
  { need: [5], goal: 'Land a rover on Mars', pay: 2e5, done: r => r.bodies?.includes('mars') },
  { need: [8], goal: 'Build a working terraformer on Mars', pay: 2e5, done: (r, s) => s.forms > 0 },
  { need: [5], goal: 'Build the Swift and dock it at the station', pay: 3e5, done: r => r.kind === 'ship' && r.docked && !r.lost },
  { need: [10], goal: 'Build a heavy frame and walk on the Moon or Mars in it', pay: 4e5, done: r => r.exo && !r.lost && r.bodies.some(b => b === 'moon' || b === 'mars') },
  { need: [9], goal: 'Terraform Mars to 50%', pay: 1e6, done: (r, s) => s.terra >= 50 },
  { need: [6, 12], goal: 'Lift the whole biodome into orbit', pay: 3e6, done: r => r.f?.end === 'orbit' },
  { need: [8], goal: 'Send a probe past Proxima Centauri', pay: 2e6, done: r => r.max > 4.25 * LY },
  { need: [14], goal: 'Break light speed and land a rover on Haven, 1,200 light years out', pay: 15e6, done: r => r.bodies?.includes('haven') },
  { need: [13, 15], goal: 'Fly the Ark, with everyone aboard, and land it on Haven', pay: 0, done: r => r.f?.end === 'ark' },
];
const openMissions = save => STORY.map((m, i) => i).filter(i => !save.done.includes(i) && STORY[i].need.every(n => save.done.includes(n)));
function advance(save, r) {
  const won = []; let hit;
  while ((hit = openMissions(save).find(i => STORY[i].done(r, save))) !== undefined) { won.push(STORY[hit]); save.done.push(hit); save.ch = save.done.length; save.cash += STORY[hit].pay; save.days += 3; save.shards++; if (save.track === hit) save.track = null; }
  if (save.track === null) save.track = openMissions(save)[0] ?? null;
  return won;
}
// Side jobs in the open world. Three are on offer at a time.
const JOBS = { rescue: { pay: 150, places: ['suburb', 'airfield', 'canyon'] }, mast: { pay: 120, places: ['mast1', 'mast2', 'mast3'] }, cache: { pay: 200, places: ['canyon', 'suburb', 'vault'] }, camp: { pay: 300, places: ['camp1', 'camp2'] }, convoy: { pay: 350, places: ['road'] }, filters: { pay: 80, places: ['scrap', 'airfield', 'suburb'] } };
function fillJobs(save, rnd = Math.random) {
  for (let guard = 0; save.jobs.length < 3 && guard < 30; guard++) {
    const kinds = Object.keys(JOBS).filter(k => save.ch >= 3 || !['camp', 'convoy'].includes(k)), kind = kinds[Math.floor(rnd() * kinds.length)], ps = JOBS[kind].places, place = ps[Math.floor(rnd() * ps.length)];
    if (!save.jobs.some(j => j.kind === kind || j.place === place)) save.jobs.push({ id: `${kind}${save.day}-${guard}`, kind, place, pay: Math.round(JOBS[kind].pay * 2 ** Math.min(9, save.ch * .8)) });
  }
}

if (typeof module !== 'undefined') module.exports = { PARTS, P, MAX_PARTS, LY, C, stagesOf, problem, newFlight, stageNow, dropStage, dropBoosters, openChute, readScience, canLand, peakOf, fallPoint, step, unlockCount, fmtDist, fmtTime, fmtCash, PLACES, BODIES, START, startMission, settle, advance, nextDay, needs, bank, missionProblem, canOrbit, order, cancelDrop, threats, THREATS, intercept, ROCK, openMissions, fillJobs, SLEEPERS, EVENTS, flows, canWake, wake, sleepAgain, upgradeCost, upgradeProblem, upgrade, AI, aiProblem, upgradeAI, PROGRAMS, programProblem, install, harvest, plant, domeEvent, loadHold, addMats, SHIPS, shipProblem, buildShip, keepWorld, settleTrip, ZONES, zoneOf, filterCost, STORY };

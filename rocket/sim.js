// Parts list and flight physics. No DOM here, so sim.test.js can run it in Node.
const C = 299792458, LY = 9.4607e15, AU = 1.496e11, YR = 3.156e7, R = 6.371e6, WARP_MIN = 1e9, MAX_PARTS = 16;

// Order is unlock order. `at`: height (m) that unlocks a part outright; any new record also unlocks the next one.
// m dry kg, fuel kg, f thrust N, ve exhaust m/s, a frontal area m2, life mission seconds, stab steadiness,
// warp speed in multiples of c (mdot kg/s used instead of f/ve). r,l are drawing sizes, not real ones.
const PARTS = [
  { id: 'cap', kind: 'pod', name: 'Bottle cap', at: 0, m: .01, cd: .6, life: 300, stab: 0, r: .3, l: .35, note: 'Blunt, free, slightly sticky.' },
  { id: 'bottle', kind: 'tank', name: 'Plastic bottle', at: 0, m: .04, fuel: .5, a: .0095, r: .5, l: 1.7, note: 'Water and pumped-up air.' },
  { id: 'nozzle', kind: 'engine', name: 'Bottle nozzle', at: 0, m: .01, f: 40, ve: 45, a: .002, r: .3, l: .35, note: 'Pull the cork and stand back.', jet: '#bfe9ff' },
  { id: 'cardfins', kind: 'fins', name: 'Cardboard fins', at: 30, m: .015, stab: .55, r: .5, l: 0, note: 'Keeps the pointy end up.' },
  { id: 'mint', kind: 'engine', name: 'Cola and mint jet', at: 60, m: .02, f: 75, ve: 95, a: .002, r: .32, l: .4, note: 'Twice the push, all of the mess.', jet: '#c98a55' },
  { id: 'foam', kind: 'pod', name: 'Foam nose cone', at: 130, m: .02, cd: .25, life: 300, stab: .1, r: .5, l: 1.2, note: 'Half the drag.' },
  { id: 'tube', kind: 'tank', name: 'Cardboard tube', at: 200, m: .1, fuel: 1.2, a: .008, r: .5, l: 2, note: 'Packed by hand, carefully.' },
  { id: 'powder', kind: 'engine', name: 'Firework motor', at: 300, m: .08, f: 160, ve: 700, a: .003, r: .36, l: .5, note: 'First real flame.', jet: '#ffb13d' },
  { id: 'sticks', kind: 'boost', name: 'Strap-on fireworks', at: 1200, m: .2, fuel: 1, f: 300, ve: 750, a: .004, r: .2, l: 2, note: 'A pair. They drop off when spent.', jet: '#ff7a5c' },
  { id: 'alu', kind: 'tank', name: 'Aluminium tube', at: 2500, m: 10, fuel: 90, a: .05, r: .62, l: 2.4, note: 'The shed is now a workshop.' },
  { id: 'sugar', kind: 'engine', name: 'Sugar rocket motor', at: 4000, m: 5, f: 7000, ve: 1250, a: .05, r: .45, l: .7, note: 'Runs on baking supplies.', jet: '#ffd27a' },
  { id: 'cone', kind: 'pod', name: 'Instrument cone', at: 12e3, m: 8, cd: .16, life: 864e2, stab: .5, r: .62, l: 1.9, note: 'Gyroscope holds it straighter.' },
  { id: 'steel', kind: 'tank', name: 'Steel tank', at: 35e3, m: 700, fuel: 8e3, a: 2, r: .8, l: 2.8, note: 'Checkerboard paint included.' },
  { id: 'alcohol', kind: 'engine', name: 'Alcohol engine', at: 60e3, m: 400, f: 26e4, ve: 2200, a: 1, r: .6, l: 1.1, note: 'Liquid fuel and a turbopump.', jet: '#ffa04a' },
  { id: 'steelfins', kind: 'fins', name: 'Steel fins', at: 1e5, m: 60, stab: .8, r: .8, l: 0, note: 'Rock steady in thick air.' },
  { id: 'kero', kind: 'engine', name: 'Kerosene engine', at: 3e5, m: 500, f: 95e4, ve: 3000, a: 1, r: .62, l: 1.2, note: 'The orbital workhorse.', jet: '#ffc45e' },
  { id: 'orange', kind: 'tank', name: 'Foam-clad tank', at: 6e5, m: 2e3, fuel: 45e3, a: 10, r: 1, l: 3.4, note: 'Forty-five tonnes of go.' },
  { id: 'srb', kind: 'boost', name: 'Solid boosters', at: 15e5, m: 7e3, fuel: 8e4, f: 3.6e6, ve: 2600, a: 4, r: .36, l: 4, note: 'A pair. No off switch.', jet: '#fff0c0' },
  { id: 'capsule', kind: 'pod', name: 'Crew capsule', at: 4e6, m: 2500, cd: .3, life: 14 * 86400, stab: .9, r: .95, l: 1.6, note: 'Two weeks of air and snacks.' },
  { id: 'hydro', kind: 'engine', name: 'Hydrogen engine', at: 2e7, m: 1500, f: 2e6, ve: 4400, a: 2, r: .75, l: 1.5, note: 'The best chemistry can do.', jet: '#9fd0ff' },
  { id: 'mega', kind: 'tank', name: 'Stainless mega tank', at: 1e8, m: 8e3, fuel: 2e5, a: 40, r: 1.25, l: 4, note: 'Welded in a field.' },
  { id: 'probe', kind: 'pod', name: 'Deep space probe', at: 6e9, m: 600, cd: .3, life: 50 * YR, stab: 1, r: .9, l: 1.5, note: 'Phones home for fifty years.' },
  { id: 'nuclear', kind: 'engine', name: 'Nuclear thermal engine', at: 5e10, m: 4e3, f: 6e6, ve: 9e3, a: 4, r: .8, l: 1.7, note: 'Hydrogen through a hot reactor.', jet: '#ff8fb0' },
  { id: 'ion', kind: 'engine', name: 'Ion drive', at: 2e13, m: 1500, f: 900, ve: 9e4, a: 2, r: .7, l: .8, note: 'Only for upper stages, already in space.', jet: '#6fb6ff' },
  { id: 'pulse', kind: 'engine', name: 'Nuclear pulse drive', at: 6e13, m: 2e4, f: 4e7, ve: 2.5e5, a: 20, r: 1.2, l: 1.6, note: 'Rides its own explosions.', jet: '#fff3d0' },
  { id: 'deut', kind: 'tank', name: 'Deuterium spheres', at: 5e14, m: 6e3, fuel: 3e5, a: 40, r: 1.3, l: 2.6, note: 'Star fuel, kept very cold.' },
  { id: 'fusion', kind: 'engine', name: 'Fusion torch', at: 15e14, m: 3e4, f: 9e6, ve: 6e6, a: 20, r: 1, l: 2, note: 'A small sun pointed backwards.', jet: '#8ff5ff' },
  { id: 'cryo', kind: 'pod', name: 'Cryosleep pod', at: 2.5 * LY, m: 2e4, cd: .3, life: 250 * YR, stab: 1, r: 1.1, l: 2.2, note: 'Sleep for 250 years.' },
  { id: 'anti', kind: 'engine', name: 'Antimatter engine', at: 12 * LY, m: 5e4, f: 3e7, ve: 1.2e8, a: 20, r: 1.1, l: 2, note: 'Close to light speed, never past it.', jet: '#ff8cf0' },
  { id: 'exotic', kind: 'tank', name: 'Magnetic bottle', at: 60 * LY, m: 2e3, fuel: 4e5, a: 30, r: 1.2, l: 3.2, note: 'Bottles again. Holds exotic matter.' },
  { id: 'warp', kind: 'engine', name: 'Warp ring', at: 150 * LY, m: 4e4, warp: 40, mdot: 4e5 / (50 * YR), a: 60, r: 1.5, l: 1.2, note: 'Forty times light speed. Starts past 1 million km.', jet: '#7f9bff' },
  { id: 'hyper', kind: 'engine', name: 'Hyperdrive', at: 2500 * LY, m: 6e4, warp: 2e4, mdot: 4e5 / (60 * YR), a: 60, r: 1.4, l: 1.8, note: 'Across the galaxy in one tank.', jet: '#59ffe0' },
  { id: 'crystal', kind: 'pod', name: 'Time crystal cabin', at: 1e6 * LY, m: 1e4, cd: .3, life: 5000 * YR, stab: 1, r: 1, l: 2.2, note: 'Five thousand years go by outside.' },
  { id: 'worm', kind: 'engine', name: 'Wormhole engine', at: 3e7 * LY, m: 8e4, warp: 3e8, mdot: 4e5 / (60 * YR), a: 60, r: 1.5, l: 2, note: 'The edge of everything is now in range.', jet: '#ffffff' },
];
const P = Object.fromEntries(PARTS.map(p => [p.id, p]));

// Stack is listed top to bottom. A tank below an engine starts a new stage; engines in a row fire together.
// Returns stages in firing order (bottom first).
function stagesOf(stack) {
  const out = []; let s = null;
  for (const id of stack) {
    const p = P[id];
    if (p.kind === 'pod') continue;
    if (!s || (p.kind === 'tank' && s.engines.length)) out.push(s = { parts: [], engines: [], boosters: [], dry: 0, fuel: 0, f: 0, mdot: 0, warp: 0, stab: 0, a: 0 });
    s.parts.push(p); s.a = Math.max(s.a, p.a || 0);
    if (p.kind === 'boost') { s.boosters.push({ p, dry: p.m, fuel: p.fuel }); continue; }
    s.dry += p.m; s.fuel += p.fuel || 0; s.stab = Math.max(s.stab, p.kind === 'fins' ? p.stab : 0);
    if (p.kind === 'engine') { s.engines.push(p); s.f += p.f || 0; s.mdot += p.warp ? p.mdot : p.f / p.ve; s.warp = Math.max(s.warp, p.warp || 0); }
  }
  for (const s of out) { s.fuel0 = s.fuel; s.ve = s.warp ? 0 : s.f / s.mdot; }
  return out.reverse();
}
const massOf = (stages, i, pod) => stages.slice(i).reduce((t, s) => t + s.dry + s.fuel + s.boosters.reduce((b, x) => b + x.dry + x.fuel, 0), pod.m);
const liftOf = (s, mass) => ((s.warp ? 0 : s.f) + s.boosters.reduce((t, b) => t + b.p.f, 0)) / (mass * 9.81);

function problem(stack) {
  const st = stagesOf(stack), pod = P[stack[0]];
  if (!st.length) return 'Add a tank and an engine.';
  for (const [i, s] of st.entries()) {
    if (!s.engines.length) return `Stage ${i + 1} needs an engine under its tanks.`;
    if (!s.fuel) return `Stage ${i + 1} needs a tank above its engine.`;
    if (s.warp && s.engines.some(e => !e.warp)) return `Stage ${i + 1} mixes faster-than-light and ordinary engines. Put a tank between them.`;
  }
  if (st[0].warp) return 'Faster-than-light engines only start in deep space. Add an ordinary stage below.';
  if (liftOf(st[0], massOf(st, 0, pod)) <= 1.05) return 'Too heavy to lift off. Add engines or remove weight.';
  return '';
}

const newFlight = stack => ({ pod: P[stack[0]], stages: stagesOf(stack), i: 0, h: 0, u: 0, v: 0, T: 0, t: 0, tilt: 0, spin: 0, gust: 0, max: 0, idle: 0, warp: 1, burning: false, ftl: false, end: '' });
const dropStage = f => { if (f.i < f.stages.length - 1) { f.i++; f.idle = 0; return true; } return false; };

// dt is player seconds; f.warp is how many mission seconds pass in each of them.
function step(f, dt, steer, rnd = Math.random) {
  if (f.end) return;
  const s = f.stages[f.i], last = f.i === f.stages.length - 1, { pod } = f;
  f.t += dt;
  // Attitude runs in player time so steering feels the same at any time warp.
  const air = Math.exp(-f.h / 8500) * Math.min(1, Math.abs(f.v) / 30), stab = Math.min(1.5, s.stab + pod.stab);
  f.gust += -f.gust * 1.5 * dt + (rnd() - .5) * 9 * Math.sqrt(dt);
  f.spin += (air * ((1 - stab) * 2.5 * Math.sin(f.tilt) + f.gust * Math.max(.1, 1 - .6 * stab)) + steer * 4 - f.spin * (1 + 2 * stab) - f.tilt * 5 * pod.stab) * dt;
  f.tilt += f.spin * dt;

  const ready = !s.warp || f.h > WARP_MIN, fuelled = s.fuel > 0 && ready;
  f.burning = fuelled || s.boosters.some(b => b.fuel > 0);
  f.ftl = fuelled && s.warp > 0;
  if (s.fuel <= 0 && !f.burning && !last && (f.idle += dt) > 1.5) dropStage(f);
  const ramp = (f.T - 4) / 1.5;
  f.warp = Math.max(1, fuelled ? Math.min(ramp, s.fuel0 / s.mdot / 8) : s.fuel <= 0 && !last ? f.T / 30 : ramp);

  const span = Math.min(f.warp * dt, pod.life - f.T), n = Math.min(60, Math.ceil(span / .1)) || 1, d = span / n, cos = Math.cos(f.tilt);
  let area = 0; for (const x of f.stages.slice(f.i)) area = Math.max(area, x.a);
  for (let k = 0; k < n; k++) {
    const m = massOf(f.stages, f.i, pod); let push = 0;
    if (fuelled) { const q = Math.min(s.fuel, s.mdot * d); s.fuel -= q; push = q * s.ve; }
    for (const b of s.boosters) { const q = Math.min(b.fuel, b.p.f / b.p.ve * d); b.fuel -= q; push += q * b.p.ve; }
    const g = 9.81 * (R / (R + f.h)) ** 2, drag = .6 * Math.exp(-f.h / 8500) * pod.cd * area;
    f.u += push / m * cos - g * d;
    f.u /= 1 + drag * Math.abs(f.u) / m * d;
    if (f.h <= 0 && f.u < 0) f.u = 0;
    f.v = f.ftl ? s.warp * C : C * Math.tanh(f.u / C); // u is rapidity x c, so thrust alone never passes light speed
    f.h = Math.max(0, f.h + f.v * d); f.T += d;
  }
  for (const b of s.boosters) if (b.fuel <= 0) b.dry = 0;
  f.max = Math.max(f.max, f.h);
  const canPush = f.burning || f.stages.slice(f.i).some(x => x.fuel > 0 && !x.warp);
  if (f.T >= pod.life * .999999) f.end = 'life';
  else if (f.max > 0 && f.h <= 0) f.end = 'ground';
  else if (f.max > 0 && f.v < 0 && !canPush) f.end = 'top';
  else if (f.max <= 0 && f.t > 6) f.end = 'pad';
}

// How many parts are open after a flight: everything the new record reaches, and always at least one more.
const unlockCount = (count, height, record) => height <= record ? count : Math.min(PARTS.length, Math.max(count + 1, PARTS.filter(p => p.at <= height).length));

const PLACES = [[10, 'a tree'], [93, 'the Statue of Liberty'], [330, 'the Eiffel Tower'], [828, 'the Burj Khalifa'], [2000, 'the clouds'], [8849, 'Mount Everest'], [11e3, 'airliners'], [3e4, 'weather balloons'], [1e5, 'the edge of space'], [4.08e5, 'the space station'], [2.02e7, 'GPS satellites'], [3.844e8, 'the Moon'], [7.8e10, 'the orbit of Mars'], [6.29e11, 'Jupiter'], [1.28e12, 'Saturn'], [5.76e12, 'Pluto'], [2.5e13, 'Voyager 1'], [3e14, 'the Oort cloud'], [4.25 * LY, 'Proxima Centauri'], [26e3 * LY, 'the centre of the Milky Way'], [2.5e6 * LY, 'Andromeda'], [5.4e7 * LY, 'the Virgo cluster'], [4.65e10 * LY, 'the edge of the observable universe']];

const num = x => x >= 1e9 ? num(x / 1e9) + ' billion' : x >= 1e6 ? num(x / 1e6) + ' million' : x >= 100 ? Math.round(x).toLocaleString('en-US') : x >= 10 ? x.toFixed(1) : x.toFixed(2);
const fmtDist = h => h < 1e4 ? (h < 100 ? h.toFixed(1) : num(h)) + ' m' : h < AU * .5 ? num(h / 1e3) + ' km' : h < LY * .1 ? num(h / AU) + ' AU' : num(h / LY) + ' light years';
const fmtSpeed = v => Math.abs(v) < 1e4 ? Math.round(v).toLocaleString('en-US') + ' m/s' : Math.abs(v) < .01 * C ? num(v / 1e3) + ' km/s' : num(v / C) + ' × light speed';
const fmtTime = t => t < 120 ? t.toFixed(0) + ' s' : t < 7200 ? (t / 60).toFixed(0) + ' min' : t < 172800 ? (t / 3600).toFixed(0) + ' hours' : t < YR * 2 ? (t / 86400).toFixed(0) + ' days' : num(t / YR) + ' years';
const fmtKg = m => m < 1 ? Math.round(m * 1000) + ' g' : m < 1000 ? +m.toFixed(1) + ' kg' : +(m / 1000).toFixed(1) + ' t';

if (typeof module !== 'undefined') module.exports = { PARTS, P, MAX_PARTS, LY, C, stagesOf, problem, newFlight, dropStage, step, unlockCount, fmtDist, fmtTime, PLACES };

// Pilotable spaceship: Ship.start(opts, done), Ship.frame(dt) -> {scene, camera}, Ship.key(event, isDown), Ship.active.
// Units are made up and compact: the ship is about 3 across, the Moon is half a minute away.
const Ship = (() => {
  const LEVELS = [null, { cruise: 62, boost: 135, hull: 100, hold: 20, laser: 15, shield: 60, gun: 6, missiles: 6 }, { cruise: 74, boost: 160, hull: 160, hold: 45, laser: 24, shield: 90, gun: 9, missiles: 9 }, { cruise: 88, boost: 185, hull: 240, hold: 90, laser: 38, shield: 140, gun: 13, missiles: 14 }];
  const SIZE = 3, RANGE = 230, BOLT = 430, FOE_BOLT = 185;

  // ---- rules, no THREE needed (vectors are anything with x, y, z) ----
  const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }), dot3 = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z, len = a => Math.hypot(a.x, a.y, a.z);
  // gap: metres to the port along its axis, off: sideways metres, angle: radians between nose and port
  const dockCheck = ({ gap, off, speed, angle }) => gap > 6 || gap < -2 ? 'Move closer to the port' : off > 2.5 ? 'Line up with the lights' : angle > .35 ? 'Point straight at the port' : speed > 4 ? 'Too fast, slow under 4 m/s' : '';
  const total = m => Object.values(m).reduce((a, b) => a + b, 0);
  function load(hold, cap, id, n) { const take = Math.max(0, Math.min(n, cap - total(hold.carried) - total(hold.mined))); if (take) hold.mined[id] = (hold.mined[id] || 0) + take; return take; }
  // distance along a unit ray to a sphere, or Infinity
  function raySphere(from, dir, c, r) { const o = sub(c, from), t = dot3(o, dir), d2 = dot3(o, o) - t * t; if (d2 > r * r) return Infinity; const q = t - Math.sqrt(r * r - d2); return q > 0 ? q : dot3(o, o) < r * r ? 0 : Infinity; }
  const sheltered = (pos, sun, balls) => balls.some(b => !b.dead && b.r > 9 && raySphere(pos, sun, b.p, b.r) < (b.far || 500));
  // returns null or {n: push direction, depth, hit: closing speed}
  function bump(pos, vel, r, c, cr) { const d = sub(pos, c), l = len(d), depth = r + cr - l; if (depth <= 0) return null; const n = l ? { x: d.x / l, y: d.y / l, z: d.z / l } : { x: 0, y: 1, z: 0 }; return { n, depth, hit: Math.max(0, -dot3(vel, n)) }; }
  const damage = hit => Math.max(0, hit - 5) * .7;
  const absorb = (shield, n) => { const a = Math.min(shield, n); return { shield: shield - a, through: n - a }; };
  // seconds until a shot of this speed meets a target, 0 if it never can. v is the target's speed relative to the shooter.
  function leadTime(from, to, v, shot) { const d = sub(to, from), a = dot3(v, v) - shot * shot, b = dot3(d, v), c = dot3(d, d); if (Math.abs(a) < 1e-6) return b < 0 ? -c / (2 * b) : 0; const q = b * b - a * c; if (q < 0) return 0; const r = Math.sqrt(q), t = [(-b - r) / a, (-b + r) / a].filter(t => t > 0); return t.length ? Math.min(...t) : 0; }
  const bossStage = parts => parts.node > 0 ? 1 : parts.gun > 0 ? 2 : parts.core > 0 ? 3 : 4;

  let S = null, view; // S is everything about the current trip
  const say = (...a) => { const [k, ...r] = a; if (typeof Snd !== 'undefined') Snd[k]?.(...r); };
  const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
  let seed = 1; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, span = (a, b) => a + rnd() * (b - a);
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

  // ---- node materials (TSL), built on first use ----
  // Moving values hang off material.uniforms so the flight code can set them each frame.
  let kit; const K = () => kit ||= (() => {
    const { Fn, vec3, vec4, float, uniform, mix, smoothstep, clamp, pow, exp, abs, max, min, dot, normalize, length, fract, floor, step, reflect, sin, positionWorld, positionGeometry, normalGeometry, normalWorld, normalWorldGeometry, cameraPosition, uv, hash, instanceIndex, mx_noise_float, mx_fractal_noise_float } = TSL;
    const sq = x => x.mul(x), sat = x => clamp(x, 0, 1), fb = (p, o = 5) => mx_fractal_noise_float(p, o, 2.03, .5), C = hex => { const c = new THREE.Color(hex); return vec3(c.r, c.g, c.b); };
    const h33 = Fn(([q]) => { const a = fract(q.mul(vec3(.1031, .1030, .0973))).toVar(); a.addAssign(dot(a, a.yxz.add(33.33))); return fract(a.xxy.add(a.yxx).mul(a.zyx)); });
    const node = (M, o, u, color) => { const m = new M(o); m.uniforms = u; m.colorNode = color; return m; }, add = { transparent: true, depthWrite: false };
    const starLayer = (d, n, rare, size) => { const q = d.mul(n), c = floor(q), r = h33(c), l = length(fract(q).sub(.5).sub(r.sub(.5).mul(.7))), k = h33(c.add(71)); return mix(vec3(1, .72, .5), vec3(.55, .75, 1), k.y).mul(smoothstep(size, 0, l)).mul(step(rare, k.x)).mul(pow(k.z, 5).mul(7).add(.35)); };
    const sky = (sun, flare) => Fn(() => {
      const d = normalize(normalWorldGeometry).toVar(), band = exp(sq(dot(d, vec3(.262, .943, -.21)).add(fb(d.mul(1.4), 3).mul(.35)).mul(2.1)).negate()).toVar();
      const w = vec3(fb(d.mul(1.7).add(3), 4), fb(d.mul(1.9).add(11), 4), fb(d.mul(1.5).sub(7), 4)).toVar();
      const n = fb(d.mul(2.3).add(w.mul(1.5)), 7).toVar(), m = fb(d.mul(1.2).add(w.mul(.9)).add(20), 6).toVar(), e = fb(d.mul(4.2).add(w.mul(2.2)).add(40), 7).toVar(), edge = float(1).sub(abs(e).mul(2.6)).max(0).toVar();
      const gas = sat(n.mul(1.25).add(.42)).toVar(), veil = sat(m.mul(1.35).add(.42)).toVar();
      const c = mix(vec3(.0028, .0055, .017), vec3(.006, .004, .02), sat(d.y.mul(.5).add(.5))).toVar();
      c.addAssign(vec3(.004, .115, .17).mul(veil.mul(veil).mul(veil)).mul(1.15)); // far teal veil
      c.addAssign(vec3(.15, .016, .15).mul(pow(gas, 3)).mul(band.mul(.9).add(.22))); // magenta body
      c.addAssign(vec3(.62, .19, .05).mul(pow(sat(gas.mul(veil).mul(1.9).sub(.28)), 2)).mul(band).mul(1.1)); // hot heart
      c.addAssign(vec3(.10, .5, .55).mul(pow(edge, 9)).mul(veil).mul(gas).mul(.55)); // lit filaments
      const dust = smoothstep(.02, .38, fb(d.mul(3.1).add(w.mul(1.9)).add(63), 6)).mul(band.mul(.75).add(.25)).toVar(); c.mulAssign(float(1).sub(dust.mul(.86)));
      c.addAssign(vec3(.34, .10, .045).mul(smoothstep(0, .12, dust).mul(smoothstep(.45, .1, dust))).mul(gas).mul(band).mul(.35)); // bright rims on the dust
      c.addAssign(starLayer(d, 95, .9, .1).mul(.8).add(starLayer(d, 210, .84, .13).mul(.35)).add(starLayer(d, 34, .93, .05).mul(2.2)).mul(float(1).sub(dust.mul(.8))));
      const mu = dot(d, sun).max(0); c.addAssign(vec3(1, .78, .5).mul(smoothstep(.99945, .99965, mu).mul(30).add(pow(mu, 700).mul(2.4)).add(pow(mu, 40).mul(flare.mul(.5).add(.16)))));
      c.addAssign(vec3(.2, .05, .02).mul(flare).mul(veil.add(.4))); return vec4(c, 1);
    })();
    // bowl, raised rim and ejecta with their exact slope; returns (slope, height)
    const craters = Fn(([p]) => { const b = floor(p.sub(.5)), g = vec3(0).toVar(), h = float(0).toVar(); for (let i = 0; i < 8; i++) { const c = b.add(vec3(i & 1, i >> 1 & 1, i >> 2)).toVar(), r = h33(c.add(5)).toVar(), o = p.sub(c.add(.5).add(h33(c).sub(.5).mul(.6))).toVar(), l = length(o).max(1e-4).toVar(), R = r.x.mul(r.x).mul(.3).add(.12).toVar(), t = l.div(R).toVar(), on = step(.35, r.y);
      const bowl = step(t, 1), fade = exp(t.sub(1).mul(-4)); h.addAssign(mix(fade.mul(.34), t.mul(t).mul(1.34).sub(1), bowl).mul(R).mul(on)); g.addAssign(o.div(l).mul(mix(fade.mul(-1.36), t.mul(2.68), bowl)).mul(on).mul(step(t, 2.4))); } return vec4(g, h); });
    const lit = (n, b, sun) => max(0, dot(b, sun)).mul(smoothstep(-.1, .18, dot(n, sun)));
    const slope = (f, n, e, k) => { const h = f(n).toVar(), g = vec3(f(n.add(vec3(e, 0, 0))), f(n.add(vec3(0, e, 0))), f(n.add(vec3(0, 0, e)))).sub(h).div(e).toVar(); return [h, normalize(n.sub(g.sub(n.mul(dot(g, n))).mul(k))).toVar()]; };
    const planets = {
      // Earth: a wild desert. Ochre dunes, red rock, pale salt where seas were, dust storms, and one green glint
      home: sun => Fn(() => {
        const n = normalize(positionGeometry).toVar(), v = normalize(cameraPosition.sub(positionWorld)).toVar(), nv = dot(n, v).toVar(), ns = dot(n, sun).toVar(), warp = vec3(fb(n.mul(1.9).add(1), 4), fb(n.mul(2.1).add(9), 4), fb(n.mul(1.8).sub(5), 4)).toVar();
        const [h, b] = slope(p => { const q = fb(p.mul(1.9).add(warp.mul(.5)).add(4), 8); return q.sub(smoothstep(.05, 0, abs(fb(p.mul(2.7).add(warp).add(12), 6))).mul(smoothstep(0, .2, q)).mul(.14)); }, n, .0016, .085), high = smoothstep(.0, .05, h).toVar(), a = fb(n.mul(9).add(warp), 6).toVar(), f = fb(n.mul(30), 6).toVar();
        const gorge = smoothstep(.06, 0, abs(fb(n.mul(2.7).add(warp).add(12), 6))).mul(high), strata = sin(h.mul(95).add(a.mul(5))).mul(.5).add(.5), dunes = sin(dot(n, vec3(140, 60, 95)).add(a.mul(16)).add(f.mul(5))).mul(.5).add(.5);
        const sand = mix(C('#b8743a'), C('#e0a860'), sat(a.add(.5))).mul(dunes.mul(.16).add(.9)), rock = mix(C('#6d2a17'), C('#b4502a'), strata.mul(.6).add(f.mul(.5)).add(.1)), land = mix(mix(sand, rock, smoothstep(.06, .26, h.add(a.mul(.16)))), C('#3b1710'), gorge.mul(.7));
        const bed = mix(C('#8c6a4c'), C('#dccbb0'), smoothstep(.02, .3, h.negate().add(a.mul(.18)))), c = mix(bed, land, high).mul(f.mul(.5).add(1)).toVar(); c.assign(mix(c, C('#2c2320'), smoothstep(.3, .55, fb(n.mul(5).add(30), 6)).mul(.55)));
        // storms and haze sit on shells above the ground, found along the eye ray, and shade what is below
        const swirl = fb(n.mul(4.5).add(warp.mul(2.4)), 5), storm = (q, o = 8) => smoothstep(.06, .5, fb(q.mul(vec3(1.7, 2.9, 1.7)).add(warp.mul(1.7)).add(70), o).add(swirl.mul(.35))), at = z => normalize(n.add(v.mul(float(z).div(max(nv, .22))))), c1 = at(.013).toVar(), low = storm(c1).toVar(), shade = storm(normalize(n.add(sun.mul(.018)))), toSun = storm(normalize(c1.add(sun.mul(.016)))), thin = smoothstep(.16, .6, fb(at(.03).mul(vec3(2.4, 8, 2.4)).add(warp.mul(.8)).add(5), 6)).mul(.42);
        const dusk = mix(vec3(1.5, .48, .2), vec3(1.06, .98, .88), smoothstep(0, .38, ns)); c.mulAssign(dusk.mul(lit(n, b, sun)).mul(2.6).mul(float(1).sub(shade.mul(.55))).add(vec3(.006, .006, .01)));
        const sunny = smoothstep(-.1, .45, ns), bank = mix(vec3(1.02, .62, .34), vec3(.38, .17, .1), sat(toSun.mul(1.15).sub(low.mul(.25)))).mul(dusk).mul(sunny).mul(1.1); c.assign(mix(c, bank, low.mul(.88))); c.assign(mix(c, vec3(1, .86, .72).mul(dusk).mul(sunny), thin));
        c.addAssign(vec3(.5, .55, 1).mul(smoothstep(.3, .5, fb(n.mul(40).add(floor(TSL.time.mul(3)).mul(7)), 2))).mul(low).mul(smoothstep(.1, -.15, ns)).mul(step(.7, hash(floor(TSL.time.mul(3))))).mul(.7)); // dry lightning on the night side
        c.assign(mix(c, mix(vec3(.95, .3, .12), vec3(.95, .6, .36), smoothstep(-.05, .35, ns)), pow(float(1).sub(max(0, nv)), 2.7).mul(smoothstep(-.22, .5, ns)).mul(.85)));
        const dome = dot(n, vec3(.0971, .2137, .9721)); c.addAssign(vec3(.1, 3.2, 1.5).mul(smoothstep(.99988, .99996, dome)).add(vec3(.01, .22, .11).mul(smoothstep(.9985, 1, dome)))); return c; })(),
      moon: sun => Fn(() => {
        const n = normalize(positionGeometry).toVar(), px = length(cameraPosition.sub(positionWorld)).div(200 * 700).toVar(), mare = smoothstep(.02, .3, fb(n.mul(1.7).add(6), 5)).toVar(), g = vec3(0).toVar(), h = float(0).toVar();
        for (const [f, k] of [[3, .55], [7, .62], [17, .6], [41, .55], [97, .5], [230, .45], [540, .4]]) { const show = smoothstep(.5, .16, px.mul(f)).mul(k).mul(f > 5 ? 1 : float(1).sub(mare.mul(.5))).toVar(), c = craters(n.mul(f).add(f * 1.7)).toVar(); g.addAssign(c.xyz.mul(show)); h.addAssign(c.w.mul(show)); }
        const e = .0009, r = p => fb(p.mul(26), 7), r0 = r(n).toVar(); g.addAssign(vec3(r(n.add(vec3(e, 0, 0))), r(n.add(vec3(0, e, 0))), r(n.add(vec3(0, 0, e)))).sub(r0).div(e).mul(.016));
        const b = normalize(n.sub(g.sub(n.mul(dot(g, n))).mul(.62))), rays = smoothstep(.15, .6, fb(n.mul(5).add(50), 6)), c = mix(mix(C('#8f8a86'), C('#4a4d55'), mare), C('#cfc9bf'), rays.mul(.5)).mul(r0.mul(.5).add(.95)).mul(sat(h.mul(.6).add(1)));
        return c.mul(lit(n, b, sun).mul(2.5).mul(vec3(1.05, .98, .9)).add(vec3(.004, .007, .012))); })(),
      mars: (sun, terra) => Fn(() => {
        const n = normalize(positionGeometry).toVar(), v = normalize(cameraPosition.sub(positionWorld)).toVar(), nv = dot(n, v).toVar(), ns = dot(n, sun).toVar(), px = length(cameraPosition.sub(positionWorld)).div(430 * 700).toVar(), warp = vec3(fb(n.mul(2).add(1), 4), fb(n.mul(2.2).add(9), 4), fb(n.mul(1.8).sub(5), 4)).toVar();
        const cut = p => smoothstep(.07, 0, abs(p.y.add(.12).add(fb(p.mul(3).add(2), 5).mul(.16)))).mul(smoothstep(.1, -.35, p.z.add(p.x.mul(.2)))), [h, b0] = slope(p => fb(p.mul(2.2).add(warp.mul(.5)), 8).sub(cut(p).mul(.3)), n, .0016, .085);
        const cr = craters(n.mul(9)).mul(.5).add(craters(n.mul(26).add(8)).mul(.45)).add(craters(n.mul(80)).mul(smoothstep(.5, .16, px.mul(80))).mul(.4)).toVar(), b = normalize(b0.sub(cr.xyz.sub(n.mul(dot(cr.xyz, n))).mul(.3).mul(float(1).sub(terra.mul(.6))))).toVar(), f = fb(n.mul(22).add(warp), 6).toVar();
        const c = mix(mix(C('#6b2114'), C('#c4552f'), sat(h.add(.45))), C('#301112'), smoothstep(.1, .45, fb(n.mul(3).add(20), 6)).mul(.75)).mul(f.mul(.55).add(1)).toVar(); c.assign(mix(c, C('#471512'), cut(n).mul(.6)));
        const lvl = terra.mul(.55).sub(.42), sea = smoothstep(.02, 0, h.sub(lvl)).mul(step(.02, terra)).toVar(), veg = smoothstep(float(.55).sub(terra.mul(.95)), float(.85).sub(terra.mul(.95)), fb(n.mul(4).add(2), 6).add(.1)).mul(float(1).sub(sea)).mul(min(1, terra.mul(2)));
        c.assign(mix(c, mix(C('#0d3d22'), C('#4c8f3c'), sat(f.add(.5))), veg)); c.assign(mix(c, mix(C('#0b6a72'), C('#04182c'), smoothstep(0, .25, lvl.sub(h))), sea)); c.assign(mix(c, C('#e9f2f4'), smoothstep(.84, .9, abs(n.y).add(f.mul(.05)))));
        const at = z => normalize(n.add(v.mul(float(z).div(max(nv, .22))))), dust = smoothstep(.12, .6, fb(at(.015).mul(vec3(2, 5, 2)).add(warp.mul(1.3)), 7)).mul(.4), cl = smoothstep(.1, .5, fb(at(.014).mul(2.6).add(warp).add(33), 7)).mul(terra.mul(.95)).toVar();
        const tint = mix(vec3(1.25, .5, .3), vec3(1.05, .98, .9), smoothstep(0, .4, ns)); c.mulAssign(tint.mul(lit(n, mix(b, n, sea), sun)).mul(2.5).add(.006)); c.addAssign(vec3(1, .85, .6).mul(pow(max(0, dot(reflect(sun.negate(), n), v)), 50)).mul(sea));
        const sunny = smoothstep(-.1, .4, ns); c.assign(mix(c, vec3(.78, .36, .22).mul(sunny).mul(tint), dust.mul(float(1).sub(terra.mul(.9))))); c.assign(mix(c, vec3(1.1).mul(sunny).mul(tint), cl));
        c.assign(mix(c, mix(vec3(.8, .3, .2), vec3(.16, .55, .85), terra), pow(float(1).sub(max(0, nv)), 3).mul(smoothstep(-.2, .5, ns)).mul(.75))); return c; })(),
    };
    const B = THREE.MeshBasicNodeMaterial, view = () => normalize(cameraPosition.sub(positionWorld));
    return {
      sky: (sun, flare) => sky(uniform(sun), flare),
      planet: (id, sun, terra) => node(B, {}, {}, planets[id](uniform(sun), uniform(terra))),
      air: (color, sun) => { const c = uniform(new THREE.Color(color)), L = uniform(sun), n = normalize(positionGeometry); return node(B, { ...add, side: THREE.BackSide, blending: THREE.AdditiveBlending }, {}, Fn(() => { const k = sat(dot(n, view()).negate().div(.36)).toVar(), s = dot(n, L); return mix(vec3(1, .35, .15), c, smoothstep(-.1, .35, s)).mul(pow(k, 2.6)).mul(smoothstep(-.3, .45, s)).mul(1.15); })()); },
      shield: color => { const u = { c: uniform(new THREE.Color(color)), k: uniform(0), t: uniform(0) }; return node(B, { ...add, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }, u, Fn(() => { const o = normalize(positionGeometry).toVar(), f = float(1).sub(abs(dot(normalWorldGeometry, view()))).toVar(), q = fract(o.mul(7).add(o.yzx.mul(3.5))).sub(.5), cell = smoothstep(.43, .5, max(abs(q.x), max(abs(q.y), abs(q.z)))), flow = fb(o.mul(3).add(vec3(0, u.t.mul(.4), 0)), 4); return u.c.mul(u.k).mul(pow(f, 2.6).mul(1.6).add(cell.mul(.16).mul(f.add(.3))).add(smoothstep(.1, .5, flow).mul(.14))); })()); },
      jet: () => { const u = { t: uniform(0), c: uniform(new THREE.Color('#58c8ff')), p: uniform(0) }; return node(B, { ...add, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }, u, Fn(() => { const y = uv().y.toVar(), n = mx_noise_float(vec3(positionGeometry.xy.mul(5), y.oneMinus().mul(4).add(u.t.mul(13)))).mul(.5).add(.5), soft = pow(abs(dot(normalWorldGeometry, view())), 1.4), ring = smoothstep(.55, 1, sin(y.mul(34)).mul(.5).add(.5)).mul(smoothstep(.5, .9, y)); return mix(u.c, vec3(1), pow(y, 5)).mul(pow(y, 1.5).mul(n.mul(.8).add(.5)).add(ring.mul(.35))).mul(soft).mul(u.p).mul(5); })()); },
      // camera-facing soft sprites fed from plain arrays
      parts: (n, pos, tint, size) => { const m = new THREE.SpriteNodeMaterial({ ...add, blending: THREE.AdditiveBlending }), at = a => TSL.instancedDynamicBufferAttribute(a); m.positionNode = at(pos); m.scaleNode = at(size); const a = float(1).sub(length(uv().sub(.5)).mul(2)).max(0), t = at(tint); m.colorNode = t.xyz.mul(t.w).mul(a.mul(a)); const o = new THREE.Sprite(m); o.count = n; o.frustumCulled = false; return o; },
      // banks of lit dust: each puff fades out as the camera enters it, so nothing pops
      dust: (pos, n, sun) => { const m = new THREE.SpriteNodeMaterial({ ...add }), L = uniform(sun), d4 = TSL.instancedBufferAttribute(pos); m.positionNode = d4.xyz; m.scaleNode = d4.w; m.rotationNode = hash(instanceIndex.add(5)).mul(6.28);
        const q = uv().sub(.5), r = length(q).mul(2), to = d4.xyz.sub(cameraPosition), puff = fb(vec3(q.mul(3.2).add(hash(instanceIndex)), float(instanceIndex).mul(.37)), 6), back = pow(max(0, dot(normalize(to), L)), 3), tone = mix(mix(vec3(.2, .085, .06), vec3(.05, .13, .17), hash(instanceIndex.add(99))), vec3(.15, .05, .16), step(.8, hash(instanceIndex.add(31))));
        m.colorNode = tone.mul(puff.mul(.8).add(.9)).add(vec3(1, .6, .3).mul(back).mul(.5)); m.opacityNode = sat(puff.mul(1.5).add(.55)).mul(smoothstep(1, .15, r)).mul(smoothstep(.25, 1.1, length(to).div(d4.w))).mul(.3); const o = new THREE.Sprite(m); o.count = n; o.frustumCulled = false; return o; },
      // rock detail is mapped in the rock's own space, so it turns with the rock
      rock: kind => { const [N1, N2] = Look.tex(), p = positionGeometry, n = normalGeometry, big = kind === 'big', a = Look.tri(N2, p, n, big ? 1.1 : .5), b = Look.tri(N1, p, n, big ? 4.3 : 1.7), c = Look.tri(N2, p, n, big ? 15 : 5), m = new THREE.MeshStandardNodeMaterial(), hollow = smoothstep(.25, .62, a.h);
        const [dark, pale] = { iron: ['#2a1a16', '#a0623c'], ice: ['#1d5f80', '#d8f4ff'], crystal: ['#171226', '#4b3a66'], big: ['#1c1a1f', '#84705f'] }[kind].map(C);
        m.colorNode = mix(dark, pale, sat(a.h.mul(.9).add(b.h.mul(.45)).sub(.2))).mul(c.h.mul(.7).add(.6)).mul(hash(instanceIndex).mul(.5).add(.75)).mul(hollow.mul(.5).add(.5)); m.normalNode = Look.bend(a.n.mul(.8).add(b.n.mul(.8)).add(c.n.mul(.6)), kind === 'ice' ? .55 : .95); m.roughnessNode = kind === 'ice' ? mix(float(.12), float(.5), b.h) : float(.96).sub(c.h.mul(.3)); m.metalnessNode = kind === 'iron' ? smoothstep(.55, .7, b.h).mul(.7) : float(0);
        const rim = pow(float(1).sub(abs(dot(normalWorld, view()))), 2.5); if (kind === 'ice') m.emissiveNode = vec3(.05, .34, .5).mul(rim.mul(1.2).add(smoothstep(.5, .2, a.h).mul(.25))); if (kind === 'crystal') m.emissiveNode = vec3(.1, 1.5, 1.3).mul(smoothstep(.05, 0, abs(a.h.sub(.47)))).mul(smoothstep(.35, .6, b.h)); return m; },
      hotRock: () => { const m = K().rock('big'), a = Look.tri(Look.tex()[1], positionGeometry, normalGeometry, .62), crack = smoothstep(.055, 0, abs(a.h.sub(.5))); m.emissiveNode = mix(vec3(1, .1, .02), vec3(4, 1.5, .4), crack).mul(crack).mul(1.6); return m; },
      gem: () => { const m = new THREE.MeshStandardNodeMaterial({ roughness: .06, metalness: .1, flatShading: true }), f = pow(float(1).sub(abs(dot(normalWorld, view()))), 1.6), h = positionGeometry.y.mul(.33).add(.5); m.colorNode = vec3(.04, .3, .32); m.emissiveNode = mix(vec3(.02, .75, .85), vec3(.75, .35, 1.3), sat(h)).mul(f.mul(1.5).add(.25)).mul(1.3); return m; },
      glass: (color = '#7fe8dc') => { const m = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: false, roughness: .04, metalness: 0, side: THREE.DoubleSide }), f = pow(float(1).sub(abs(dot(normalWorldGeometry, view()))), 2.4); m.colorNode = C(color).mul(.25); m.emissiveNode = C(color).mul(f).mul(.45); m.opacityNode = f.mul(.5).add(.07); return m; },
    };
  })();
  // soft studio light plus the colours of this sky, so white shells have something to reflect
  function roomLight(sun) {
    const w = 128, h = 64, d = new Float32Array(w * h * 4), v = V(), boxes = [[sun, 30, [26, 19, 12]], [V(.7, .5, .5).normalize(), 8, [.9, 2.2, 2.8]], [V(-.2, 1, .2).normalize(), 6, [1.5, 1.6, 1.9]], [V(.5, -.6, -.4).normalize(), 6, [1.6, .45, 1.2]]];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = (x + .5) / w * Math.PI * 2 - Math.PI, b = (y + .5) / h * Math.PI - Math.PI / 2; v.set(Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a)); const c = [.035 + .03 * (1 - Math.abs(v.y)), .06 + .05 * Math.max(0, v.x), .11 + .05 * Math.max(0, v.y)]; for (const [p, k, l] of boxes) { const q = Math.max(0, v.dot(p)) ** k; for (let i = 0; i < 3; i++) c[i] += l[i] * q; } d.set([...c, 1], (y * w + x) * 4); }
    const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.FloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
  }

  // ---- shapes ----
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, metalness: .35, roughness: .4, ...o });
  const lamp = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) });
  const put = (g, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = !m.transparent && !m.isMeshBasicMaterial; g.add(o); return o; };
  const box = (x, y, z) => new THREE.BoxGeometry(x, y, z), tube = (a, b, h, n = 24, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open);
  const coneZ = () => tube(.85, .12, 1, 20, true).rotateX(Math.PI / 2).translate(0, 0, -.5); // wide end (v=1) sits on the nozzle
  function plates(base, { w = 1024, seed: q = 5, windows = 0, grime = .25, stripe, text, accent = '#ff6a2b' } = {}) { // painted panels of mixed size, with matching relief, gloss and window light
    seed = q * 7919; const cv = () => { const c = document.createElement('canvas'); c.width = c.height = w; return c.getContext('2d'); }, A = cv(), B = cv(), R = cv(), E = cv(); A.fillStyle = base; A.fillRect(0, 0, w, w); B.fillStyle = '#808080'; B.fillRect(0, 0, w, w); R.fillStyle = '#6c6c6c'; R.fillRect(0, 0, w, w); E.fillStyle = '#000'; E.fillRect(0, 0, w, w);
    const panel = (x, y, a, b) => {
      if (a > 300 || b > 300 || (a > 90 || b > 90) && rnd() < .78) { if (a > b * (.7 + rnd() * .6)) { const k = Math.round(a * span(.3, .7) / 16) * 16; panel(x, y, k, b); panel(x + k, y, a - k, b); } else { const k = Math.round(b * span(.3, .7) / 16) * 16; panel(x, y, a, k); panel(x, y + k, a, b - k); } return; }
      const v = rnd(); A.fillStyle = v < .07 ? accent : v < .16 ? 'rgba(18,28,36,.82)' : v < .55 ? `rgba(20,35,50,${v * .14})` : `rgba(255,255,255,${(v - .5) * .3})`; A.beginPath(); A.roundRect(x + 2, y + 2, a - 4, b - 4, 7); A.fill(); A.strokeStyle = 'rgba(16,24,30,.55)'; A.lineWidth = 2; A.stroke(); B.strokeStyle = '#262626'; B.lineWidth = 4; B.beginPath(); B.roundRect(x + 2, y + 2, a - 4, b - 4, 7); B.stroke(); const g = Math.floor(70 + rnd() * 70); R.fillStyle = `rgb(${g},${g},${g})`; R.fillRect(x, y, a, b);
      if (a > 40 && b > 40) for (const [i, j] of [[10, 10], [a - 10, 10], [10, b - 10], [a - 10, b - 10]]) for (const [c, f] of [[A, 'rgba(12,18,24,.4)'], [B, '#b8b8b8']]) { c.fillStyle = f; c.beginPath(); c.arc(x + i, y + j, 2.6, 0, 7); c.fill(); }
      if (rnd() < windows && a > 50 && b > 30) { const warm = rnd() < .75 ? '#ffd7a0' : '#9ff4ee'; for (let i = 16; i < a - 22; i += 24) if (rnd() < .8) { A.fillStyle = '#0c151b'; A.beginPath(); A.roundRect(x + i, y + b / 2 - 9, 14, 18, 6); A.fill(); if (rnd() < .8) { E.fillStyle = warm; E.beginPath(); E.roundRect(x + i + 2, y + b / 2 - 7, 10, 14, 4); E.fill(); } } }
      else if (rnd() < .16 && a > 50 && b > 50) for (let j = 16; j < b - 14; j += 9) { A.fillStyle = 'rgba(8,13,17,.8)'; A.fillRect(x + 14, y + j, a - 28, 4); B.fillStyle = '#111'; B.fillRect(x + 14, y + j, a - 28, 4); }
      else if (rnd() < .1 && a > 80 && b > 34) { A.save(); A.beginPath(); A.rect(x + 8, y + b - 20, a - 16, 10); A.clip(); A.fillStyle = '#1a2228'; for (let i = -b; i < a; i += 22) { A.beginPath(); A.moveTo(x + i, y + b); A.lineTo(x + i + 11, y + b); A.lineTo(x + i + 31, y + b - 22); A.lineTo(x + i + 20, y + b - 22); A.fill(); } A.restore(); }
      else if (rnd() < .2 && a > 70) { A.fillStyle = 'rgba(24,36,44,.75)'; A.font = '600 15px "Barlow Condensed",sans-serif'; A.fillText(['SVR-119', 'NO STEP', 'O2 FILL', 'PORT 04', 'LOCK', 'H2O', 'AFT 12'][Math.floor(rnd() * 7)], x + 12, y + b - 12); } };
    panel(0, 0, w, w); if (stripe) { A.fillStyle = stripe; A.fillRect(0, w * .46, w, w * .05); A.fillStyle = '#22303a'; A.fillRect(0, w * .515, w, w * .008); } if (text) { A.fillStyle = '#1e2c36'; A.font = `700 ${w * .11}px "Barlow Condensed",sans-serif`; for (const x of [.06, .56]) A.fillText(text, w * x, w * .42); }
    for (let i = 0; i < 600 * grime; i++) { const x = rnd() * w, y = rnd() * w, h = 20 + rnd() * 120, g = A.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, `rgba(34,24,18,${grime * .5})`); g.addColorStop(1, 'rgba(34,24,18,0)'); A.fillStyle = g; A.fillRect(x, y, 1 + rnd() * 6, h); R.fillStyle = `rgba(200,200,200,${grime * .4})`; R.fillRect(x, y, 2 + rnd() * 6, h); }
    const t = (c, col) => { const q = new THREE.CanvasTexture(c.canvas); q.wrapS = q.wrapT = THREE.RepeatWrapping; q.anisotropy = 8; if (col) q.colorSpace = THREE.SRGBColorSpace; return q; };
    return std('#fff', { roughness: 1, metalness: .15, map: t(A, 1), bumpMap: t(B), bumpScale: 1.6, roughnessMap: t(R), ...(windows ? { emissiveMap: t(E, 1), emissive: '#fff', emissiveIntensity: 3 } : {}) });
  }
  // rounded block, and a scatter of small ones that reads as fittings
  const rbox = (x, y, z, r = Math.min(x, y, z) * .22) => { const a = x / 2 - r, b = y / 2 - r, q = new THREE.Shape(), P = Math.PI; q.absarc(a, b, r, 0, P / 2); q.absarc(-a, b, r, P / 2, P); q.absarc(-a, -b, r, P, P * 1.5); q.absarc(a, -b, r, P * 1.5, P * 2); const k = r * .6, g = new THREE.ExtrudeGeometry(q, { depth: z - 2 * k, bevelEnabled: true, bevelSize: k, bevelOffset: -k, bevelThickness: k, bevelSegments: 3, curveSegments: 4 }); g.translate(0, 0, k - z / 2); const u = g.attributes.uv, m = 1 / Math.max(x, y, z); for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * m + .5, u.getY(i) * m + .5); return g; };
  function fittings(g, n, where, mats) { // where(i) -> [x, y, z, outward normal, size]
    const geos = [rbox(1, .4, 1.5), rbox(.6, .9, .6), tube(.22, .22, 2.4, 10).rotateX(Math.PI / 2), tube(.5, .6, .5, 16)], sets = geos.map(() => []), o = new THREE.Object3D(), up = V(0, 1, 0); for (let i = 0; i < n; i++) { const [x, y, z, d, s] = where(i); o.position.set(x, y, z); o.quaternion.setFromUnitVectors(up, d); o.rotateY(Math.floor(rnd() * 4) * Math.PI / 2); o.scale.setScalar(s); o.updateMatrix(); sets[i % 4].push(o.matrix.clone()); }
    sets.forEach((l, i) => { const m = new THREE.InstancedMesh(geos[i], mats[i % mats.length], l.length); l.forEach((x, j) => m.setMatrixAt(j, x)); m.castShadow = m.receiveShadow = true; g.add(m); });
  }

  const tile = (m, x, y) => { const q = m.clone(); for (const k of ['map', 'bumpMap', 'roughnessMap', 'emissiveMap']) if (m[k]) { q[k] = m[k].clone(); q[k].repeat.set(x, y); } return q; };
  function fallbackShip(level) { // used until models.js provides shipModel(); nose is +z
    const g = new THREE.Group(), hull = plates('#d8d4c8', { seed: 3 + level, stripe: '#ff6a2b', grime: .3 }), dark = std('#2b3438', { roughness: .5 }), trim = std('#c4571f'), plain = std('#b9b6ac', { side: THREE.DoubleSide });
    const body = new THREE.LatheGeometry([[0, 1.15], [.1, 1.08], [.22, .8], [.34, .3], [.38, -.3], [.34, -.75], [.24, -.9], [0, -.86]].map(p => new THREE.Vector2(...p)).reverse(), 28); body.rotateX(Math.PI / 2); body.scale(1.15, .8, 1); put(g, body, hull);
    const glass = new THREE.SphereGeometry(.26, 24, 16); glass.scale(.8, .7, 1.5); put(g, glass, std('#0c2530', { roughness: .06, metalness: .9, emissive: '#0c5a58', emissiveIntensity: .5 }), 0, .2, .38);
    const wing = new THREE.Shape(); wing.moveTo(0, .4); wing.lineTo(.8, -.25); wing.lineTo(.84, -.72); wing.lineTo(0, -.6); const wg = new THREE.ExtrudeGeometry(wing, { depth: .05, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 2 });
    const jets = [];
    for (const s of [-1, 1]) { put(g, wg, plain, s * .28, -.06, 0, Math.PI / 2).scale.x = s;
      put(g, tube(.17, .2, .95, 20), dark, s * .58, -.04, -.45, Math.PI / 2); put(g, tube(.205, .205, .12, 20), trim, s * .58, -.04, -.1, Math.PI / 2); put(g, tube(.13, .19, .16, 20, true), std('#777', { side: THREE.DoubleSide }), s * .58, -.04, -.98, Math.PI / 2); put(g, new THREE.SphereGeometry(.13, 16, 10), std('#444'), s * .58, -.04, .02);
      put(g, box(.03, .34, .36), trim, s * .58, .22, -.72, -.35); put(g, new THREE.SphereGeometry(.028, 8, 6), s < 0 ? lamp(.3, 5, 1.6) : lamp(5, .5, .2), s * 1.1, -.04, -.45); jets.push({ x: s * .58, y: -.04, z: -1.05, r: .15 }); }
    if (level > 1) for (const s of [-1, 1]) put(g, tube(.14, .14, .9, 16), hull, s * .27, -.26, -.1, Math.PI / 2);
    if (level > 2) { put(g, new THREE.TorusGeometry(.78, .05, 10, 48), dark, 0, 0, -.35); jets.push({ x: 0, y: .05, z: -.95, r: .2 }); }
    put(g, tube(.03, .045, .5, 10), dark, 0, -.24, .8, Math.PI / 2); g.userData.jets = jets; return g;
  }
  // The Firsts' mark is a white ring broken at the top.
  const broken = (r, t, gap = .7) => new THREE.TorusGeometry(r, t, 10, 64, Math.PI * 2 - gap).rotateZ(Math.PI / 2 + gap / 2);
  function makeCockpit(level) { // seen from the pilot's eye at the origin, nose +z
    const g = new THREE.Group(), white = plates('#e9ebe7', { seed: 90, grime: .08 }), dark = std('#1d262b', { roughness: .7 }), orange = std('#ee6f2a'), screen = (w, h, draw) => { const c = document.createElement('canvas'); c.width = 512; c.height = 256; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(1.5, 1.5, 1.5) }); };
    const bar = (pts, r, m) => put(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), 40, r, 12), m); for (const s of [-1, 1]) { bar([[s * 1.75, -1.1, .4], [s * 1.7, .2, 1.6], [s * 1.05, 1.15, 2.6], [0, 1.45, 2.9]], .07, white); bar([[s * 1.3, -.95, 3.1], [s * .95, .3, 3.35], [s * .5, 1.05, 3.1], [s * .15, 1.45, 2.85]], .045, dark); put(g, rbox(.34, .5, 2.6, .1), white, s * 1.72, -1.15, 1.5, 0, 0, s * -.25); put(g, rbox(.1, .08, 2.5, .03), orange, s * 1.5, -.9, 1.5); }
    bar([[-1.6, -.82, 2.5], [-.8, -.68, 2.95], [0, -.64, 3.05], [.8, -.68, 2.95], [1.6, -.82, 2.5]], .12, white); put(g, rbox(3.1, .5, .8, .14), dark, 0, -1.02, 2.5, -.35);
    const grid = (x, n) => { x.fillStyle = '#04171c'; x.fillRect(0, 0, 512, 256); x.strokeStyle = '#1f5f68'; x.lineWidth = 2; for (let i = 0; i < n; i++) { x.beginPath(); x.arc(256, 140, 22 + i * 24, 0, 7); x.stroke(); } x.fillStyle = '#9ff4ee'; x.font = '600 26px "Barlow Condensed",sans-serif'; }, panes = [[-.95, 7, 'Engines'], [0, 4, ['', 'Swift', 'Heron', 'Albatross'][level]], [.95, 5, 'Scanner']]; g.userData.panes = panes.map(([x, n, t]) => put(g, new THREE.PlaneGeometry(.74, .37), screen(1, 1, c => { grid(c, n); c.fillText(t, 18, 34); c.fillStyle = '#ff9a5a'; for (let i = 0; i < 9; i++) c.fillRect(20, 60 + i * 20, 20 + Math.abs(Math.sin(i * 2.1 + x)) * 90, 9); }), x, -.86, 2.2, -.42, Math.PI));
    for (let i = 0; i < 22; i++) put(g, new THREE.SphereGeometry(.018, 8, 6), i % 5 ? lamp(.3, 2.2, 2) : lamp(4, 1.1, .3), -1.35 + i * .128, -1.12, 2.02); const lx = new THREE.PointLight('#7fe8ff', 1.6, 5); lx.position.set(0, -.5, 1.7); g.add(lx); g.traverse(o => { o.castShadow = false; }); return g;
  }
  function interceptor() {
    let g; if (typeof enemyModel === 'function') { const m = enemyModel('interceptor'), b = new THREE.Box3().setFromObject(m).getBoundingSphere(new THREE.Sphere()); m.scale.multiplyScalar(4 / (b.radius || 1)); g = new THREE.Group(); g.add(m); return g; }
    g = new THREE.Group(); const pale = std('#dfe3e6', { roughness: .25 }), black = std('#15191d'), eye = lamp(6, .5, .35), body = new THREE.OctahedronGeometry(1, 0); body.scale(.75, .5, 3.4); put(g, body, pale);
    for (const s of [-1, 1]) { const w = new THREE.OctahedronGeometry(1, 0); w.scale(1.9, .1, 1); put(g, w, black, s * 1.9, .1, -1, 0, s * .5, s * .35); put(g, box(.12, .12, 2.4), pale, s * 3.1, .8, -.6); put(g, new THREE.SphereGeometry(.2, 8, 6), lamp(5, 1, .5), s * .5, 0, -2.4); }
    put(g, new THREE.SphereGeometry(.3, 12, 8), eye, 0, .25, 2); put(g, broken(.55, .07), lamp(1.4, 1.4, 1.5), 0, .55, -.3, -Math.PI / 2); return g;
  }
  function makeStation() {
    const g = new THREE.Group(), wheel = new THREE.Group(), white = plates('#cfd3cf', { windows: .45, seed: 11, grime: .18 }), plain = plates('#aeb5b2', { seed: 12 }), dark = std('#2a3236'), red = std('#c4571f'), gold = std('#d09a45', { metalness: .9, roughness: .35 });
    put(wheel, new THREE.TorusGeometry(46, 5, 18, 96), tile(white, 14, 2)); for (const z of [-5.2, 5.2]) put(wheel, new THREE.TorusGeometry(46, .5, 6, 96), red, 0, 0, z);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; put(wheel, tube(1.7, 1.7, 34, 14), plain, Math.cos(a) * 25, Math.sin(a) * 25, 0, 0, 0, a - Math.PI / 2); put(wheel, rbox(11, 12, 14, 2), white, Math.cos(a) * 46, Math.sin(a) * 46, 0, 0, 0, a + Math.PI / 2); put(wheel, new THREE.SphereGeometry(.7, 10, 8), lamp(6, .6, .2), Math.cos(a) * 52.5, Math.sin(a) * 52.5, 0); }
    g.add(wheel); g.userData.wheel = wheel;
    put(g, tube(9, 9, 46, 36), tile(white, 2, 1.5), 0, 0, 2, Math.PI / 2); put(g, tube(9, 5, 9, 36), plain, 0, 0, -25.5, -Math.PI / 2 + Math.PI); put(g, tube(11.5, 11.5, 5, 36), dark, 0, 0, 14, Math.PI / 2); put(g, tube(5, 9, 8, 36), plain, 0, 0, 29, Math.PI / 2);
    fittings(wheel, 620, () => { const a = rnd() * 6.283, b = rnd() * 6.283, c = Math.cos(b), d = V(Math.cos(a) * c, Math.sin(a) * c, Math.sin(b)); return [Math.cos(a) * 46 + d.x * 5, Math.sin(a) * 46 + d.y * 5, d.z * 5, d, .5 + rnd() ** 3 * 1.9]; }, [plain, dark, gold, red]); fittings(g, 260, () => { const a = rnd() * 6.283, d = V(Math.cos(a), Math.sin(a), 0); return [d.x * 9, d.y * 9, span(-18, 23), d, .5 + rnd() ** 2 * 1.5]; }, [plain, dark, gold, red]);
    // docking arm: collar, ring of lights, glowing port
    put(g, tube(3.6, 3.6, 16, 24), plain, 0, 0, -36, Math.PI / 2); put(g, tube(4, 5, 3, 24, true), std('#dfe3df', { side: THREE.DoubleSide }), 0, 0, -45, Math.PI / 2); put(g, new THREE.TorusGeometry(4.4, .45, 10, 40), red, 0, 0, -46.5); put(g, new THREE.CircleGeometry(3.5, 32), lamp(.12, .55, .45), 0, 0, -44.2, 0, Math.PI); put(g, box(.35, 5, .1), lamp(2.4, 2.4, 2.2), 0, 0, -44.35); put(g, box(5, .35, .1), lamp(2.4, 2.4, 2.2), 0, 0, -44.35);
    const guide = [], gl = lamp(.4, 4, 2.8), gs = new THREE.SphereGeometry(.42, 8, 6); for (let k = 0; k < 6; k++) for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, o = put(g, gs, gl, Math.cos(a) * (6 + k * .9), Math.sin(a) * (6 + k * .9), -50 - k * 13); o.userData.k = k; guide.push(o); } g.userData.guide = guide;
    // solar wings on a back truss
    for (const z of [38, 72]) for (const s of [-1, 1]) { put(g, box(74, .8, .8), dark, s * 40, 0, z); for (let i = 0; i < 4; i++) { const p = put(g, box(15, .25, 26), std('#123a63', { metalness: .8, roughness: .22, emissive: '#06182c' }), s * (17 + i * 17), 0, z, .5); for (let q = -2; q < 3; q++) put(p, box(15.1, .3, .18), gold, 0, 0, q * 5); } }
    put(g, tube(1.8, 1.8, 50, 12), dark, 0, 0, 55, Math.PI / 2); put(g, new THREE.SphereGeometry(8, 28, 12, 0, 7, 0, .9), std('#e8e8e2', { side: THREE.DoubleSide }), 0, 24, 20, Math.PI); put(g, tube(.3, .3, 16), dark, 0, 13, 20);
    for (const [x, y, c] of [[-12, 5, gold], [12, 5, gold], [-12, -5, plain], [12, -5, plain]]) put(g, new THREE.CapsuleGeometry(3.2, 10, 6, 16).rotateX(Math.PI / 2), c, x, y, 6);
    return g;
  }
  function makeDome() {
    const g = new THREE.Group(), rock = Look.warp(new THREE.SphereGeometry(40, 90, 40, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 7, .09, 4), p = rock.attributes.position, hull = plates('#e4e7e3', { windows: .6, seed: 21, grime: .12 }), orange = std('#e8702e'), q6 = Math.PI * 2; for (let i = 0; i < p.count; i++) p.setY(i, Math.min(0, p.getY(i)) * .85);
    rock.computeVertexNormals(); put(g, rock, Look.groundMaterial({ rock: true })); put(g, tube(41.5, 40.5, 3.4, 96, true), tile(hull, 9, .32), 0, 1, 0); for (const [y, r, m] of [[2.8, 41.6, orange], [-.8, 40.8, std('#39444a')]]) put(g, new THREE.TorusGeometry(r, .55, 10, 120), m, 0, y, 0, Math.PI / 2);
    put(g, new THREE.CircleGeometry(40, 64), Look.groundMaterial(), 0, 2.3, 0, -Math.PI / 2); const pod = rbox(3, 4.4, 2.2), bulb = new THREE.SphereGeometry(.35, 8, 6), cyan = lamp(.5, 4, 3.4); for (let i = 0; i < 24; i++) { const a = i / 24 * q6; put(g, pod, i % 3 ? hull : orange, Math.cos(a) * 41.4, 0, Math.sin(a) * 41.4, 0, Math.PI / 2 - a); put(g, bulb, cyan, Math.cos(a) * 42.6, 1.6, Math.sin(a) * 42.6); }
    const many = (n, r, lo, hi) => Array.from({ length: n }, () => { const a = rnd() * q6, q = Math.sqrt(rnd()) * r; return { x: Math.cos(a) * q, y: 2.2, z: Math.sin(a) * q, r: rnd() * 6, s: span(lo, hi) }; }), life = Look.lifeMaterial({ wave: .6 }), firm = Look.lifeMaterial({ thin: .25, rough: .7, wave: 0 });
    g.add(Look.place(Look.fern(2), life, many(190, 36, 1.2, 3)), Look.place(Look.bulbReed(4), life, many(90, 35, 1, 2.4)), Look.place(Look.bulbReed(9, '#4fe0ff', '#2a4f7a'), life, many(70, 35, 1, 2.6)), Look.place(Look.grassTuft(1), life, many(2600, 38, 1.5, 3.4), { cast: false }), Look.place(Look.bigCap(1, '#8a2f6a', '#2ff0d8'), firm, many(5, 24, .9, 1.7)), Look.place(Look.bigCap(2, '#b5542c', '#ffc25a'), firm, many(4, 26, .7, 1.4)));
    for (let i = 0; i < 9; i++) { const a = i / 9 * q6 + .3, r = i % 2 ? 15 : 24; put(g, new THREE.SphereGeometry(3.1, 28, 12, 0, q6, 0, Math.PI / 2), hull, Math.cos(a) * r, 2.3, Math.sin(a) * r); put(g, new THREE.TorusGeometry(3.15, .22, 8, 40), lamp(3, 1.7, .7), Math.cos(a) * r, 2.7, Math.sin(a) * r, Math.PI / 2); }
    const warm = new THREE.PointLight('#ffc890', 900, 70); warm.position.y = 20; g.add(warm); put(g, new THREE.SphereGeometry(40, 64, 32, 0, q6, 0, Math.PI / 2), K().glass(), 0, 2, 0);
    const q = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(40, 3), .1).attributes.position, list = [], o = new THREE.Object3D(), a = V(), b = V(), up = V(0, 1, 0); for (let i = 0; i < q.count; i += 2) { a.fromBufferAttribute(q, i); b.fromBufferAttribute(q, i + 1); if (a.y < -1 || b.y < -1) continue; o.position.copy(a).add(b).multiplyScalar(.5); o.scale.set(1, a.distanceTo(b), 1); o.quaternion.setFromUnitVectors(up, b.sub(a).normalize()); o.updateMatrix(); list.push(o.matrix.clone()); }
    const ribs = new THREE.InstancedMesh(tube(.2, .2, 1, 8), std('#eef1ee', { roughness: .35 }), list.length); list.forEach((m, i) => ribs.setMatrixAt(i, m)); ribs.position.y = 2; g.add(ribs); return g;
  }
  function makeWreck(k) {
    const g = new THREE.Group(), m = plates(['#9c6a4c', '#77807f', '#a79a7c'][k % 3], { seed: 40 + k, grime: .7 }), d = std('#1d2224', { side: THREE.DoubleSide }), burnt = m.clone(); burnt.side = THREE.DoubleSide;
    put(g, tube(5, 5, 20, 20, true), burnt, -3, 0, 0, 0, 0, 1.45); put(g, tube(4.7, 4.7, 19, 14, true), d, -3, 0, 0, 0, 0, 1.45); put(g, tube(1.5, 5, 9, 20), m, -17, 1.6, 0, 0, 0, 1.45); put(g, tube(5, 5, 11, 20, true), burnt, 17, 6, 5, .5, .3, 1.1); put(g, tube(2.4, 4, 5, 18, true), d, 25, 11, 7, .5, .3, 1.1);
    for (let i = 0; i < 9; i++) put(g, tube(.16, .16, span(4, 9), 6), d, 7 + rnd() * 5, span(-4, 5), span(-4, 4), rnd() * 3, 0, rnd() * 3); for (let i = 0; i < 16; i++) put(g, box(span(.8, 3.5), .15, span(.8, 3)), m, span(-6, 28), span(-13, 15), span(-14, 14), rnd() * 6, rnd() * 6);
    put(g, box(16, .25, 7), std('#16385a', { metalness: .8, roughness: .3 }), -6, 1, 10, .2, .1, 1.4); g.userData.spark = put(g, new THREE.SphereGeometry(.4, 8, 6), lamp(6, 3, 1), 8, 1, 1); return g;
  }
  function makeCrate(pod) { const g = new THREE.Group(); if (pod) { put(g, new THREE.CapsuleGeometry(1.2, 2, 6, 16), std('#f1efe8')); put(g, tube(1.25, 1.25, .5, 20), std('#ff6a2b')); put(g, new THREE.SphereGeometry(.6, 14, 10), std('#0b2a33', { roughness: .05 }), 0, .9, .8); } else { put(g, box(2.2, 2.2, 2.2), plates('#d08b33', { w: 128, seed: 60 })); for (const y of [-.8, .8]) put(g, box(2.35, .25, 2.35), std('#333b3d'), 0, y, 0); }
    g.userData.blink = put(g, new THREE.SphereGeometry(.28, 8, 6), pod ? lamp(6, .5, .3) : lamp(.6, 5, 3.6), 0, pod ? 2.4 : 1.4, 0); return g; }
  function rockGeo(q, d) { const g = THREE.mergeVertices(new THREE.IcosahedronGeometry(1, d).deleteAttribute('uv').deleteAttribute('normal')); g.computeVertexNormals(); Look.warp(g, .7, .95, q * 13); Look.warp(g, .22, 2.9, q * 7); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; }
  // The Firsts' flagship. Long axis z, prow towards -z. Weak points are returned with their local positions.
  function makeWarden() {
    const g = new THREE.Group(), pale = plates('#dfe3e4', { seed: 71, grime: .04, windows: .12, accent: '#39424a' }), black = plates('#1c2126', { seed: 72, grime: .04, accent: '#4a1712' }), edge = lamp(1.5, 1.55, 1.7), parts = [];
    const hull = new THREE.Shape(); [[-17, 0], [-9, 15], [9, 15], [17, 0], [8, -13], [-8, -13]].forEach(([x, y], i) => hull[i ? 'lineTo' : 'moveTo'](x, y));
    const ex = d => new THREE.ExtrudeGeometry(hull, { depth: d, bevelEnabled: true, bevelSize: 1, bevelThickness: 2, bevelSegments: 2 }), big = pale.clone(); for (const k of ['map', 'bumpMap', 'roughnessMap', 'emissiveMap']) { big[k] = pale[k].clone(); big[k].repeat.set(.025, .025); } const bigB = black.clone(); for (const k of ['map', 'bumpMap', 'roughnessMap']) { bigB[k] = black[k].clone(); bigB[k].repeat.set(.03, .03); }
    put(g, ex(70), big, 0, 0, -30); put(g, ex(40), bigB, 0, 0, 44).scale.set(.75, .75, 1); const prow = new THREE.ConeGeometry(17, 62, 6).rotateX(-Math.PI / 2); put(g, prow, big, 0, 0, -62).scale.set(1, .85, 1); put(g, tube(3, 9, 40, 6), bigB, 0, 17, 52, Math.PI / 2);
    for (const s of [-1, 1]) { put(g, box(5, 7, 86), bigB, s * 18, 0, 10); put(g, box(.5, .5, 84), edge, s * 20.7, 0, 10); put(g, box(6, 30, 24), big, s * 9, -22, 50, 0, 0, s * .4); }
    put(g, broken(72, 4, .8), big, 0, 0, 10).scale.z = 2.2; put(g, broken(67.6, .5, .8), edge, 0, 0, 10); put(g, broken(76.4, .5, .8), edge, 0, 0, 10); put(g, broken(8, .8, .9), edge, 0, 3.5, -47).rotation.x = -.45;
    for (let i = 0; i < 4; i++) { const a = [-.35, Math.PI + .35, -1.1, Math.PI + 1.1][i], x = Math.cos(a), y = Math.sin(a); put(g, box(54, 2.4, 5), bigB, x * 45, y * 45, 10, 0, 0, a); parts.push({ type: 'node', name: 'Shield node', at: V(x * 72, y * 72, -3), r: 8, hp: 150 }); }
    for (const [x, y, z] of [[-10, 17, -20], [10, 17, -20], [-10, 17, 25], [10, 17, 25], [0, -16, -18], [0, -16, 24]]) parts.push({ type: 'turret', name: 'Turret', at: V(x, y, z), r: 5, hp: 60 });
    for (const [x, y] of [[-20, 0], [20, 0], [0, -14]]) parts.push({ type: 'gun', name: 'Siege gun', at: V(x, y, -42), r: 8, hp: 150 });
    parts.push({ type: 'core', name: 'Reactor core', at: V(0, 20, 4), r: 11, hp: 700 });
    fittings(g, 420, i => { const s = i % 2 ? 1 : -1; return i % 3 ? [s * span(1, 8), 16, span(-28, 38), V(0, 1, 0), .6 + rnd() ** 2 * 2] : [s * span(2, 7), -14, span(-28, 38), V(0, -1, 0), .6 + rnd() ** 2 * 2]; }, [big, black, black]);
    for (const p of parts) { const q = new THREE.Group(); q.position.copy(p.at); g.add(q); p.g = q;
      if (p.type === 'node') { p.lit = put(q, new THREE.IcosahedronGeometry(4.5, 1), lamp(1.2, 3.2, 5)); put(q, new THREE.TorusGeometry(7, .8, 8, 32), black); }
      if (p.type === 'turret') { put(q, tube(3.5, 4.5, 3, 12), black, 0, p.at.y > 0 ? 0 : 1); p.aim = new THREE.Group(); q.add(p.aim); put(p.aim, new THREE.SphereGeometry(3, 14, 10), pale); for (const s of [-1, 1]) put(p.aim, tube(.5, .6, 8, 8), black, s * 1.1, .5, 4.5, Math.PI / 2); put(p.aim, new THREE.SphereGeometry(.6, 8, 6), lamp(6, .6, .3), 0, 1.6, 2.5); }
      if (p.type === 'gun') { put(q, tube(4, 5, 34, 10), black, 0, 0, 4, Math.PI / 2); put(q, tube(5, 4.4, 3, 10, true), pale, 0, 0, -12, Math.PI / 2); p.lit = put(q, new THREE.SphereGeometry(3.2, 14, 10), lamp(5, 1, .4), 0, 0, -13); }
      if (p.type === 'core') { p.lit = put(q, new THREE.IcosahedronGeometry(8, 2), lamp(4, 1.1, .3)); p.doors = [-1, 1].map(s => put(q, box(11, 3, 24), pale, s * 5.5, 6, 0)); for (let i = 0; i < 3; i++) put(q, new THREE.TorusGeometry(9.5, .5, 8, 40), black, 0, 0, (i - 1) * 6); } }
    g.userData.bubble = put(g, new THREE.SphereGeometry(1, 48, 32), K().shield('#9fc8ff'), 0, 0, 8); g.userData.bubble.scale.set(58, 50, 104); g.userData.parts = parts;
    const jets = []; for (const [x, y] of [[-9, 4], [9, 4], [0, -6]]) { const j = put(g, coneZ().rotateY(Math.PI).scale(6, 6, 40), K().jet(), x, y, 86); j.material.uniforms.c.value.set('#a9c9ff'); j.material.uniforms.p.value = 1; jets.push(j); } g.userData.jets = jets; return g;
  }

  // ---- HUD ----
  const CSS = `#sp-root{position:fixed;inset:0;color:#dff8fb;font:16px/1.3 Barlow,system-ui,sans-serif;z-index:5;user-select:none;-webkit-user-select:none;touch-action:none;overflow:hidden}
#sp-root *{box-sizing:border-box}#sp-root [hidden]{display:none!important}#sp-root b,#sp-msg,#sp-speed{font-family:"Barlow Condensed",Barlow,sans-serif;font-weight:700}
#sp-view{position:absolute;inset:0;cursor:crosshair}
#sp-bars{position:absolute;left:16px;top:16px;width:190px;text-shadow:0 1px 4px #001018,0 0 12px #001018;padding:0;font-size:14px;pointer-events:none}
#sp-bars div{display:flex;justify-content:space-between;margin-top:4px}#sp-bars div:first-child{margin:0}#sp-bars i,#sp-foe i{display:block;height:6px;border-radius:4px;background:#ffffff22;overflow:hidden;margin-top:2px}#sp-bars u,#sp-foe u{display:block;height:100%;background:#9fe9f2}
#sp-info{position:absolute;right:16px;top:16px;max-width:210px;text-align:right;text-shadow:0 1px 4px #001018,0 0 12px #001018;padding:0;font-size:14px;pointer-events:none}#sp-info b{font-size:22px;display:block;line-height:1.05}
#sp-foe{position:absolute;left:50%;top:16px;transform:translateX(-50%);width:min(380px,calc(100vw - 460px));text-align:center;pointer-events:none;text-shadow:0 1px 4px #000}#sp-foe b{font-size:22px;line-height:1.1}#sp-foe i{height:9px;margin-top:5px}#sp-foe u{background:#ff6a2b}#sp-foe span{font-size:14px;display:block}
#sp-aim,#sp-lead{position:absolute;left:0;top:0;width:54px;height:54px;margin:-27px;pointer-events:none}#sp-root svg{fill:none;stroke:#e9f2ea;stroke-width:2}#sp-aim svg,#sp-lead svg{width:100%;height:100%}#sp-aim.hot svg,#sp-lead svg{stroke:#ff8a50}#sp-aim span{position:absolute;left:58px;top:17px;white-space:nowrap;font-size:14px;text-shadow:0 1px 3px #000}
#sp-speed{position:absolute;left:50%;bottom:16px;transform:translateX(-50%);font-size:34px;line-height:1;text-align:center;text-shadow:0 2px 6px #000;pointer-events:none}#sp-speed small{display:block;font:14px Barlow,sans-serif}
.sp-mark{position:absolute;left:0;top:0;pointer-events:none;font-size:13px;white-space:nowrap;text-shadow:0 1px 3px #000,0 0 6px #000;opacity:.8}.sp-mark::before{content:"";position:absolute;width:10px;height:10px;margin:-5px;border:2px solid #7fd6c2;transform:rotate(45deg)}.sp-mark span{position:absolute;left:13px;top:-9px}.sp-mark.left span{left:auto;right:13px}.sp-mark.foe::before{border-color:#ff5a4a}.sp-mark.on{opacity:1;font-size:16px;font-weight:600}.sp-mark.on::before{width:16px;height:16px;margin:-8px;border-color:#ff6a2b}.sp-mark:not(.on):not(.foe).edge,.sp-mark.foe:not(.on) span{display:none}
#sp-msg{position:absolute;left:16px;right:16px;top:20%;text-align:center;font-size:clamp(22px,3.4vw,32px);line-height:1.1;text-shadow:0 2px 8px #000;pointer-events:none}#sp-msg.bad{color:#ffb08a}
#sp-dock{position:absolute;right:16px;top:50%;transform:translateY(-50%);width:170px;background:#13211ee6;border-radius:12px;padding:12px;text-align:center;font-size:14px;pointer-events:none}#sp-dock svg{width:110px;height:110px;display:block;margin:0 auto 6px;stroke:#7fd6c2;stroke-width:1.5}
#sp-root button{min-height:48px;min-width:48px;border:1px solid #bfeff555;border-radius:12px;padding:0 14px;background:#06202899;color:#e9f2ea;font:600 16px Barlow,sans-serif;cursor:pointer;touch-action:none}#sp-root button:focus-visible{outline:3px solid #7fd6c2;outline-offset:2px}#sp-root button.main{background:#ff6a2b;color:#1a0d05}#sp-root button.on{background:#7fd6c2;color:#0b1a17}
#sp-offer{position:absolute;left:50%;bottom:92px;transform:translateX(-50%);font-size:19px!important;white-space:nowrap}
#sp-btns{position:absolute;right:16px;bottom:16px;display:grid;grid-template-columns:repeat(4,auto);gap:8px}#sp-opts{position:absolute;left:16px;bottom:16px;display:flex;gap:8px}
#sp-stick{position:absolute;width:120px;height:120px;margin:-60px;border-radius:50%;border:2px solid #e9f2ea66;background:#13211e55;pointer-events:none;left:84px;bottom:76px}#sp-stick i{position:absolute;left:50%;top:50%;width:48px;height:48px;margin:-24px;border-radius:50%;background:#e9f2eaaa}
#sp-port{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(420px,calc(100vw - 32px));background:#13211e;border-radius:14px;padding:20px;display:grid;gap:12px}#sp-port b{font-size:30px;line-height:1.05}#sp-port p{margin:0}
#sp-fade{position:absolute;inset:0;background:#05090c;opacity:0;pointer-events:none}#sp-hurt{position:absolute;inset:0;box-shadow:inset 0 0 120px 30px #ff3a10;opacity:0;pointer-events:none}
#sp-keys{display:none}
@media(pointer:fine) and (min-width:701px){#sp-stick:not(.live),#sp-btns,#sp-opts{display:none!important}#sp-keys{display:block;position:absolute;left:16px;bottom:16px;font-size:14px;line-height:1.55;opacity:.8;pointer-events:none;text-shadow:0 1px 4px #001018}#sp-offer{bottom:110px}}
@media(max-width:900px){#sp-foe{top:196px;width:min(300px,calc(100vw - 150px))}#sp-msg{top:262px!important}}
@media(max-width:700px){#sp-bars{left:10px;top:10px;width:150px;padding:8px 10px}#sp-info{right:10px;top:10px;max-width:180px;padding:8px 10px}#sp-info b{font-size:19px}#sp-btns{right:10px;bottom:12px;grid-template-columns:repeat(2,80px);gap:6px}#sp-btns button{padding:0;font-size:15px}#sp-opts{left:10px;bottom:172px;flex-direction:column}#sp-opts button{font-size:14px;padding:0 10px}#sp-speed{bottom:226px;left:auto;right:12px;transform:none;font-size:26px}#sp-offer{bottom:290px}#sp-dock{top:330px;right:10px;transform:none;width:126px;padding:8px;font-size:13px}#sp-dock svg{width:80px;height:80px}}`;
  const HTML = `<div id="sp-view"></div><div id="sp-hurt"></div><div id="sp-marks"></div><div id="sp-lead" hidden><svg viewBox="0 0 54 54"><circle cx="27" cy="27" r="9"/><path d="M27 13v6M27 35v6M13 27h6M35 27h6"/></svg></div><div id="sp-aim"><svg viewBox="0 0 54 54"><circle cx="27" cy="27" r="16"/><path d="M27 3v10M27 41v10M3 27h10M41 27h10"/><circle cx="27" cy="27" r="1"/></svg><span></span></div>
<div id="sp-bars">${['Shield', 'Hull', 'Fuel', 'Hold'].map(n => `<div><span>${n}</span><span></span></div><i><u></u></i>`).join('')}</div>
<div id="sp-info"><b></b><span></span></div><div id="sp-foe" hidden><b></b><i><u></u></i><span></span></div><div id="sp-msg" role="status"></div><div id="sp-speed"><span></span><small></small></div>
<div id="sp-dock" hidden><svg viewBox="-50 -50 100 100"><circle r="46"/><circle r="12"/><path d="M-46 0H-14M14 0H46M0-46V-14M0 14V46"/><circle id="sp-dot" r="6" fill="#ff6a2b" stroke="none"/><path id="sp-nose" d="M-7 0H7M0-7V7" stroke="#e9f2ea" stroke-width="3"/></svg><span id="sp-tip"></span></div>
<button id="sp-offer" class="main" hidden></button><div id="sp-stick"><i></i></div>
<div id="sp-keys">W S thrust, A D roll, arrows or drag steer<br>Shift boost, Space brake, C brake assist<br>E guns, R missile, F laser, Tab target, V view</div><div id="sp-opts"><button id="sp-cam">View</button><button id="sp-next">Next target</button><button id="sp-assist" class="on" aria-pressed="true">Brake assist</button></div>
<div id="sp-btns">${[['rollL', 'Roll left'], ['rollR', 'Roll right'], ['fire', 'Laser'], ['missile', 'Missile'], ['brake', 'Brake'], ['boost', 'Boost'], ['fwd', 'Thrust'], ['guns', 'Guns', 'main']].map(([k, t, c]) => `<button data-k="${k}" class="${c || ''}">${t}</button>`).join('')}</div>
<div id="sp-port" role="dialog" aria-label="Station" hidden><b>Docked at the station</b><p id="sp-news"></p><button id="sp-undock" class="main">Fill up and undock</button><button id="sp-stay">End the trip here</button></div><div id="sp-fade"></div>`;
  let wasInside = false; // the view you last chose
  const flip = () => { S.inside = wasInside = !S.inside; say('click'); };
  let root; const $ = id => document.getElementById('sp-' + id);
  function ui() {
    if (root) return; const st = document.createElement('style'); st.textContent = CSS; document.head.append(st); root = document.createElement('div'); root.id = 'sp-root'; root.innerHTML = HTML; root.hidden = true; document.body.append(root);
    const v = $('view'), stick = $('stick'); let id = null, ox, oy;
    v.onpointerdown = e => { if (e.button === 2) { if (S) S.keys.guns = true; return; } if (id !== null) return; id = e.pointerId; v.setPointerCapture(id); ox = e.clientX; oy = e.clientY; stick.classList.add('live'); stick.style.cssText = `left:${ox}px;top:${oy}px;bottom:auto`; };
    v.onpointermove = e => { if (e.pointerId !== id || !S) return; let x = e.clientX - ox, y = e.clientY - oy; const l = Math.hypot(x, y), k = l > 60 ? 60 / l : 1; x *= k; y *= k; S.stick = { x: x / 60, y: y / 60 }; stick.firstChild.style.transform = `translate(${x}px,${y}px)`; };
    v.onpointerup = v.onpointercancel = e => { if (e.button === 2 && S) S.keys.guns = false; else if (e.pointerId === id) { id = null; if (S) S.stick = { x: 0, y: 0 }; stick.classList.remove('live'); stick.style.cssText = ''; stick.firstChild.style.transform = ''; } };
    v.oncontextmenu = e => e.preventDefault();
    for (const b of root.querySelectorAll('[data-k]')) { const k = b.dataset.k; b.onpointerdown = e => { b.setPointerCapture(e.pointerId); if (S) k === 'missile' ? launch() : S.keys[k] = true; b.classList.add('on'); }; b.onpointerup = b.onpointercancel = () => { if (S) S.keys[k] = false; b.classList.remove('on'); }; b.oncontextmenu = e => e.preventDefault(); }
    $('next').onclick = () => cycle(1); $('cam').onclick = flip; $('assist').onclick = assist; $('offer').onclick = accept; $('undock').onclick = undock; $('stay').onclick = () => { S.dest = 'station'; finish(); };
    addEventListener('blur', () => { if (S) S.keys = {}; });
  }
  const assist = () => { S.assist = !S.assist; $('assist').classList.toggle('on', S.assist); $('assist').setAttribute('aria-pressed', S.assist); tell(S.assist ? 'Brake assist on' : 'Brake assist off, you will drift'); say('click'); };
  const tell = (text, time = 3, bad = false) => { S.msg = time; $('msg').textContent = text; $('msg').classList.toggle('bad', bad); };
  const cash = n => '$' + Math.round(n).toLocaleString('en-US');
  const cycle = d => { S.target = S.marks[(S.marks.indexOf(S.target) + d + S.marks.length) % S.marks.length]; say('click'); };
  const mark = m => { m.el = document.createElement('div'); m.el.className = 'sp-mark'; m.el.append(document.createElement('span')); $('marks').append(m.el); S.marks.push(m); return m; };
  const nearestFoe = () => S.foes.filter(f => !f.dead && f.open !== false).sort((a, b) => a.p.distanceTo(S.pos) - b.p.distanceTo(S.pos))[0];
  const unmark = m => { m.el.remove(); S.marks = S.marks.filter(o => o !== m); if (S.target === m) S.target = nearestFoe()?.mark || S.marks[0]; };

  // ---- one trip ----
  function start(opts, done) {
    ui(); seed = 4242; const lv = clamp(opts.level | 0, 1, 3), L = LEVELS[lv], scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, .3, 30000), sun = V(-.62, .34, -.7).normalize(), warden = opts.mission === 'warden', domeAt = V(-330, 190, 1350);
    S = { opts, done, lv, L, scene, cam, sun, keys: {}, stick: { x: 0, y: 0 }, pos: V(0, 70, 900), vel: V(0, 0, 14), q: new THREE.Quaternion(), w: V(), hull: L.hull, shield: L.shield, calm: 9, ammo: L.missiles, fuel: 100, hold: { carried: { ...(opts.hold?.mats || opts.hold || {}) }, mined: {} }, cash: 0, pod: 0, docked: false, dest: null, assist: true, t: 0, msg: 0, hurt: 0, shake: 0, flare: { at: opts.mission ? Infinity : span(50, 70), on: 0 }, phase: 'fly', trail: 0, marks: [], balls: [], rocks: [], loot: [], parts: [], foes: [], bolts: [], booms: [], next: 0, gunAt: 0, side: 1, kills: 0, broke: 0, boss: false, domeHp: 100, spawnAt: opts.mission ? 6 : 22, toSpawn: (opts.hostiles || 0) + (warden ? 2 : opts.mission === 'swarm' ? 2 : 0) };
    $('marks').innerHTML = ''; S.q.setFromUnitVectors(V(0, 0, 1), (warden ? V(-200, 215, 1700) : V(260, 60, 1900)).sub(S.pos).normalize());
    Look.prepare(); S.wasSun = Look.U.sun.value.clone(); Look.U.sun.value.copy(sun); S.flareU = TSL.uniform(0); scene.backgroundNode = K().sky(sun, S.flareU); scene.environment = roomLight(sun); scene.environmentIntensity = .8;
    const key = S.key = new THREE.DirectionalLight('#ffe2bd', 4.6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 10, far: 700 }); key.shadow.bias = -.0006; key.shadow.normalBias = .12; scene.add(key, key.target, new THREE.HemisphereLight('#4f9cb8', '#3a1c3a', .5)); scene.userData = { sun: key };
    // station, and its docking axis (approach from -z)
    S.station = makeStation(); S.station.position.set(260, 60, 1950); scene.add(S.station); S.port = V(0, 0, -47 - SIZE).add(S.station.position); mark({ name: 'Station', p: S.port });
    const terra = clamp((opts.terra || 0) / 100, 0, 1);
    S.worlds = [['home', 'Earth', 0, V(0, 0, 0), 520, V(-.62, .16, .76), '#e8a060'], ['moon', 'Moon', 1, V(-1500, 180, 2250), 200, V(.72, -.05, -.69), null], ['mars', 'Mars', 2, V(1250, -160, 8500), 430, V(-.25, .12, -.96), terra > .5 ? '#6fb0e0' : '#d0693a']].map(([id, name, , c, r, d, air]) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 160, 100), K().planet(id, sun, terra)); m.position.copy(c); scene.add(m); if (air) { const a = new THREE.Mesh(new THREE.SphereGeometry(r * 1.07, 96, 60), K().air(air, sun)); a.position.copy(c); scene.add(a); }
      const ring = new THREE.Group(); ring.position.copy(c).addScaledVector(d.normalize(), r + 130); ring.quaternion.setFromUnitVectors(V(0, 0, 1), d); for (let i = 0; i < 3; i++) put(ring, new THREE.TorusGeometry(40 - i * 7, i ? .35 : .8, 8, 72), lamp(.35, 2.6 - i * .5, 2 - i * .4), 0, 0, -i * 16); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; put(ring, box(1, 5, 1.6), lamp(3, 1, .3), Math.cos(a) * 43.5, Math.sin(a) * 43.5, 0, 0, 0, a + Math.PI / 2); } scene.add(ring);
      S.balls.push({ p: c, r, far: 1e9, name }); mark({ name, p: ring.position }); return { id, name, c, r, ring, mesh: m }; });
    if (opts.domeInSpace || warden) { S.dome = makeDome(); S.dome.position.copy(domeAt); S.dome.rotation.z = .12; scene.add(S.dome); S.balls.push({ p: S.dome.position, r: 42 }); mark({ name: 'The biodome', p: S.dome.position }); }
    makeBelt(scene);
    [[620, 120, 2500], [-900, 260, 3300], [300, -60, 5000], [-900, 90, 5600]].forEach((p, k) => { const w = makeWreck(k); w.position.set(...p); w.rotation.set(rnd(), rnd() * 6, rnd()); scene.add(w); S.parts.push(w); S.balls.push({ p: w.position, r: 9 }); for (let i = 0; i < 2; i++) addLoot(w.position.clone().add(V(span(-45, 45), span(20, 40) * (i ? 1 : -1), span(-45, 45))), i === 1 && k % 2 === 0); });
    // ship
    S.ship = new THREE.Group(); S.body = typeof shipModel === 'function' ? shipModel(lv) : fallbackShip(lv); S.body.scale.setScalar(SIZE); S.ship.add(S.body); scene.add(S.ship);
    const nozzles = S.body.userData.jets?.length ? S.body.userData.jets : [{ x: 0, y: 0, z: -1, r: .2 }], cone = coneZ();
    S.jets = nozzles.map(j => { const p = j.position || j, m = new THREE.Mesh(cone, K().jet()); m.position.set(p.x, p.y, p.z); m.userData.r = j.r || j.userData?.r || .16; S.body.add(m); return m; });
    S.glow = new THREE.PointLight('#58c8ff', 0, 30); S.glow.position.set(0, 0, -SIZE * 1.4); S.ship.add(S.glow); S.bubble = put(S.ship, new THREE.SphereGeometry(SIZE * 1.3, 32, 20), K().shield('#5fe0d0'));
    S.cockpit = makeCockpit(lv); S.cockpit.visible = false; S.ship.add(S.cockpit); S.inside = wasInside;
    // laser, bolts, sparks, dust
    S.beam = new THREE.Mesh(tube(.12, .12, 1, 8, true).rotateX(Math.PI / 2).translate(0, 0, .5), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 2, .7), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); S.beam.visible = false; S.beam.frustumCulled = false; scene.add(S.beam); S.hitLight = new THREE.PointLight('#ff8040', 0, 90); scene.add(S.hitLight);
    S.boltMesh = new THREE.InstancedMesh(new THREE.CapsuleGeometry(.22, 5, 3, 6).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff' }), 200); S.boltMesh.frustumCulled = false; S.boltMesh.count = 0; S.boltMesh.setColorAt(0, new THREE.Color()); scene.add(S.boltMesh);
    const N = 900, buf = k => new THREE.InstancedBufferAttribute(new Float32Array(N * k), k); S.pool = Array.from({ length: N }, () => ({ life: 0, p: V(), v: V(), c: [1, 1, 1], s: 1 })); S.fx = { pos: buf(3), tint: buf(4), size: buf(1) }; scene.add(K().parts(N, S.fx.pos, S.fx.tint, S.fx.size));
    S.dust = Array.from({ length: 340 }, () => V(span(-110, 110), span(-110, 110), span(-110, 110))); S.streak = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(340 * 6), 3)), new THREE.LineBasicMaterial({ color: '#b9cbd6', transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false })); S.streak.frustumCulled = false; scene.add(S.streak);
    S.target = S.marks[0]; if (opts.mission === 'swarm') swarm(); if (warden) wardenIn();
    S.camQ = S.q.clone(); S.camBack = 1; S.tint = new THREE.Color();
    root.hidden = false; $('port').hidden = true; $('fade').style.opacity = 0; $('assist').classList.add('on'); $('assist').setAttribute('aria-pressed', 'true'); Ship.active = true; say('music', opts.mission ? 'battle' : 'space'); if (opts.mission) say('siren');
    S.tips = opts.mission === 'swarm' ? ['Three asteroids, all aimed at Earth', 'Hold E for guns, R for a homing missile', 'Break each rock, then shoot the pieces'] : warden ? ['The Warden has come for the dome', 'Break the four shield nodes on its ring', 'Hold E for guns, R for a homing missile'] : opts.intro ? ['W thrusts, drag or use the arrows to steer', 'Hold Shift to boost, Space to brake', 'Fly to the orange marker. Tab picks another', 'Hold F to cut rocks for iron, ice and crystal', 'E fires the guns, R a homing missile'] : []; if (!S.tips.length) tell('Engines lit. Fly safe');
  }
  function addLoot(p, pod) { const g = makeCrate(pod); g.position.copy(p); S.scene.add(g); const l = { g, p: g.position, pod, v: pod ? 9e4 : Math.round(span(15, 50)) * 1e3 }; S.loot.push(l); l.mark = mark({ name: pod ? 'Life pod' : 'Cash crate', p: l.p, far: 900 }); }
  function makeBelt(scene) {
    const count = { iron: 330, ice: 190, crystal: 110, big: 46 }, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
    const hubs = [[560, 40, 2450, 170], [300, -60, 5000, 320], [-900, 90, 5600, 340], [1100, 60, 5500, 340], [-250, 140, 4300, 300]];
    const geo = [rockGeo(1, 10), rockGeo(4, 10), rockGeo(8, 10), rockGeo(2, 28)]; let gi = 0; const gems = [];
    for (const [kind, n] of Object.entries(count)) {
      const mesh = new THREE.InstancedMesh(geo[gi++], K().rock(kind), n); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.castShadow = kind === 'big'; scene.add(mesh); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      for (let i = 0; i < n; i++) {
        let p, r, tries = 0; do { const h = hubs[Math.floor(rnd() * 5)]; r = kind === 'big' ? span(38, 75) : 4 + rnd() ** 2 * 20; p = rnd() < .5 ? V(h[0] + span(-1, 1) * h[3], h[1] + span(-.6, .6) * h[3], h[2] + span(-1, 1) * h[3]) : V(span(-2200, 2400), span(-230, 230), span(4000, 6300)); } while (tries++ < 20 && (p.distanceTo(S.station.position) < 190 || kind === 'big' && p.z < 3500 || S.rocks.some(o => o.p.distanceTo(p) < o.r + r + 8)));
        E.set(rnd() * 6, rnd() * 6, rnd() * 6); const k = { kind, p, r, mesh, i, hp: kind === 'big' ? Infinity : 14 + r * 1.3, q: Q.setFromEuler(E).clone(), spin: V(span(-1, 1), span(-1, 1), span(-1, 1)).multiplyScalar(kind === 'big' ? .01 : .12) }; k.max = k.hp; S.rocks.push(k); S.balls.push(k);
        mesh.setMatrixAt(i, M.compose(p, k.q, V(r, r, r)));
        if (kind === 'crystal') for (let j = 0; j < 12; j++) { const d = V(span(-1, 1), span(-1, 1), span(-1, 1)).normalize(); if (j % 4) d.multiplyScalar(.45).add(gems.at(-1)[1]).normalize(); gems.push([k, d, span(.1, j % 4 ? .24 : .42)]); } // clusters of four
      }
    }
    S.gemData = gems; S.gems = new THREE.InstancedMesh(THREE.mergeGeometries([new THREE.CylinderGeometry(.32, .24, 1.3, 6), new THREE.CylinderGeometry(0, .32, .8, 6).translate(0, 1.05, 0)]), K().gem(), gems.length); S.gems.frustumCulled = false; scene.add(S.gems); gems.forEach((_, i) => gemAt(i));
    // pebbles and dust banks are only for looks
    const pb = new THREE.InstancedMesh(rockGeo(3, 3), K().rock('iron'), 2600); pb.frustumCulled = false; pb.receiveShadow = true; for (let i = 0; i < 2600; i++) { const h = hubs[i % 5], s = .3 + rnd() ** 3 * 2.4; E.set(rnd() * 6, rnd() * 6, 0); pb.setMatrixAt(i, M.compose(V(h[0] + span(-1, 1) * h[3], h[1] + span(-.6, .6) * h[3], h[2] + span(-1, 1) * h[3]), Q.setFromEuler(E), V(s, s * .8, s))); } scene.add(pb);
    const n = 170, d = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const h = hubs[i % 5]; d.set(i % 3 ? [h[0] + span(-1.2, 1.2) * h[3], h[1] + span(-.7, .7) * h[3], h[2] + span(-1.2, 1.2) * h[3], h[3] * span(.7, 1.6)] : [span(-2400, 2600), span(-260, 260), span(3900, 6400), span(400, 900)], i * 4); } scene.add(K().dust(new THREE.InstancedBufferAttribute(d, 4), n, S.sun));
  }
  let gm, gq, gp, gs, UP;
  function gemAt(i) { gm ||= new THREE.Matrix4(); gq ||= new THREE.Quaternion(); gp ||= V(); gs ||= V(); UP ||= V(0, 1, 0); const [k, d, s] = S.gemData[i]; gp.copy(d).multiplyScalar(k.r * .86).applyQuaternion(k.q).add(k.p); gq.setFromUnitVectors(UP, d).premultiply(k.q); S.gems.setMatrixAt(i, gm.compose(gp, gq, gs.setScalar(k.dead ? 0 : k.r * s))); }

  // ---- things that fight ----
  // swarm: rocks with bolted-on engines fall towards Earth; each breaks into three pieces that must go too
  function swarm() {
    const geo = [5, 11, 17].map(s => rockGeo(s, 30)), m = K().hotRock();
    S.swarm = [[V(-.5, .22, .84), 2500, 95], [V(.42, .3, .86), 3300, 150], [V(.02, .5, .86), 4100, 205]].map(([d, dist, time], i) => {
      d.normalize(); const g = new THREE.Group(), r = 58, body = put(g, geo[i], m); body.scale.setScalar(r); const q = V().copy(d); g.quaternion.setFromUnitVectors(V(0, 0, -1), d); // engines push from the far side
      for (let k = 0; k < 3; k++) { const a = k / 3 * 6.28, x = Math.cos(a) * 24, y = Math.sin(a) * 24; put(g, tube(5, 7, 16, 14), std('#dfe3e6', { roughness: .3 }), x, y, -54, Math.PI / 2); const j = put(g, coneZ(), K().jet(), x, y, -60); j.scale.set(6, 6, 55); j.material.uniforms.c.value.set('#ffb070'); j.material.uniforms.p.value = 1.1; (g.userData.jets ||= []).push(j); } put(g, broken(9, 1, .9), lamp(1.5, 1.5, 1.6), 0, 46, -20, -Math.PI / 2);
      S.scene.add(g); const f = { type: 'rock', name: `Asteroid ${i + 1}`, g, p: g.position.copy(d).multiplyScalar(dist), v: q.multiplyScalar(-(dist - 560) / time), r: r * .9, hp: 420, spin: .05, set: null, geo: geo[i], mat: m }; f.set = { left: 1, done: false, i }; return addFoe(f).set; });
    S.target = S.foes[0].mark;
  }
  function addFoe(f) { f.max = f.hp; f.v ||= V(); f.mark = mark({ name: f.name, p: f.p, foe: f }); S.foes.push(f); return f; }
  function spawnDrone(at) { const g = interceptor(); g.position.copy(at); S.scene.add(g); addFoe({ type: 'drone', name: 'Interceptor', g, p: g.position, r: 4.6, hp: 42 + S.lv * 10, v: V(), q: g.quaternion, mode: 0, gun: 1 + rnd() * 2, turn: V(span(-1, 1), span(-1, 1), span(-1, 1)).normalize() }); }
  function wardenIn() {
    const g = S.warden = makeWarden(); g.position.set(-330, 235, 2000); S.scene.add(g); g.updateMatrixWorld(true); S.siege = 12; S.wave = 40;
    for (const p of g.userData.parts) { p.p = p.at.clone().add(g.position); p.boss = true; p.gun = 2 + rnd() * 3; if (p.type === 'node' || p.type === 'turret') addFoe(p); else { p.max = p.hp; p.v = V(); } p.open = p.type === 'node' || p.type === 'turret'; }
    S.target = S.foes[0].mark;
  }
  const bossLeft = () => { const n = { node: 0, gun: 0, core: 0, turret: 0 }; for (const p of S.warden.userData.parts) if (!p.dead) n[p.type]++; return n; };
  function hurtFoe(f, n, at) {
    if (f.dead) return; if (f.open === false) { say('shield'); return; } f.hp -= n; f.flash = 1; say('hit'); if (f.hp > 0) return;
    f.dead = true; S.foes = S.foes.filter(o => o !== f); if (f.mark) unmark(f.mark); say('explode'); const big = f.type === 'rock' || f.type === 'core'; blast(f.p, big ? 3.2 : f.type === 'drone' ? 1 : 1.7); S.shake = Math.min(1, S.shake + (big ? .8 : .15));
    if (f.type === 'rock') { f.g.visible = false; for (let i = 0; i < 3; i++) { const g = new THREE.Group(), m = put(g, f.geo, f.mat); m.scale.setScalar(22); m.rotation.set(i * 2, i, i * 3); put(g, new THREE.IcosahedronGeometry(13, 1), lamp(2.4, .6, .15)); const a = i / 3 * 6.28, side = V(Math.cos(a), Math.sin(a), 0); g.position.copy(f.p).addScaledVector(side, 30); S.scene.add(g); addFoe({ type: 'chunk', name: 'Fragment', g, p: g.position, v: f.v.clone().addScaledVector(side, 2.5), r: 20, hp: 55, spin: .5, set: f.set }); f.set.left++; } f.set.left--; tell('It is breaking up. Shoot the pieces'); S.target = nearestFoe().mark; }
    if (f.type === 'chunk' ) { f.g.visible = false; if (!--f.set.left && !f.set.hit) { f.set.done = true; S.broke++; tell(S.broke === 3 ? 'All three stopped. Earth is safe' : `Asteroid ${f.set.i + 1} is dust`); say('win'); } }
    if (f.type === 'drone') { f.g.visible = false; S.kills++; S.cash += 4000; if (!S.foes.length && !S.opts.mission) { tell('Sky is clear'); say('music', 'space'); } }
    if (f.boss) { f.g.visible = false; const n = bossLeft(), st = bossStage(n); if (f.type === 'node') tell(n.node ? `${n.node} shield node${n.node > 1 ? 's' : ''} left` : 'Shield down. Take out the siege guns'); if (f.type === 'gun') tell(n.gun ? `${n.gun} siege gun${n.gun > 1 ? 's' : ''} left` : 'The core is open. Finish it');
      if (st > 1) for (const p of S.warden.userData.parts) if (!p.dead && !p.open && p.type === (st === 2 ? 'gun' : 'core') ) { p.open = true; addFoe(p); } if (f.type !== 'turret' && nearestFoe()) S.target = (S.foes.find(o => o.boss && o.type !== 'turret') || nearestFoe()).mark;
      if (st === 4) { S.boss = true; S.kills++; S.dying = 7; for (const o of [...S.foes]) if (o.boss) { o.dead = true; if (o.mark) unmark(o.mark); } S.foes = S.foes.filter(o => !o.boss); for (const o of [...S.foes]) hurtFoe(o, 1e9); tell('The Warden is breaking apart. Get clear', 5); } }
  }
  function blast(p, k) { burst(p, 40 * k, 26 * k, 4 * k, [5, 1.8, .5], 1.1); burst(p, 18 * k, 12 * k, 7 * k, [2.2, .8, .3], 1.5); burst(p, 14, 60 * k, 1.5, [6, 5, 3], .5); S.booms.push({ t: 0, k, p: p.clone() }); }
  const shoot = (p, v, foe, dmg, c, life, o) => { if (S.bolts.length < 190) S.bolts.push({ p: p.clone(), v, foe, dmg, c, life, ...o }); };
  function launch() {
    if (!S || S.phase !== 'fly') return; if (!S.ammo) { tell('No missiles left. Dock to reload', 2, true); return say('deny'); }
    const nose = V(0, 0, 1).applyQuaternion(S.q), t = S.target?.foe && !S.target.foe.dead ? S.target.foe : S.foes.filter(f => f.open !== false && f.p.clone().sub(S.pos).angleTo(nose) < .7).sort((a, b) => a.p.distanceTo(S.pos) - b.p.distanceTo(S.pos))[0];
    S.ammo--; say('missile'); shoot(S.pos.clone().add(V(0, -2, 3).applyQuaternion(S.q)), S.vel.clone().addScaledVector(nose, 60), false, 75, [6, 4, 2], 9, { home: t, missile: true });
  }
  function fight(s, nose, k, dt) {
    const t = s.target?.foe; s.lead = null; if (t && !t.dead) { const lt = leadTime(s.pos, t.p, V().copy(t.v).sub(s.vel), BOLT); if (lt && lt < 2.2) s.lead = t.p.clone().addScaledVector(t.v, lt).addScaledVector(s.vel, -lt); }
    if (k.guns && s.phase === 'fly' && s.t > s.gunAt) { s.gunAt = s.t + .12; s.side *= -1; const from = V(s.side * 1.9, -.2, 2.5).applyQuaternion(s.q).add(s.pos), d = nose.clone(); if (s.lead) { const a = s.lead.clone().sub(from).normalize(); if (a.angleTo(nose) < .09) d.copy(a); } shoot(from, d.multiplyScalar(BOLT).add(s.vel), false, s.L.gun, [1, 5, 4], 2); spark(from, s.vel, .08, 3, [1, 5, 4]); say('shot'); }
    // bolts and missiles
    for (const b of s.bolts) {
      if (b.missile) { if (b.home?.dead) b.home = nearestFoe(); const sp = Math.min(260, b.v.length() + 180 * dt); if (b.home) { const want = V().copy(b.home.p).sub(b.p).normalize(); b.v.normalize().lerp(want, 1 - Math.exp(-5 * dt)).normalize().multiplyScalar(sp); } else b.v.setLength(sp); spark(b.p, V(), .6, 1.8, [3, 1.4, .5]); }
      const l = b.v.length() * dt, d = V().copy(b.v).normalize(), from = b.p.clone(); b.p.addScaledVector(b.v, dt); b.life -= dt; let end = null;
      if (b.foe) { if (b.dome) { if (b.p.distanceTo(s.dome.position) < 42) { end = s.dome; s.domeHp -= b.dmg; tell(`The dome is hit, ${Math.max(0, Math.round(s.domeHp))}% left`, 1.6, true); say('alarm'); blast(b.p, 1.2); } } else if (raySphere(from, d, s.pos, SIZE * 1.3) < l) { end = s; harm(b.dmg); } }
      else { let near = l + .01; for (const f of s.foes) { const q = raySphere(from, d, f.p, f.r + (b.missile ? 2 : 1)); if (q < near) { near = q; end = f; } } if (end) hurtFoe(end, b.dmg); else if (s.warden?.visible && hullHit(b.p)) { end = s.warden; if (bossStage(bossLeft()) === 1) { s.flashB = 1; say('shield'); } } else for (const r of s.rocks) if (!r.dead && raySphere(from, d, r.p, r.r * .88) < l) { end = r; r.hp -= b.dmg; if (r.hp <= 0) crush(r); break; } }
      if (end) { b.life = 0; burst(b.p, b.missile ? 24 : 5, b.missile ? 30 : 15, b.missile ? 4 : 1.4, b.c, .45); }
    }
    s.bolts = s.bolts.filter(b => b.life > 0); let n = 0; for (const b of s.bolts) { Mx.lookAt(b.v, O, Y); Qx.setFromRotationMatrix(Mx); const w = b.dome ? 5 : b.missile ? 1.8 : 1; s.boltMesh.setMatrixAt(n, Mx.compose(b.p, Qx, B.set(w, w, b.dome ? 5 : b.missile ? .7 : 1))); s.boltMesh.setColorAt(n++, s.tint.setRGB(...b.c)); } s.boltMesh.count = n; s.boltMesh.instanceMatrix.needsUpdate = s.boltMesh.instanceColor.needsUpdate = true;
    for (const b of s.booms) b.t += dt; s.booms = s.booms.filter(b => b.t < .5); const b = s.booms.at(-1); if (b) { s.hitLight.position.copy(b.p); s.hitLight.intensity = Math.max(s.hitLight.intensity, (1 - b.t * 2) * 9000 * b.k); s.hitLight.distance = 260; } else s.hitLight.distance = 90;
    if (s.toSpawn && s.t > s.spawnAt && s.phase === 'fly') { const n = Math.min(3, s.toSpawn); s.toSpawn -= n; s.spawnAt = s.t + 45; const c = s.warden ? s.warden.position.clone().add(V(0, 90, 0)) : s.pos.clone().addScaledVector(nose, 620).add(V(120, 90, 0)); for (let i = 0; i < n; i++) spawnDrone(c.clone().add(V(i * 28, i * 12, 0))); tell(n > 1 ? `${n} interceptors closing` : 'Interceptor closing', 2.5, true); say('siren'); if (!s.opts.mission) { s.target = nearestFoe().mark; say('music', 'battle'); } }
    for (const f of [...s.foes]) foeMove(s, f, dt); if (s.warden) bossMove(s, dt); if (s.swarm) for (const r of s.foes) for (const j of r.g.userData.jets || []) j.material.uniforms.t.value = s.t;
  }
  const hullHit = p => { const q = B.copy(p).sub(S.warden.position); if (bossStage(bossLeft()) === 1) return (q.x / 58) ** 2 + (q.y / 50) ** 2 + ((q.z - 8) / 104) ** 2 < 1; return Math.abs(q.x) < 18 && Math.abs(q.y) < 14 && q.z > -62 && q.z < 84; };
  function aimShot(from, f, dmg, spread) { const v = S.vel, lt = leadTime(from, S.pos, v, FOE_BOLT), d = S.pos.clone().addScaledVector(v, lt).sub(from).normalize().add(V(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(spread)).normalize(); shoot(from, d.multiplyScalar(FOE_BOLT), true, dmg, [6, .7, .35], 4); }
  function foeMove(s, f, dt) {
    f.flash = Math.max(0, (f.flash || 0) - dt * 6);
    if (f.type === 'rock' || f.type === 'chunk') { f.p.addScaledVector(f.v, dt); f.g.rotateOnAxis(f.type === 'rock' ? Z : X, f.spin * dt); const b = bump(s.pos, s.vel, SIZE, f.p, f.r); if (b && s.phase === 'fly') { s.pos.addScaledVector(b.n, b.depth); s.vel.addScaledVector(b.n, b.hit * 1.4); harm(damage(b.hit), 'Hull hit'); }
      if (f.p.length() < 535) { f.dead = true; f.g.visible = false; unmark(f.mark); s.foes = s.foes.filter(o => o !== f); blast(f.p, 4); s.shake = 1; say('explode'); if (!f.set.hit) { f.set.hit = true; tell('Impact on Earth', 4, true); } } return; }
    if (f.type !== 'drone' || s.phase === 'dead') return;
    // interceptors make passes: run in firing, break away, come round again
    const to = A.copy(s.pos).sub(f.p), d = to.length(); to.normalize(); if (f.mode === 0 && d < 65) { f.mode = 1; f.until = s.t + 2.6 + Math.random(); f.turn.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize(); } else if (f.mode === 1 && s.t > f.until) f.mode = 0;
    const want = f.mode ? B.copy(to).multiplyScalar(-.7).add(f.turn) : B.copy(to).addScaledVector(s.vel, .004).addScaledVector(f.turn, .12); for (const o of s.foes) if (o !== f && o.type === 'drone' && o.p.distanceTo(f.p) < 22) want.addScaledVector(D.copy(f.p).sub(o.p).normalize(), .6); want.normalize(); const sp = f.mode ? 95 : d > 400 ? 130 : 66;
    f.v.lerp(D.copy(want).multiplyScalar(sp), 1 - Math.exp(-1.5 * dt)); f.p.addScaledVector(f.v, dt); Mx.lookAt(f.v, O, Y); f.q.slerp(Qx.setFromRotationMatrix(Mx), 1 - Math.exp(-5 * dt)); if (Math.random() < dt * 50) spark(f.p, V(), .5, 2.4, [1.6, .5, .3]);
    if (f.mode === 0 && d < 330 && (f.gun -= dt) < 0 && f.v.angleTo(to) < .6) { f.shots = (f.shots || 0) + 1; f.gun = f.shots % 4 ? .18 : 1.9; aimShot(f.p, f, 4, .06); say('shot'); }
  }
  function bossMove(s, dt) {
    const g = s.warden, n = bossLeft(), st = bossStage(n), u = g.userData; for (const j of u.jets) j.material.uniforms.t.value = s.t; u.bubble.material.uniforms.t.value = s.t; s.flashB = Math.max(0, (s.flashB || 0) - dt * 3); u.bubble.material.uniforms.k.value = ease(u.bubble.material.uniforms.k.value, st === 1 ? .55 + s.flashB * 1.6 : 0, 5, dt);
    for (const p of u.parts) { if (p.lit) p.lit.scale.setScalar(1 + Math.sin(s.t * 5) * .06 + (p.flash || 0) * .2); if (p.doors) p.doors.forEach((d, i) => { d.position.x = ease(d.position.x, (i ? 1 : -1) * (st >= 3 ? 15 : 5.5), 1.5, dt); }); }
    if (s.dying > 0) { s.dying -= dt; if (Math.random() < dt * 7) { blast(V(span(-18, 18), span(-14, 16), span(-60, 80)).add(g.position), .8 + Math.random()); say('explode'); } if (s.dying <= 0) { g.visible = false; for (let i = 0; i < 6; i++) blast(V(0, 0, i * 24 - 60).add(g.position), 3); S.shake = 1; say('boom'); say('win'); say('music', 'space'); tell('The dome is safe. Dock or fly home', 6); } return; }
    if (!g.visible || s.phase === 'dead') return;
    for (const p of u.parts) if (p.type === 'turret' && !p.dead) { const d = p.p.distanceTo(s.pos); p.aim.lookAt(s.pos); if (d < 380 && s.phase === 'fly' && (p.gun -= dt) < 0) { p.gun = 2.6 + Math.random() * 1.2; aimShot(p.p, p, 4, .05); say('shot'); } }
    if (st < 3 && (s.siege -= dt) < 0) { s.siege = 9; const a = u.parts.filter(p => p.type === 'gun' && !p.dead), p = a[Math.floor(Math.random() * a.length)]; shoot(p.p.clone().add(V(0, 0, -16)), s.dome.position.clone().sub(p.p).normalize().multiplyScalar(150), true, 4, [7, 2, .6], 9, { dome: true }); say('boom'); }
    if (st === 3) { const c = u.parts.find(p => p.type === 'core'); if ((c.gun -= dt) < 0) { c.gun = 2.8; for (let i = 0; i < 7; i++) aimShot(c.p.clone().add(V(0, 9, 0)), c, 5, .22); say('shot'); } }
    if ((s.wave -= dt) < 0) { s.wave = 40; if (s.foes.filter(f => f.type === 'drone').length < 5) { s.toSpawn += 2; s.spawnAt = 0; } }
    if (s.domeHp <= 0) { s.domeLost = true; s.phase = 'dead'; s.wait = 4; for (let i = 0; i < 4; i++) blast(V(span(-20, 20), 15, span(-20, 20)).add(s.dome.position), 2.5); s.dome.visible = false; tell('The dome is gone', 9, true); say('boom'); }
  }

  const spark = (p, v, life, size, c) => { const q = S.pool[S.next++ % S.pool.length]; q.p.copy(p); q.v.copy(v); q.life = q.full = life; q.s = size; q.c = c; };
  const burst = (p, n, speed, size, c, life = 1) => { for (let i = 0; i < n; i++) spark(p, V(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize().multiplyScalar(speed * (.3 + Math.random())), life * (.5 + Math.random()), size * (.5 + Math.random()), c); };
  function harm(n, why) {
    if (n <= 0 || S.phase !== 'fly') return; const a = absorb(S.shield, n); if (a.shield < S.shield) { S.bub = 1; say('shield'); } S.shield = a.shield; S.calm = 0; S.hull -= a.through; if (a.through) S.hurt = 1; S.shake = Math.min(1, S.shake + n / 20); if (why) tell(why, 2, true);
    if (S.hull <= 0) { S.hull = 0; S.phase = 'dead'; S.wait = 2.6; S.ship.visible = false; blast(S.pos, 2); tell('Ship lost', 9, true); say('boom'); }
  }
  function accept() { if (!S || S.phase !== 'fly' || !S.offer) return; if (S.offer === 'dock') dock(); else { S.dest = S.offer.id; S.phase = 'land'; S.wait = 1.7; S.keys = {}; say('win'); } $('offer').hidden = true; }
  function dock() {
    S.phase = 'docked'; S.docked = true; S.tips = []; S.msg = 0; S.keys = {}; S.vel.set(0, 0, 0); S.w.set(0, 0, 0); S.hull = S.L.hull; S.shield = S.L.shield; S.ammo = S.L.missiles; S.fuel = 100; say('clunk');
    const paid = S.pod; S.cash += paid; S.pod = 0; $('news').textContent = 'Hull patched, tanks filled and missiles loaded.' + (paid ? ` Life pod delivered, ${cash(paid)} paid.` : '') + (total(S.hold.mined) ? ` ${total(S.hold.mined)} units of cargo strapped down.` : ''); $('port').hidden = false; $('undock').focus();
  }
  function undock() { $('port').hidden = true; S.phase = 'fly'; S.vel.set(0, 0, -9); tell('Clear of the port'); say('clunk'); document.activeElement?.blur(); S.keys = {}; }
  function finish() {
    const s = S, dead = s.phase === 'dead' && !s.domeLost, r = { dest: dead || s.domeLost ? null : s.dest, docked: s.docked, mats: dead ? {} : { ...s.hold.mined }, cash: dead ? 0 : s.cash, lost: dead, kills: s.kills, rocks: s.broke, boss: s.boss, domeLost: !!s.domeLost };
    S = null; Ship.active = false; root.hidden = true; Look.U.sun.value.copy(s.wasSun); s.scene.environment?.dispose(); say('laser', false); say('motor', 0, 0); say('music', '');
    s.scene.traverse(o => { o.geometry?.dispose(); for (const m of [o.material].flat()) if (m && !m.userData.shared) { for (const k of ['map', 'bumpMap', 'roughnessMap', 'emissiveMap']) m[k]?.dispose(); m.dispose(); } if (o.isInstancedMesh) o.dispose(); }); s.done(r);
  }

  const KEYS = { KeyW: 'fwd', KeyS: 'rev', KeyA: 'rollL', KeyD: 'rollR', ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', ShiftLeft: 'boost', ShiftRight: 'boost', Space: 'brake', KeyF: 'fire', KeyE: 'guns' };
  function key(e, on) {
    if (!S || S.phase === 'docked') return; // while docked the dialog's buttons take the keyboard
    const k = KEYS[e.code]; if (k) { S.keys[k] = on; e.preventDefault?.(); return; }
    if (on && !e.repeat) { if (e.code === 'Tab') { cycle(e.shiftKey ? -1 : 1); e.preventDefault?.(); } else if (e.code === 'Enter') { accept(); e.preventDefault?.(); } else if (e.code === 'KeyC') assist(); else if (e.code === 'KeyV') flip(); else if (e.code === 'KeyR') launch(); }
  }

  // ---- every frame ----
  let A, B, D, Mx, Qx, O, X, Y, Z;
  function frame(dt) {
    const s = S; if (!s) return view; const { scene, cam } = s; view = { scene, camera: cam, quality: 1, shafts: 0 }; if (!A) { [A, B, D, O] = [V(), V(), V(), V()]; X = V(1, 0, 0); Y = V(0, 1, 0); Z = V(0, 0, 1); Mx = new THREE.Matrix4(); Qx = new THREE.Quaternion(); } dt = Math.min(dt, .05); s.t += dt;
    const fly = s.phase === 'fly', k = fly ? s.keys : {}, { L } = s, steady = calm(), stick = fly ? s.stick : { x: 0, y: 0 };
    // steering: rates ease in and out, so the nose has weight
    const axis = (a, b) => (b ? 1 : 0) - (a ? 1 : 0), curve = x => x * Math.abs(x) * .6 + x * .4, yaw = clamp(axis(k.left, k.right) + curve(stick.x), -1, 1), pitch = clamp(axis(k.down, k.up) - curve(stick.y), -1, 1), roll = axis(k.rollL, k.rollR), slow = s.vel.length() < 14 ? .6 : 1;
    s.w.x = ease(s.w.x, -pitch * 1.25 * slow, 5, dt); s.w.y = ease(s.w.y, -yaw * 1.15 * slow, 5, dt); s.w.z = ease(s.w.z, roll * 1.9, 5, dt);
    s.q.multiply(Qx.set(s.w.x * dt / 2, s.w.y * dt / 2, s.w.z * dt / 2, 1).normalize()).normalize();
    const nose = V(0, 0, 1).applyQuaternion(s.q), dry = s.fuel <= 0, boost = k.boost && !dry, thrust = k.fwd || boost ? 1 : k.rev ? -.5 : 0, port = fly && s.dk && s.dk.gap > -2 && s.dk.gap < 70 && s.dk.off < 9 && s.dk.angle < .6, top = port ? Math.max(3.2, s.dk.gap * .3) : boost ? L.boost : L.cruise * (dry ? .4 : 1);
    if (fly) {
      const along = s.vel.dot(nose), side = B.copy(s.vel).addScaledVector(nose, -along);
      if (thrust > 0) { if (along < top) s.vel.addScaledVector(nose, Math.min(top - along, (boost ? 62 : 27) * dt)); else s.vel.addScaledVector(nose, -Math.min(along - top, 22 * dt)); } else if (thrust < 0 && along > -L.cruise * .3) s.vel.addScaledVector(nose, -22 * dt);
      if (s.assist) { s.vel.addScaledVector(side, -(1 - Math.exp(-1.6 * dt))); if (!thrust) s.vel.multiplyScalar(Math.exp(-.28 * dt)); }
      if (port && s.assist) { const f = 1 - Math.exp(-.9 * dt); s.pos.x += s.dk.ox * f; s.pos.y += s.dk.oy * f; } // the port's guide field centres the ship
      if (k.brake) { s.vel.multiplyScalar(Math.exp(-1.7 * dt)); const v = s.vel.length(); if (v) s.vel.multiplyScalar(Math.max(0, v - 4 * dt) / v); }
      s.fuel = Math.max(0, s.fuel - (boost ? .75 : thrust ? .22 : 0) * dt); if (dry && !s.dryTold) { tell('Tanks dry. Limping on reserve, dock to refuel', 5, true); say('alarm'); } s.dryTold = dry;
      if ((s.calm += dt) > 4) s.shield = Math.min(L.shield, s.shield + L.shield * .11 * dt);
      s.pos.addScaledVector(s.vel, dt); collide(s);
      if (s.pos.z > 10500 || s.pos.z < -2200 || Math.abs(s.pos.x) > 4500 || Math.abs(s.pos.y) > 3000) { tell('Nothing out here. Turn back', 1, true); s.vel.addScaledVector(B.set(0, 0, 4200).sub(s.pos).normalize(), 70 * dt); }
      if (s.tips.length && s.msg <= 0) tell(s.tips.shift(), 4);
    } else if (s.phase === 'land') { const w = s.worlds.find(w => w.id === s.dest); s.vel.lerp(B.copy(w.c).sub(s.pos).normalize().multiplyScalar(95), 1 - Math.exp(-2.5 * dt)); Mx.lookAt(w.c, s.pos, Y); s.q.slerp(Qx.setFromRotationMatrix(Mx), 1 - Math.exp(-3 * dt)); s.pos.addScaledVector(s.vel, dt); $('fade').style.opacity = clamp(1.25 - s.wait, 0, 1); if ((s.wait -= dt) < 0) { finish(); return view; } }
    else if (s.phase === 'docked') { s.pos.lerp(s.port, 1 - Math.exp(-4 * dt)); s.q.slerp(Qx.set(0, 0, 0, 1), 1 - Math.exp(-4 * dt)); }
    else { s.vel.multiplyScalar(Math.exp(-dt)); $('fade').style.opacity = clamp(.9 - s.wait, 0, 1); if ((s.wait -= dt) < 0) { finish(); return view; } }

    const speed = s.vel.length(); s.ship.position.copy(s.pos); s.ship.quaternion.copy(s.q); s.body.rotation.z = ease(s.body.rotation.z, -s.w.y * .5, 5, dt); s.body.rotation.x = ease(s.body.rotation.x, s.w.x * .12, 5, dt);
    s.pow = ease(s.pow || 0, s.phase === 'docked' ? 0 : s.phase === 'land' || boost ? 1.5 : thrust > 0 ? .9 : .22, 6, dt); const flame = boost ? '#ff9a50' : '#58c8ff';
    for (const j of s.jets) { const r = j.userData.r, u = j.material.uniforms; j.scale.set(r, r, r * (1.5 + s.pow * 9 * (.9 + Math.random() * .2))); u.t.value = s.t; u.p.value = Math.min(1.3, s.pow); u.c.value.set(flame); }
    s.glow.intensity = s.pow * 9; s.glow.color.set(flame); s.ship.updateMatrixWorld();
    if (fly && s.pow > .5) for (s.trail += dt * (boost ? 130 : 70); s.trail > 1; s.trail--) for (const j of s.jets) { j.getWorldPosition(D).addScaledVector(s.vel, -Math.random() * dt); spark(D, B.copy(s.vel).multiplyScalar(.12).addScaledVector(nose, -6), boost ? .9 : .6, j.userData.r * SIZE * 2.2, boost ? [1.5, .5, .15] : [.15, .55, 1]); }
    s.bub = Math.max(0, (s.bub || 0) - dt * 2.5); s.bubble.visible = s.bub > 0; s.bubble.material.uniforms.k.value = s.bub * .6; s.bubble.material.uniforms.t.value = s.t;
    say('motor', fly ? Math.min(1, .25 + s.pow * .5) : 0, .3 + speed / 250);

    mine(s, nose, k, dt); fight(s, nose, k, dt); flares(s, dt); world(s, dt);
    // camera: lags the nose, pulls back with speed
    s.camQ.slerp(s.q, 1 - Math.exp(-5.5 * dt)); s.camBack = ease(s.camBack, 1 + speed / 260, 3, dt); cam.aspect = innerWidth / innerHeight; const tall = cam.aspect < .8 ? 1.35 : 1;
    cam.fov = ease(cam.fov, (tall > 1 ? 72 : 60) + (steady ? 0 : clamp(speed - 50, 0, 120) * .13), 4, dt); cam.updateProjectionMatrix();
    const inside = s.inside && s.phase !== 'dead'; s.body.visible = !inside; s.cockpit.visible = inside;
    if (inside) { s.cockpit.position.set(s.w.y * .05, s.w.x * .04 + .9, 1.2); cam.position.set(0, .9, 1.2).applyQuaternion(s.q).add(s.pos); cam.up.set(0, 1, 0).applyQuaternion(s.q); B.set(0, .9, 40).applyQuaternion(s.q).add(s.pos); }
    else { cam.position.copy(s.pos).add(D.set(0, 3.9 * tall, -12.5 * tall * s.camBack).applyQuaternion(s.camQ)); cam.up.set(0, 1, 0).applyQuaternion(s.camQ); B.set(0, 2.2, 24).applyQuaternion(s.camQ).add(s.pos); }
    s.shake = Math.max(0, s.shake - dt * 1.6); if (!steady) cam.position.addScaledVector(D.set(Math.random() - .5, Math.random() - .5, Math.random() - .5), s.shake * (inside ? .12 : 1.5) + (boost ? inside ? .008 : .05 : 0)); cam.lookAt(B); cam.updateMatrixWorld();
    s.key.target.position.copy(s.pos); s.key.position.copy(s.pos).addScaledVector(s.sun, 350);
    particles(s, dt); hud(s, nose, speed, dt); return view;
  }
  function collide(s) {
    const knock = (c, r, name) => { const b = bump(s.pos, s.vel, SIZE * .8, c, r); if (!b) return; s.pos.addScaledVector(b.n, b.depth); s.vel.addScaledVector(b.n, b.hit * 1.35); if (b.hit > 2) { say('clunk'); burst(s.pos, 12, 14, .9, [4, 2, .6], .5); } harm(damage(b.hit), name ? `Too low over ${name}. Use the landing ring` : b.hit > 5 ? 'Hull hit' : ''); };
    for (const b of s.balls) if (!b.dead) knock(b.p, b.r * (b.kind ? .9 : 1), b.name);
    if (s.warden?.visible) { const z = s.pos.z - s.warden.position.z; if (z > -85 && z < 95) knock(V(0, 0, clamp(z, -75, 84)).add(s.warden.position), z < -50 ? 9 : 19); }
    // station as simple shapes in its own frame: wheel, hub, docking arm, solar truss
    const p = V().copy(s.pos).sub(s.station.position); if (p.length() > 130) return; const q = Math.hypot(p.x, p.y), hit = (x, y, z, r) => knock(V(x, y, z).add(s.station.position), r);
    if (Math.abs(p.z) < 12 && q > 30) hit(p.x / q * 46, p.y / q * 46, 0, 5.5); if (p.z > -32 && p.z < 82) hit(0, 0, clamp(p.z, -22, 80), p.z > 34 ? 2.5 : 10); if (p.z <= -30 && p.z > -50) hit(0, 0, clamp(p.z, -43, -30), 3.6); if ((Math.abs(p.z - 38) < 16 || Math.abs(p.z - 72) < 16) && Math.abs(p.x) < 78) hit(p.x, 0, p.z, 2.5);
  }
  function mine(s, nose, k, dt) {
    // pick what is nearest the line of fire; a small cone forgives shaky aim
    let best = null, score = .16, dist = RANGE; const look = r => { if (r.dead || r.open === false) return; const d = B.copy(r.p).sub(s.pos), l = d.length(), near = l - r.r; if (near > RANGE) return; const off = Math.max(0, d.angleTo(nose) - Math.asin(Math.min(1, r.r / l)) * .8) + near / 4000; if (off < score) { score = off; best = r; dist = near; } }; s.rocks.forEach(look); s.foes.forEach(look);
    s.aim = best; const fire = k.fire && s.phase === 'fly'; s.beam.visible = !!fire; say('laser', !!fire); s.hitLight.intensity = 0; if (!fire) return;
    const from = V().copy(s.pos).addScaledVector(nose, SIZE * 1.1); let to = from.clone().addScaledVector(nose, RANGE);
    if (best) { const t = raySphere(from, nose, best.p, best.r * .88); to = t < Infinity ? from.clone().addScaledVector(nose, t) : best.p.clone().addScaledVector(B.copy(from).sub(best.p).normalize(), best.r * .85); }
    s.beam.position.copy(from); s.beam.lookAt(to); s.beam.scale.set(.8 + Math.random() * .7, .8 + Math.random() * .7, from.distanceTo(to));
    if (!best) return; s.hitLight.position.copy(to).addScaledVector(nose, -3); s.hitLight.intensity = 500 + Math.random() * 400; burst(to, 2, 16, 1.1, [5, 2, .5], .6); if (best.type) return hurtFoe(best, s.L.laser * 1.3 * dt);
    if (best.kind === 'big') { if (s.msg <= 0) tell('Too big to cut. Good shelter from a flare', 2); return; } best.hp -= s.L.laser * dt; if (best.hp <= 0) crush(best);
  }
  function crush(r) {
    r.dead = true; const s = S, n = 1 + Math.round(r.r / 7), got = load(s.hold, s.L.hold, r.kind, n);
    burst(r.p, 46, 20, 3, { iron: [2.4, 1.1, .5], ice: [.8, 1.8, 2.4], crystal: [.5, 3.2, 2.6] }[r.kind], 1.3); say('boom'); if (got) say('pick'); tell(got ? `+${got} ${r.kind}` : 'The hold is full', 1.8, !got);
    Mx.makeScale(0, 0, 0); r.mesh.setMatrixAt(r.i, Mx); r.mesh.instanceMatrix.needsUpdate = true; s.gemData.forEach((g, i) => g[0] === r && gemAt(i)); s.gems.instanceMatrix.needsUpdate = true;
  }
  function flares(s, dt) {
    const f = s.flare, end = () => { f.at = s.t + span(75, 110); tell('The flare has passed'); unmark(f.mark); s.target = s.marks.includes(f.was) ? f.was : s.marks[0]; };
    if (f.on || f.warn > 0) f.safe = sheltered(s.pos, s.sun, s.balls);
    if (f.on > 0) { f.on -= dt; if (!f.safe) { harm(7 * s.L.hull / 100 * dt); if (s.phase === 'fly') s.shake = Math.max(s.shake, .25); } if (s.phase === 'fly') tell(f.safe ? 'Safe in the shadow' : 'Flare burning the ship. Get into shadow', .3, !f.safe); if (f.on <= 0) { f.on = 0; end(); } }
    else if (f.warn > 0) { f.warn -= dt; tell(f.safe ? `Flare in ${Math.ceil(f.warn)} s. Stay here, you are in shadow` : `Solar flare in ${Math.ceil(f.warn)} s. Get into the shadow marker`, .3, !f.safe); if (Math.ceil(f.warn) !== f.beep) { f.beep = Math.ceil(f.warn); say('beep', f.beep < 4); } if (f.warn <= 0) { f.on = 7; say('alarm'); } }
    else if (s.t > f.at && s.phase === 'fly' && !s.foes.length) { let b = null, d = 800; for (const r of s.balls) if (!r.dead && r.r > 9) { const l = s.pos.distanceTo(r.p) - r.r; if (l < d) { d = l; b = r; } } if (b) { f.warn = 14; f.was = s.target; s.target = f.mark = mark({ name: 'Shadow', p: b.p.clone().addScaledVector(s.sun, -(b.r + 9)) }); say('alarm'); } else f.at = s.t + 5; } // nowhere near enough to hide: wait
    const u = s.flareU; u.value = ease(u.value, f.on > 0 ? 1 : 0, 2, dt);
  }
  function world(s, dt) {
    for (const w of s.worlds) { w.ring.children.slice(0, 3).forEach((o, i) => o.scale.setScalar(1 + Math.sin(s.t * 2 - i) * .03)); }
    s.station.userData.wheel.rotation.z += dt * .07; for (const o of s.station.userData.guide) o.scale.setScalar((Math.floor(s.t * 6) + o.userData.k) % 6 === 0 ? 1.7 : .7);
    if (s.dome) s.dome.rotation.y += dt * .02; for (const w of s.parts) { w.rotateY(dt * .02); w.userData.spark.visible = Math.random() < .15; }
    const moved = new Set(), far = 700 * 700; for (const r of s.rocks) { if (r.dead || r.p.distanceToSquared(s.pos) > far) continue; r.q.multiply(Qx.set(r.spin.x * dt / 2, r.spin.y * dt / 2, r.spin.z * dt / 2, 1).normalize()); r.mesh.setMatrixAt(r.i, Mx.compose(r.p, r.q, B.setScalar(r.r))); moved.add(r.mesh); }
    for (const m of moved) m.instanceMatrix.needsUpdate = true; if (moved.size) { s.gemData.forEach((g, i) => g[0].p.distanceToSquared(s.pos) < far && gemAt(i)); s.gems.instanceMatrix.needsUpdate = true; }
    for (const l of s.loot) { l.g.rotation.x += dt * .3; l.g.rotation.y += dt * .5; l.g.userData.blink.visible = s.t % 1 < .5; const d = l.p.distanceTo(s.pos); if (s.phase !== 'fly' || d > 26) continue; if (s.vel.length() > 45) { if (s.msg <= 0) tell('Slow down to scoop it up', 1); continue; }
      l.p.lerp(s.pos, 1 - Math.exp(-4 * dt)); if (d < 5) { l.gone = true; l.g.visible = false; unmark(l.mark); if (l.pod) { s.pod += l.v; tell('Someone is alive in there. Take them to the station', 4); } else { s.cash += l.v; tell(`Cash crate, ${cash(l.v)}`); } say('pick'); } } s.loot = s.loot.filter(l => !l.gone);
    // what can be entered from here
    s.offer = null; const o = V().copy(s.port).sub(s.pos); s.dk = { gap: o.z, off: Math.hypot(o.x, o.y), ox: o.x, oy: o.y, speed: s.vel.length(), angle: B.set(0, 0, 1).applyQuaternion(s.q).angleTo(Z) }; s.dk.why = dockCheck(s.dk);
    if (s.phase === 'fly') { for (const w of s.worlds) if (w.ring.position.distanceTo(s.pos) < 44) s.offer = w; if (!s.dk.why) s.offer = 'dock'; }
  }
  function particles(s, dt) {
    const g = s.fx; s.pool.forEach((p, i) => { if (p.life > 0) { p.life -= dt; p.p.addScaledVector(p.v, dt); } const a = p.life > 0 ? p.life / p.full : 0; g.pos.setXYZ(i, p.p.x, p.p.y, p.p.z); g.tint.setXYZW(i, p.c[0], p.c[1], p.c[2], a); g.size.setX(i, a ? p.s * (.6 + a * .6) : 0); }); for (const a of Object.values(g)) a.needsUpdate = true;
    const a = s.streak.geometry.attributes.position, l = Math.min(.09, .012 + s.vel.length() * .0004); s.dust.forEach((d, i) => { for (const c of ['x', 'y', 'z']) { const r = d[c] - s.pos[c]; if (Math.abs(r) > 110) d[c] -= 220 * Math.round(r / 220); } a.setXYZ(i * 2, d.x, d.y, d.z); a.setXYZ(i * 2 + 1, d.x - s.vel.x * l, d.y - s.vel.y * l, d.z - s.vel.z * l + .12); }); a.needsUpdate = true; s.streak.material.opacity = clamp(s.vel.length() / 130, .12, .6);
  }
  function hud(s, nose, speed, dt) {
    const W = innerWidth, H = innerHeight, bar = $('bars').children, held = total(s.hold.mined) + total(s.hold.carried), set = (i, text, f, low) => { bar[i * 2].lastChild.textContent = text; const u = bar[i * 2 + 1].firstChild; u.style.width = clamp(f, 0, 1) * 100 + '%'; u.style.background = low ? '#ff6a2b' : ''; }, at = (el, p) => { const q = D.copy(p).project(s.cam); el.style.transform = `translate(${(q.x + 1) / 2 * W}px,${(1 - q.y) / 2 * H}px)`; return q.z < 1; };
    set(0, Math.ceil(s.shield / s.L.shield * 100) + '%', s.shield / s.L.shield); set(1, Math.ceil(s.hull / s.L.hull * 100) + '%', s.hull / s.L.hull, s.hull < s.L.hull * .35); set(2, Math.ceil(s.fuel) + '%', s.fuel / 100, s.fuel < 20); set(3, `${held} of ${s.L.hold}`, held / s.L.hold, held >= s.L.hold);
    const dist = d => d < 1000 ? Math.round(d) + ' m' : (d / 1000).toFixed(1) + ' km', t = s.target; $('speed').firstChild.textContent = Math.round(speed); $('speed').lastChild.textContent = 'm/s' + (s.keys.boost && s.fuel > 0 ? ', boosting' : '');
    const mined = Object.entries(s.hold.mined).map(([a, n]) => `${n} ${a}`).join(', '); $('info').firstChild.textContent = t.name; $('info').lastChild.textContent = `${dist(t.p.distanceTo(s.pos))}${t.foe ? `, ${Math.ceil(t.foe.hp / t.foe.max * 100)}% left` : ''}. Missiles: ${s.ammo}` + (mined ? `. Cargo: ${mined}` : '') + (s.cash ? `. ${cash(s.cash)} found` : '') + (s.pod ? '. Life pod aboard' : '');
    // mission strip
    const strip = (name, f, note) => { const e = $('foe'); e.hidden = false; e.children[0].textContent = name; e.children[1].firstChild.style.width = clamp(f, 0, 1) * 100 + '%'; e.children[2].textContent = note; };
    if (s.swarm) { const r = s.foes.filter(f => f.set).sort((a, b) => (a.p.length() - 535) / a.v.length() - (b.p.length() - 535) / b.v.length())[0]; const left = r ? (r.p.length() - 535) / r.v.length() : 0; strip(r ? `Impact in ${Math.ceil(left)} s` : s.broke === 3 ? 'Earth is safe' : `${3 - s.broke} got through`, left / 205, `${s.broke} of 3 asteroids stopped`); }
    else if (s.warden?.visible) { const n = bossLeft(), st = bossStage(n), a = s.warden.userData.parts.filter(p => p.type === ['', 'node', 'gun', 'core', ''][st]), f = a.length ? a.reduce((t, p) => t + (p.dead ? 0 : p.hp), 0) / a.reduce((t, p) => t + p.max, 0) : 0; strip(['', 'The Warden: shield', 'The Warden: siege guns', 'The Warden: core', 'The Warden'][st], f, `Biodome ${Math.max(0, Math.round(s.domeHp))}%`); } else $('foe').hidden = true;
    // markers stick to the screen edge when the place is behind you
    const fwd = V(0, 0, -1).applyQuaternion(s.cam.quaternion); for (const m of s.marks) { const d = m.p.distanceTo(s.pos), behind = B.copy(m.p).sub(s.cam.position).dot(fwd) < 0, p = D.copy(m.p).project(s.cam), on = m === t; let x = p.x, y = p.y; if (behind) { x = -x; y = -y; const q = Math.max(Math.abs(x), Math.abs(y), .01); x /= q; y /= q; } const edge = behind || Math.abs(x) > .9 || Math.abs(y) > .84; if (edge) { x = clamp(x, -.9, .9); y = clamp(y, -.4, .5); }
      m.el.hidden = !on && (m.far && d > m.far || m.foe?.open === false); m.el.className = `sp-mark${on ? ' on' : ''}${m.foe ? ' foe' : ''}${edge ? ' edge' : ''}${x > .3 ? ' left' : ''}`; m.el.style.transform = `translate(${(x + 1) / 2 * W}px,${(1 - y) / 2 * H}px)`; m.el.firstChild.textContent = `${m.name} ${dist(d)}`; m.sx = x * W / 2; m.sy = y * H / 2; m.el.firstChild.hidden = !on && Math.hypot(m.sx - t.sx, (m.sy - t.sy) * 3) < 130; }
    const el = $('aim'); el.hidden = s.phase !== 'fly'; at(el, B.copy(s.pos).addScaledVector(nose, 160)); el.classList.toggle('hot', !!s.aim); el.lastChild.textContent = !s.aim ? '' : s.aim.type ? s.aim.name : s.aim.kind === 'big' ? 'Huge rock' : s.aim.kind[0].toUpperCase() + s.aim.kind.slice(1) + (s.aim.hp < s.aim.max ? ` ${Math.ceil(s.aim.hp / s.aim.max * 100)}%` : '');
    $('lead').hidden = !(s.lead && s.phase === 'fly' && at($('lead'), s.lead));
    const k = s.dk, near = s.phase === 'fly' && k.gap < 220 && k.gap > -4 && k.off < 90; $('dock').hidden = !near; if (near) { const f = Math.max(12, k.gap * .35) / 40; Qx.copy(s.q).invert(); const w = A.set(k.ox, k.oy, 0).applyQuaternion(Qx); $('dot').setAttribute('cx', clamp(-w.x / f, -44, 44)); $('dot').setAttribute('cy', clamp(-w.y / f, -44, 44)); const v = A.set(0, 0, 1).applyQuaternion(Qx); $('nose').setAttribute('transform', `translate(${clamp(-v.x * 60, -44, 44)},${clamp(-v.y * 60, -44, 44)})`); $('tip').textContent = k.why && k.gap > 6 && k.off < 2.5 && k.angle < .35 ? `${Math.round(k.gap)} m to go, ${k.speed.toFixed(1)} m/s` : k.why ? `${k.why} (${k.speed.toFixed(1)} m/s)` : 'Ready to dock'; }
    const o = $('offer'); o.hidden = !s.offer; if (s.offer) o.textContent = s.offer === 'dock' ? 'Dock (Enter)' : `Land on ${s.offer.id === 'moon' ? 'the Moon' : s.offer.name} (Enter)`;
    s.msg -= dt; $('msg').style.opacity = clamp(s.msg * 3, 0, 1); s.hurt = Math.max(0, s.hurt - dt * 2); $('hurt').style.opacity = Math.max(s.hurt * .7, s.flare.on > 0 && !s.flare.safe ? .35 : 0);
  }
  return { start, frame, key, active: false, _test: { dockCheck, load, raySphere, sheltered, bump, damage, absorb, leadTime, bossStage, LEVELS, BOLT, state: () => S } };
})();
if (typeof module !== 'undefined') module.exports = Ship;

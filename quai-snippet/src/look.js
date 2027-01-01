// The look of the living world, for WebGPU (falls back to WebGL 2). Global `Look`.
// Everything is procedural: tiling noise textures, layered ground, glowing plants, haze lit by the sun, film grade.
const Look = (() => {
const H = THREE, S = TSL;
const { Fn, vec2, vec3, vec4, float, uniform, texture, attribute, mix, smoothstep, clamp, pow, exp, sin, cos, abs, max, min, dot, normalize, length, fract, floor, step, reflect, positionWorld, positionLocal, positionGeometry, positionView, normalWorld, normalView, normalLocal, normalWorldGeometry, cameraPosition, cameraViewMatrix, output, uv, time, instanceIndex, hash, screenUV, renderOutput, pass, mrt, velocity, mx_noise_float, mx_fractal_noise_float, vertexColor, faceDirection, materialColor } = S;

// ---- random and noise on the CPU, shared with the height function ----
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const h2 = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * f * (f * (f * 6 - 15) + 10), b = g * g * g * (g * (g * 6 - 15) + 10), p = h2(i, j), q = h2(i + 1, j), r = h2(i, j + 1), s = h2(i + 1, j + 1); return p + (q - p) * a + (r - p) * b + (p - q - r + s) * a * b; };
const fbm = (x, y, o = 5) => { let v = 0, a = .5; for (let i = 0; i < o; i++) { v += a * noise(x, y); const t = x * 1.6 - y * 1.2; y = x * 1.2 + y * 1.6 + 7.3; x = t + 3.1; a *= .5; } return v; };
const ridge = (x, y, o = 5) => { let v = 0, a = .5, w = 1; for (let i = 0; i < o; i++) { let n = 1 - Math.abs(noise(x, y) * 2 - 1); n *= n * w; w = Math.min(1, n * 2); v += a * n; x = x * 2.03 + 11.7; y = y * 2.03 + 5.1; a *= .5; } return v; };

// ---- tiling detail texture: r height, g fine grain, ba slope ----
function detailTexture(size, seed, kind) {
  const R = rng(seed), G = 64, grid = Array.from({ length: 7 }, () => Float32Array.from({ length: G * G }, R)), hgt = new Float32Array(size * size);
  const at = (o, x, y, per) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), t = (p, q) => grid[o][(((q % per) + per) % per) * G % (G * G) + ((p % per) + per) % per % G]; return (t(i, j) * (1 - a) + t(i + 1, j) * a) * (1 - b) + (t(i, j + 1) * (1 - a) + t(i + 1, j + 1) * a) * b; };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size; let s = 0, a = .5;
    const wx = at(6, u * 4, v * 4, 4) * .22, wy = at(5, u * 4, v * 4, 4) * .22;
    for (let o = 0; o < 6; o++) { const per = 4 << o; if (per > 64) break; let n = at(o, (u + wx) * per, (v + wy) * per, per); if (kind === 'rock') n = 1 - Math.abs(n * 2 - 1); s += a * n; a *= .55; }
    hgt[y * size + x] = s;
  }
  const d = new Uint8Array(size * size * 4), w = i => (i + size) % size;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = y * size + x, k = size / 64, dx = (hgt[y * size + w(x + 1)] - hgt[y * size + w(x - 1)]) * k, dy = (hgt[w(y + 1) * size + x] - hgt[w(y - 1) * size + x]) * k; d.set([hgt[i] * 255, R() * 255, 127.5 + Math.max(-1, Math.min(1, dx)) * 127, 127.5 + Math.max(-1, Math.min(1, dy)) * 127], i * 4); }
  const t = new H.DataTexture(d, size, size); t.wrapS = t.wrapT = H.RepeatWrapping; t.magFilter = H.LinearFilter; t.minFilter = H.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

// ---- shared light and air ----
const U = {
  sun: uniform(new H.Vector3(-.5, .34, -.8).normalize()), sunCol: uniform(new H.Color('#ffc98a')), glow: uniform(1),
  deep: uniform(new H.Color('#032630')), mid: uniform(new H.Color('#0d6a78')), high: uniform(new H.Color('#122a66')),
  dens: uniform(.0105), fall: uniform(.045), base: uniform(0), wind: uniform(1), stars: uniform(1),
};
// Palettes. Call before or during a scene; remember to set the old one back.
const PRESETS = {
  wilds: { sun: [-.5, .34, -.8], sunCol: '#ffc98a', deep: '#032630', mid: '#0d6a78', high: '#122a66', dens: .0105, fall: .045, wind: 1, glow: 1, stars: 1 },
  desert: { sun: [-.62, .36, -.72], sunCol: '#ffc48c', deep: '#4a2c1c', mid: '#a87c58', high: '#1a5680', dens: .0026, fall: .03, wind: .6, glow: .5, stars: 0 },
  storm: { sun: [-.62, .3, -.72], sunCol: '#ff8a3c', deep: '#3a1408', mid: '#8a3c16', high: '#4a2010', dens: .03, fall: .012, wind: 3, glow: .8, stars: 0 },
  desertNight: { sun: [.4, .5, -.7], sunCol: '#8fb4ff', deep: '#060a18', mid: '#1a2448', high: '#050816', dens: .005, fall: .035, wind: .5, glow: 1.4, stars: 2 },
};
function preset(name, k = 1) { const p = PRESETS[name]; for (const key in p) { const u = U[key].value, v = p[key]; if (key === 'sun') u.lerp(new H.Vector3(...v).normalize(), k).normalize(); else if (typeof v === 'string') u.lerp(new H.Color(v), k); else U[key].value += (v - u) * k; } }
// Wind-blown dunes with sharp crests, gentle windward and steep lee sides.
// Key light, sky light and ground bounce that belong to each palette.
const LIGHTS = { wilds: [4.2, '#ffcf9a', 1.5, '#5fd0d8', '#153a30'], desert: [5.5, '#ffc890', 1.25, '#e8b48c', '#b4643a'], storm: [1.6, '#ff9a50', 1.5, '#d8703a', '#7a3416'], desertNight: [1.5, '#a8c4ff', .7, '#4a68b0', '#2a2438'] };
function lights(scene, name) { const l = LIGHTS[name], { sun, sky } = scene.userData; sun.intensity = l[0]; sun.color.set(l[1]); sky.intensity = l[2]; sky.color.set(l[3]); sky.groundColor.set(l[4]); }
const dune = (x, z) => { const w = (fbm(x * .006 + 3, z * .006 + 8, 3) - .45) * 60, a = (x * .8 + z * .6 + w) / 64, f = a - Math.floor(a), prof = f < .72 ? (f / .72) ** 1.5 : 1 - ((f - .72) / .28) ** .8, big = fbm(x * .004 + 21, z * .004 + 5, 3), a2 = (x * .95 - z * .3 + w * .7) / 21, g = a2 - Math.floor(a2), p2 = g < .75 ? g / .75 : 1 - (g - .75) / .25; return prof * (4 + 16 * Math.max(0, big - .28)) + p2 * p2 * 1.1 * (1 - prof * .5) + (big - .5) * 16; };

// ---- geology ----
// Builds a height map, then wears it down: rain droplets carve gullies and drop sediment, loose slopes slump.
// Returns h(x,z) in metres and a mask texture: r worn by water, g sediment, b shade in hollows, a hard rock.
function geology({ size = 2400, res = 720, seed = 1, base, drops = 150000, flat = [] }) {
  const n = res, cell = size / (n - 1), H0 = new Float32Array(n * n), hard = new Float32Array(n * n), flow = new Float32Array(n * n), sed = new Float32Array(n * n), R = rng(seed);
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) { const q = base(i * cell - size / 2, j * cell - size / 2); H0[k] = q[0]; hard[k] = q[1]; }
  const A = Float32Array.from(H0);
  for (let d = 0; d < drops; d++) {
    let x = R() * (n - 3) + 1, y = R() * (n - 3) + 1, dx = 0, dy = 0, v = 1, w = 1, s0 = 0;
    for (let t = 0; t < 44; t++) {
      const i = x | 0, j = y | 0, k = j * n + i, u = x - i, q = y - j, a = A[k], b = A[k + 1], c = A[k + n], e = A[k + n + 1], h = (a * (1 - u) + b * u) * (1 - q) + (c * (1 - u) + e * u) * q;
      const gx = (b - a) * (1 - q) + (e - c) * q, gy = (c - a) * (1 - u) + (e - b) * u; dx = dx * .12 - gx * .88; dy = dy * .12 - gy * .88; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      const X = x + dx, Y = y + dy; if (X < 1 || Y < 1 || X > n - 3 || Y > n - 3) break;
      const I = X | 0, J = Y | 0, K = J * n + I, U2 = X - I, Q = Y - J, h1 = (A[K] * (1 - U2) + A[K + 1] * U2) * (1 - Q) + (A[K + n] * (1 - U2) + A[K + n + 1] * U2) * Q, dh = h1 - h, cap = Math.max(-dh, .02) * v * w * 5; flow[k] += w;
      if (s0 > cap || dh > 0) { const g = dh > 0 ? Math.min(dh, s0) : (s0 - cap) * .25; s0 -= g; sed[k] += g; A[k] += g * (1 - u) * (1 - q); A[k + 1] += g * u * (1 - q); A[k + n] += g * (1 - u) * q; A[k + n + 1] += g * u * q; }
      else { const g = Math.min((cap - s0) * .28, -dh) * (1 - hard[k] * .86); s0 += g; A[k] -= g * (1 - u) * (1 - q); A[k + 1] -= g * u * (1 - q); A[k + n] -= g * (1 - u) * q; A[k + n + 1] -= g * u * q; }
      v = Math.sqrt(Math.max(.05, v * v - dh * 1.2)); w *= .975; x = X; y = Y;
    }
  }
  // loose ground cannot stand steeper than about 36 degrees
  for (let p = 0; p < 14; p++) for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const k = j * n + i; if (hard[k] > .5) continue; for (const o of [1, -1, n, -n]) { const e = A[k] - A[k + o] - cell * .72; if (e > 0) { A[k] -= e * .24; A[k + o] += e * .24; sed[k + o] += e * .24; } } }
  for (const f of flat) { const t0 = A[Math.round((f.z + size / 2) / cell) * n + Math.round((f.x + size / 2) / cell)], lv = f.y ?? t0; for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) { const r = Math.hypot(i * cell - size / 2 - f.x, j * cell - size / 2 - f.z); if (r < f.r * 1.8) { const t = Math.min(1, Math.max(0, (f.r * 1.8 - r) / (f.r * .8))), e = t * t * (3 - 2 * t); A[k] += (lv - A[k]) * e; } } }
  const soft = Float32Array.from(A); for (let p = 0; p < 10; p++) for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const k = j * n + i; soft[k] = (soft[k] * 2 + soft[k - 1] + soft[k + 1] + soft[k - n] + soft[k + n]) / 6; }
  const px = new Uint8Array(n * n * 4); for (let k = 0; k < n * n; k++) px.set([Math.min(255, Math.sqrt(flow[k]) * 26), Math.min(255, sed[k] * 130), Math.max(0, Math.min(255, 150 + (A[k] - soft[k]) * 34)), hard[k] * 255], k * 4);
  const tex = new H.DataTexture(px, n, n); tex.magFilter = H.LinearFilter; tex.minFilter = H.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true;
  const P = (i, j) => A[Math.max(0, Math.min(n - 1, j)) * n + Math.max(0, Math.min(n - 1, i))], cr = (a, b, c, d, t) => b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  const h = (x, z) => { const u = (x + size / 2) / cell, v = (z + size / 2) / cell, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, row = q => cr(P(i - 1, q), P(i, q), P(i + 1, q), P(i + 2, q), f); return cr(row(j - 1), row(j), row(j + 1), row(j + 2), g); };
  const mask = (x, z) => { const i = Math.max(0, Math.min(n - 1, Math.round((x + size / 2) / cell))), j = Math.max(0, Math.min(n - 1, Math.round((z + size / 2) / cell))), k = (j * n + i) * 4; return { flow: px[k] / 255, sand: px[k + 1] / 255, open: px[k + 2] / 255, hard: px[k + 3] / 255 }; };
  return { h, mask, tex, size, cell };
}
// Table mountains: hard and soft beds stacked, cliffs fluted into columns, rubble skirts, dunes drifted between.
function mesas(x, z, { amount = .5, tall = 95, open = () => 0 } = {}) {
  const wx = x + (fbm(x * .004 + 9, z * .004 + 2, 4) - .5) * 210, wz = z + (fbm(x * .004 + 30, z * .004 + 17, 4) - .5) * 210;
  let m = fbm(wx * .0026 + 4.1, wz * .0026 + 1.7, 4) + (ridge(x * .011, z * .011, 4) - .55) * .075 + (Math.abs(noise(x * .045 + 7, z * .045) * 2 - 1) - .5) * .018 - open(x, z); m = (m - (1.02 - amount)) / .17;
  const d = dune(x, z) * .8; if (m <= -.9) return [d, 0];
  const beds = [[-.9, 0], [-.22, .1], [-.02, .17], [.03, .36], [.13, .41], [.17, .58], [.3, .63], [.335, .83], [.5, .87], [.54, .965], [1.2, 1.04], [9, 1.3]]; let y = 0, steep = 0;
  for (let i = 1; i < beds.length; i++) if (m < beds[i][0]) { const a = beds[i - 1], b = beds[i], t = (m - a[0]) / (b[0] - a[0]); y = a[1] + (b[1] - a[1]) * t; steep = (b[1] - a[1]) / (b[0] - a[0]); break; }
  const k = tall * (.55 + .8 * noise(wx * .0016 + 50, wz * .0016 + 50)), rock = y * k + fbm(x * .07, z * .07, 3) * 2.2 * Math.min(1, y * 4), e = Math.max(0, Math.min(1, (y - .02) * 9));
  return [d * (1 - e) + (rock + 2) * e, Math.max(0, Math.min(1, (steep - .55) * 2)) * e];
}

// Light scattered towards the eye along a direction. The sky and the haze share it, so distance melts into sky.
const scatter = Fn(([dir, sunny]) => {
  const mu = clamp(dot(dir, U.sun), -1, 1).toVar(), up = dir.y.toVar();
  const c = mix(U.mid, U.deep, smoothstep(.02, -.5, up)).toVar();
  c.assign(mix(c, U.high, smoothstep(.0, .62, up)));
  c.addAssign(U.mid.mul(pow(float(1).sub(abs(up)).max(0), 7)).mul(.5));
  const halo = pow(mu.mul(.5).add(.5), 5).mul(.16).add(pow(mu.max(0), 14).mul(.5)).add(pow(mu.max(0), 220).mul(3));
  c.addAssign(U.sunCol.mul(halo).mul(sunny));
  return c;
});
const haze = Fn(([col, wp]) => {
  const v = wp.sub(cameraPosition).toVar(), d = length(v).toVar(), dir = v.div(d.max(.001)).toVar();
  const y0 = cameraPosition.y.sub(U.base), k = U.fall, dy = dir.y.mul(k).mul(d), thin = exp(y0.mul(k).negate());
  const amt = thin.mul(d).mul(mix(float(1), float(1).sub(exp(dy.negate())).div(mix(dy, float(1e-3), step(abs(dy), 1e-3))), step(1e-3, abs(dy)))).mul(U.dens).toVar();
  // drifting banks of thicker mist
  const bank = mx_noise_float(wp.mul(vec3(.02, .045, .02)).add(vec3(time.mul(.03), 0, time.mul(.018)))).mul(.35).add(1);
  const T = exp(amt.mul(bank).negate().mul(vec3(1.35, .82, .74)));
  return col.mul(T).add(scatter(dir, .45).mul(vec3(1).sub(T)));
});

let N1, N2;
// Triplanar detail. Returns (height, grain) and a bent normal.
const tri = (tex, p, n, s) => { const w = pow(abs(n), vec3(4)).toVar(), ww = w.div(w.x.add(w.y).add(w.z)).toVar(), a = texture(tex, p.zy.mul(s)), b = texture(tex, p.xz.mul(s)), c = texture(tex, p.xy.mul(s)), av = a.toVar(), bv = b.toVar(), cv = c.toVar(); return { h: av.x.mul(ww.x).add(bv.x.mul(ww.y)).add(cv.x.mul(ww.z)), g: av.y.mul(ww.x).add(bv.y.mul(ww.y)).add(cv.y.mul(ww.z)), n: vec3(0, av.w, av.z).mul(2).sub(vec3(0, 1, 1)).mul(ww.x).add(vec3(bv.z, 0, bv.w).mul(2).sub(vec3(1, 0, 1)).mul(ww.y)).add(vec3(cv.z, cv.w, 0).mul(2).sub(vec3(1, 1, 0)).mul(ww.z)) }; };
const bend = (d, k) => normalize(normalView.sub(cameraViewMatrix.mul(vec4(d.mul(k), 0)).xyz));

// Ground and rock: strata on steep faces, moss and soil on flats, wet hollows, glowing threads in the soil.
function desertMaterial(rock, land) {
  const m = new H.MeshStandardNodeMaterial(), p = positionWorld, n = normalWorldGeometry, up = n.y, W = (land ? texture(land.tex, p.xz.div(land.size).add(.5)) : vec4(.1, .2, .6, rock ? 1 : 0)).toVar();
  const a = tri(N1, p, n, .05), b = tri(N2, p, n, .23), c = tri(N1, p, n, 1.1), big = texture(N1, p.xz.mul(.006)).x.toVar(), far = smoothstep(90, 15, length(p.sub(cameraPosition))).toVar();
  const sand = smoothstep(.62, .8, up.add(a.h.sub(.5).mul(rock ? .5 : .25))).toVar();
  // ripples run across the wind and fade with distance
  const rp = p.x.mul(.8).add(p.z.mul(.6)).mul(13).add(a.h.mul(26)).add(b.h.mul(7)), rip = sin(rp).mul(.5).add(.5), rs = cos(rp).mul(far).mul(sand);
  // beds of different stone: a 1D noise along height, bent slightly by the land, with pale caps and dark iron seams
  const ly = p.y.add(a.h.sub(.5).mul(3.2)).add(big.sub(.5).mul(9)), bed = texture(N2, vec2(ly.mul(.021), float(.37))).x.toVar(), thinBed = texture(N1, vec2(ly.mul(.113), float(.71))).x.toVar(), crack = smoothstep(.1, 0, abs(b.h.sub(.44)));
  const streak = texture(N1, vec2(p.x.add(p.z).mul(.11), p.y.mul(.012))).x.toVar(); // desert varnish running down the faces
  const stone = mix(mix(vec3(.25, .075, .034), vec3(.53, .215, .09), smoothstep(.3, .58, bed)), vec3(.66, .45, .28), smoothstep(.56, .68, thinBed).mul(.7)).mul(mix(float(.5), float(1.1), smoothstep(.3, .52, streak))).mul(b.h.mul(.95).add(.42)).mul(c.h.mul(.65).add(.66)).mul(float(1).sub(crack.mul(.5)));
  const rubble = mix(vec3(.3, .125, .058), vec3(.56, .31, .165), c.h).mul(b.h.mul(.8).add(.5));
  const dust = mix(vec3(.5, .235, .095), vec3(.74, .44, .215), a.h.mul(.6).add(rip.mul(.22)).add(c.g.mul(.18))).mul(big.mul(.5).add(.72));
  const pan = smoothstep(.57, .66, big).mul(smoothstep(.95, .99, up)), plate = S.mx_worley_noise_float(p.xz.mul(.55)).toVar(), hard = mix(vec3(.34, .19, .11), vec3(.6, .4, .25), smoothstep(.02, .2, plate)).mul(c.h.mul(.5).add(.7));
  const loose = smoothstep(.1, .45, W.y).mul(float(1).sub(sand)).mul(.8), wash = smoothstep(.3, .75, W.x).mul(sand);
  const grnd = mix(mix(dust, hard, rock ? float(0) : pan), vec3(.68, .47, .3).mul(c.h.mul(.4).add(.72)), wash.mul(.7));
  m.colorNode = mix(mix(stone, rubble, loose), grnd, sand).mul(mix(float(.55), float(1.12), smoothstep(.25, .8, W.z)));
  const glint = step(.985, c.g).mul(far).mul(sand).mul(.5);
  m.roughnessNode = mix(float(.82).sub(c.h.mul(.25)), float(.9), sand).sub(glint);
  m.normalNode = bend(a.n.mul(.35).add(b.n.mul(float(1).sub(sand.mul(.75)))).add(vec3(0, thinBed.sub(.5).mul(float(1).sub(sand)).mul(1.1), 0)).add(c.n.mul(mix(float(.85), float(.28), sand))).add(vec3(rs.mul(.2), 0, rs.mul(.15)).mul(smoothstep(.35, .6, b.h.add(big.sub(.5))))), .85);
  return m;
}
function groundMaterial({ rock = false, desert = false, land = null } = {}) {
  if (desert) return desertMaterial(rock, land);
  const m = new H.MeshStandardNodeMaterial(), p = positionWorld, n = normalWorldGeometry;
  const a = tri(N1, p, n, .09), b = tri(N2, p, n, .31), c = tri(N1, p, n, 1.3), big = texture(N1, p.xz.mul(.011)).x.toVar(), up = n.y;
  const moss = smoothstep(.42, .66, up.add(a.h.sub(.5).mul(.9)).add(big.sub(.5).mul(.5))).mul(rock ? .95 : 1).toVar();
  const strata = sin(p.y.mul(2.1).add(a.h.mul(6)).add(big.mul(9))).mul(.5).add(.5);
  const stone = mix(vec3(.052, .068, .083), vec3(.17, .165, .16), b.h.mul(.75).add(strata.mul(.35))).mul(c.h.mul(.9).add(.55));
  const soil = mix(vec3(.028, .034, .03), vec3(.1, .078, .058), b.h).mul(c.h.add(.45));
  const green = mix(mix(vec3(.016, .085, .05), vec3(.06, .2, .07), c.h), mix(vec3(.11, .03, .1), vec3(.03, .15, .14), a.h), smoothstep(.45, .62, big)).mul(c.g.mul(.5).add(.75)).mul(b.h.add(.45));
  const patchy = smoothstep(.38, .6, b.h.add(big.sub(.5)).add(a.h.sub(.5)));
  m.colorNode = mix(stone, mix(soil, green, patchy), moss);
  const wet = rock ? float(0) : smoothstep(.45, .3, a.h.add(big.mul(.3)).sub(.12)).mul(moss).mul(smoothstep(.93, .985, up)).toVar();
  m.roughnessNode = mix(mix(float(.95), float(.62), c.h.mul(float(1).sub(moss))), float(.07), wet);
  m.normalNode = bend(a.n.mul(.5).add(b.n.mul(.9)).add(c.n.mul(.65)).mul(float(1).sub(wet.mul(.97))), rock ? .9 : .75);
  const vein = smoothstep(.035, 0, abs(texture(N2, p.xz.mul(.07)).x.sub(.5))).mul(smoothstep(.52, .68, big)).mul(moss);
  m.emissiveNode = vec3(.05, .75, .68).mul(vein).mul(sin(time.mul(.7).add(p.x.mul(.2)).add(p.z.mul(.13))).mul(.35).add(.65)).mul(U.glow).mul(.55);
  return m;
}

// Plants and creatures: vertex colour, per-vertex glow and sway, light bleeding through thin parts.
function lifeMaterial({ thin = 1, rough = .55, wave = 1, side = H.DoubleSide, pulse = 1 } = {}) {
  const m = new H.MeshStandardNodeMaterial({ side }), aux = attribute('aux', 'vec2'), base = attribute('color', 'vec3');
  const sway = aux.y.mul(wave).mul(U.wind), ph = positionWorld.x.mul(.13).add(positionWorld.z.mul(.17));
  m.positionNode = Fn(() => { const q = positionLocal.toVar(); const f = time.mul(1.1).add(q.x.mul(.15)).add(q.z.mul(.19)).add(float(instanceIndex).mul(.7)); q.x.addAssign(sin(f).add(sin(f.mul(2.3)).mul(.35)).mul(sway)); q.z.addAssign(cos(f.mul(.83)).mul(sway).mul(.8)); return q; })();
  const d = texture(N2, uv().mul(3)).toVar(), tone = hash(instanceIndex.add(7)).mul(.5).add(.75);
  const col = base.mul(d.x.mul(.9).add(.5)).mul(tone);
  m.colorNode = col; m.roughnessNode = float(rough).sub(d.x.mul(.2)); m.normalNode = bend(vec3(d.z.sub(.5), d.w.sub(.5), 0), .7);
  const V = normalize(cameraPosition.sub(positionWorld)), back = pow(clamp(dot(V.negate(), U.sun), 0, 1), 3).mul(1.6).add(.25);
  const beat = sin(time.mul(1.3).add(ph).add(hash(instanceIndex).mul(6.28))).mul(.3 * pulse).add(1 - .3 * pulse);
  const rim = pow(float(1).sub(abs(dot(normalWorld, V))), 3);
  m.emissiveNode = base.mul(U.sunCol).mul(back).mul(.5 * thin).add(base.mul(aux.x).mul(beat).mul(U.glow).mul(rim.mul(.6).add(.8)).mul(d.x.mul(.8).add(.6)));
  return m;
}

// ---- geometry kit ----
function paint(g, f) { g = g.index ? g : g; const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3), a = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const [r, gg, b, e = 0, s = 0] = f(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), g.attributes.uv?.getX(i), g.attributes.uv?.getY(i)); c.set([r, gg, b], i * 3); a.set([e, s], i * 2); } g.setAttribute('color', new H.BufferAttribute(c, 3)); g.setAttribute('aux', new H.BufferAttribute(a, 2)); return g; }
const merge = a => H.mergeGeometries(a.map(g => { const q = g.index ? g.toNonIndexed() : g; for (const k in q.attributes) if (!['position', 'normal', 'uv', 'color', 'aux'].includes(k)) q.deleteAttribute(k); return q; }));
const lin = hex => { const c = new H.Color(hex); return [c.r, c.g, c.b]; }, lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
function tube(pts, r, seg = 24, rad = 10) { const c = new H.CatmullRomCurve3(pts.map(p => new H.Vector3(...p))), g = new H.TubeGeometry(c, seg, 1, rad), p = g.attributes.position, n = g.attributes.normal, v = new H.Vector3(); for (let i = 0; i <= seg; i++) { c.getPointAt(i / seg, v); const k = r(i / seg); for (let j = 0; j <= rad; j++) { const q = i * (rad + 1) + j; p.setXYZ(q, v.x + n.getX(q) * k, v.y + n.getY(q) * k, v.z + n.getZ(q) * k); } } return g; }
function warp(g, k, s, seed = 0) { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = (fbm(x * s + seed + 9, y * s + z * s * .7 + 4, 4) - .47) * k * 2; p.setXYZ(i, x + n.getX(i) * d, y + n.getY(i) * d, z + n.getZ(i) * d); } g.computeVertexNormals(); return g; }

function bigCap(seed, cap = '#7a2f6d', under = '#39f0d8', stem = '#c9b6a8') {
  const R = rng(seed), lean = (R() - .5) * 3, hgt = 11, C = lin(cap), D = lin(under), Sm = lin(stem), out = [];
  const st = paint(tube([[0, -1, 0], [lean * .2, 3, .2], [lean * .9, 7, -.3], [lean, hgt, 0]], t => .95 - .5 * t + .5 * Math.pow(1 - t, 6) + .25 * Math.pow(t, 8), 40, 20), (x, y, z) => [...lerp(lerp(Sm, [.1, .2, .2], .3), lin('#2a6f74'), Math.max(0, 1 - y / 5)), .05 + .25 * Math.max(0, (y - 7) / 4), 0]);
  const prof = []; for (let i = 0; i <= 26; i++) { const t = i / 26; prof.push(new H.Vector2(.01 + 5.2 * Math.sin(t * Math.PI / 2), 2.3 * Math.cos(t * Math.PI / 2) ** .8 - .5 * t * t)); }
  for (let i = 1; i <= 14; i++) { const t = i / 14; prof.push(new H.Vector2(5.2 - 4.75 * t, -.5 + .15 * Math.sin(t * 9) + 1.35 * Math.sin(t * 1.5))); }
  let c = new H.LatheGeometry(prof.reverse(), 96); { const p = c.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z), a = Math.atan2(z, x), e = (r / 5.2) ** 3; p.setXYZ(i, x * (1 + .06 * Math.sin(a * 3 + seed) * e), y + e * (.35 * Math.sin(a * 5 + seed) + .22 * Math.sin(a * 11)) + (fbm(x * .7 + 9, z * .7 + 9, 3) - .45) * .5, z * (1 + .05 * Math.cos(a * 4) * e)); } c.computeVertexNormals(); }
  c = paint(c, (x, y, z, nx, ny) => { const r = Math.hypot(x, z) / 5.2, a = Math.atan2(z, x); if (ny < .05) { const gill = Math.abs(Math.sin(a * 46)); return [...lerp(lerp(D, [0, .05, .08], .55), D, gill), (.35 + 1.1 * gill * (1 - r * .6)), 0]; } const spot = noise(x * 1.1 + 40, z * 1.1 + 40) > .68 ? 1 : 0; return [...lerp(lerp(C, lin('#2a1440'), r * .7), D, spot * .8), spot * 1.1 + .45 * r ** 10, 0]; });
  c.translate(lean, hgt - .9, 0); out.push(st, c);
  for (let i = 0; i < 26; i++) { const a = R() * 6.28, r = 1.6 + R() * 3.1, l = 1 + R() * 3.4, x = lean + Math.cos(a) * r, z = Math.sin(a) * r, y = hgt - .9; out.push(paint(tube([[x, y, z], [x + .1, y - l * .5, z], [x, y - l, z]], t => .022 + .07 * t ** 9, 10, 5), (X, Y) => { const t = (y - Y) / l; return [...D, .3 + 2.2 * t ** 8, .05 * t]; })); }
  return merge(out);
}
function bulbReed(seed, tip = '#ff5fa8', stalk = '#1d6b57') {
  const R = rng(seed), out = [], A = lin(stalk), B = lin(tip);
  for (let i = 0; i < 9; i++) { const a = R() * 6.28, l = 1.2 + R() * 2.3, o = .2 + R() * .7, x = Math.cos(a) * o * .5, z = Math.sin(a) * o * .5, X = Math.cos(a) * o * 1.9, Z = Math.sin(a) * o * 1.9; out.push(paint(tube([[x, -.2, z], [x * 1.2, l * .5, z * 1.2], [X, l, Z]], t => .045 * (1.2 - t), 14, 6), (px, py) => [...A, .05, .07 * (py / l) ** 2])); const k = .07 + R() * .07, pod = new H.LatheGeometry([[.01, -1.3], [.45, -1.1], [.95, -.3], [.8, .5], [.35, 1.2], [.01, 1.9]].map(q => new H.Vector2(q[0] * k, q[1] * k)).reduce((v, q, i, arr) => v.concat(i ? [arr[i - 1].clone().lerp(q, .5), q] : [q]), []), 20).translate(X, l + k, Z);
    out.push(paint(pod, (px, py, pz) => { const a = Math.atan2(pz - Z, px - X), rib = Math.abs(Math.sin(a * 4)) ** .6, t = Math.max(0, Math.min(1, (py - l + k * .3) / (k * 3.2))); return [...lerp(lerp(A, B, .35 + .65 * rib), [1, .85, .65], t * .5), (.15 + 1.5 * rib) * (.25 + 1.1 * t), .07]; }));
    for (let w = 0; w < 4; w++) { const q = w * 1.57 + R(); out.push(paint(tube([[X, l + k * 2.6, Z], [X + Math.cos(q) * k, l + k * 4, Z + Math.sin(q) * k], [X + Math.cos(q) * k * 2.4, l + k * 4.3, Z + Math.sin(q) * k * 2.4]], t => .004 + .012 * t ** 6, 8, 4), (x, y) => [...B, .5 + 2 * Math.max(0, (y - l) / k - 3.6), .08])); } }
  return merge(out);
}
function fern(seed, a = '#0f6b55', b = '#5fd68a') {
  const R = rng(seed), out = [], A = lin(a), B = lin(b);
  for (let f = 0; f < 11; f++) { const an = f / 11 * 6.28 + R() * .4, len = 1.5 + R() * 1.1, pos = [], nor = [], uvs = [], col = [], aux = [], dir = [Math.cos(an), Math.sin(an)], lift = .9 + R() * .6; const at = t => [dir[0] * len * t, lift * Math.sin(t * 2.3) * (1 - t * .25), dir[1] * len * t];
    for (let i = 1; i < 22; i++) for (const s of [-1, 1]) { const t = i / 22, p = at(t), q = at(t + .045), w = .46 * Math.sin(Math.min(1, t * 1.25 + .12) * Math.PI) ** .8 + .03, tipx = p[0] - dir[1] * w * s + dir[0] * .16, tipz = p[2] + dir[0] * w * s + dir[1] * .16, tri = [p, q, [tipx, p[1] - .1 * w * 2, tipz]]; if (s < 0) tri.reverse(); for (const v of tri) { pos.push(...v); nor.push(dir[0] * .2, .95, dir[1] * .2); uvs.push(v[0], v[2]); const k = v === tri[s < 0 ? 0 : 2] ? 1 : 0; col.push(...lerp(A, B, t * .6 + k * .4)); aux.push(k * .35 * t, t * t * .06); } }
    const g = new H.BufferGeometry(); for (const [k, v, n] of [['position', pos, 3], ['normal', nor, 3], ['uv', uvs, 2], ['color', col, 3], ['aux', aux, 2]]) g.setAttribute(k, new H.Float32BufferAttribute(v, n)); out.push(g); }
  return merge(out);
}
function grassTuft(seed, a = '#0b4a3c', b = '#4fd0a0') {
  const R = rng(seed), pos = [], nor = [], uvs = [], col = [], aux = [], A = lin(a), B = lin(b);
  for (let i = 0; i < 9; i++) { const an = R() * 6.28, x = (R() - .5) * .5, z = (R() - .5) * .5, l = .28 + R() * .5, w = .018 + R() * .014, bx = Math.cos(an) * l * .45, bz = Math.sin(an) * l * .45, sx = -Math.sin(an) * w, sz = Math.cos(an) * w, P = (t, s) => [x + bx * t * t + sx * s * (1 - t), l * t * (1 - t * .15), z + bz * t * t + sz * s * (1 - t)];
    for (let k = 0; k < 4; k++) { const t = k / 4, u = (k + 1) / 4, quad = k < 3 ? [[t, -1], [t, 1], [u, 1], [t, -1], [u, 1], [u, -1]] : [[t, -1], [t, 1], [1, 0]]; for (const [q, s] of quad) { pos.push(...P(q, s)); nor.push(Math.cos(an) * .3, .9, Math.sin(an) * .3); uvs.push(s, q); col.push(...lerp(A, B, q)); aux.push(q ** 4 * .5, q * q * .09); } } }
  const g = new H.BufferGeometry(); for (const [k, v, n] of [['position', pos, 3], ['normal', nor, 3], ['uv', uvs, 2], ['color', col, 3], ['aux', aux, 2]]) g.setAttribute(k, new H.Float32BufferAttribute(v, n)); return g;
}
function shelf(seed, a = '#d8693a', b = '#ffd28a') { const out = [], R = rng(seed), A = lin(a), B = lin(b); for (let i = 0; i < 7; i++) { const s = .25 + R() * .5, g = warp(new H.SphereGeometry(s, 28, 14, 0, Math.PI * 2, 0, Math.PI / 1.9).scale(1, .32, 1), .05, 4, i); g.translate((R() - .5) * 1.1, i * .22, .1 + R() * .25); out.push(paint(g, (x, y, z, nx, ny) => [...lerp(A, B, ny < 0 ? 1 : .2), ny < .1 ? .9 : .05, 0])); } return merge(out); }
function jelly(a = '#3fd6ff', b = '#c46bff') {
  const A = lin(a), B = lin(b), out = [], prof = []; for (let i = 0; i <= 20; i++) { const t = i / 20; prof.push(new H.Vector2(.01 + 1.5 * Math.sin(t * 1.75), 1.25 * Math.cos(t * 1.75))); }
  out.push(paint(new H.LatheGeometry(prof.reverse(), 56), (x, y, z) => { const an = Math.atan2(z, x), rib = Math.abs(Math.sin(an * 8)) ** 8; return [...lerp(A, B, Math.max(0, .5 - y * .5)), .25 + rib * 1.2 + (y < 0 ? .5 : 0), .05]; }));
  out.push(paint(warp(new H.SphereGeometry(.55, 24, 16), .25, 3).translate(0, .35, 0), () => [...lerp(B, [1, .8, .9], .3), 1.8, .03]));
  for (let i = 0; i < 18; i++) { const an = i / 18 * 6.28, r = i % 3 ? 1.35 : .5, l = i % 3 ? 3.2 + i % 4 : 4.5, w = i % 3 ? .03 : .11; out.push(paint(tube([[Math.cos(an) * r, -.2, Math.sin(an) * r], [Math.cos(an) * r * .8, -l * .4, Math.sin(an) * r * .8], [Math.cos(an + .6) * r * .9, -l, Math.sin(an + .6) * r * .9]], t => w * (1 - t * .8), 18, 5), (x, y) => { const t = -y / l; return [...lerp(B, A, t), .5 + .8 * t, .5 * t * t]; })); }
  return merge(out);
}
function boulder(seed) { const g = H.mergeVertices(new H.IcosahedronGeometry(1, 24).deleteAttribute('uv').deleteAttribute('normal')); g.computeVertexNormals(); warp(g, .75, .9, seed * 13); warp(g, .16, 3.1, seed * 7); g.scale(1, .78, 1); g.setAttribute('uv', new H.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; }

// ---- building blocks for a scene ----
const place = (geo, mat, list, { cast = true, receive = true } = {}) => { const m = new H.InstancedMesh(geo, mat, list.length), o = new H.Object3D(); list.forEach((q, i) => { o.position.set(q.x, q.y, q.z); o.rotation.set(q.rx || 0, q.r || 0, q.rz || 0); typeof q.s === 'number' ? o.scale.setScalar(q.s) : o.scale.set(...q.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = cast; m.receiveShadow = receive; m.computeBoundingSphere(); return m; };
function terrain(height, size, seg, cx = 0, cz = 0, mat = null) { const g = new H.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2).translate(cx, 0, cz), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i))); g.computeVertexNormals(); const m = new H.Mesh(g, mat || groundMaterial()); m.receiveShadow = m.castShadow = true; return m; }
function spores(n = 1400, box = 46) { // soft drifting motes that wrap around the camera
  const m = veil(new H.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: H.AdditiveBlending })), i = float(instanceIndex), r = vec3(hash(i), hash(i.add(91)), hash(i.add(713))), b = float(box);
  const q = r.mul(b).add(vec3(sin(time.mul(.21).add(r.y.mul(40))).mul(1.6), time.mul(.22).mul(r.x.add(.4)), cos(time.mul(.17).add(r.z.mul(50))).mul(1.6)));
  m.positionNode = fract(q.sub(cameraPosition).div(b)).sub(.5).mul(b).add(cameraPosition); m.scaleNode = hash(i.add(33)).mul(.045).add(.014);
  const d = length(uv().sub(.5)).mul(2); m.colorNode = mix(vec3(.3, 1, .85), vec3(1, .7, .4), step(.72, r.z)).mul(sin(time.mul(1.7).add(r.x.mul(60))).mul(.4).add(.6)).mul(1.5); m.opacityNode = smoothstep(1, .1, d).mul(.75);
  const s = new H.Sprite(m); s.count = n; s.frustumCulled = false; return s;
}
function skyNode() {
  return Fn(() => { const d = normalize(normalWorldGeometry).toVar(), c = scatter(d, 1).toVar(), up = d.y.max(.02);
    const p = d.xz.div(up.add(.18)).toVar(), w = mx_fractal_noise_float(vec3(p.mul(1.1).add(time.mul(.006)), time.mul(.01)), 5, 2, .5).toVar(), cl = smoothstep(-.05, .5, w).mul(smoothstep(.02, .3, d.y));
    const lit = pow(clamp(dot(d, U.sun).mul(.5).add(.5), 0, 1), 4); c.assign(mix(c, mix(U.high.mul(.7).add(U.mid.mul(.3)), U.sunCol.mul(1.3), lit), cl.mul(.75)));
    const st = step(.9975, hash(floor(d.mul(210)).dot(vec3(1, 157, 113)))).mul(smoothstep(.15, .6, d.y)).mul(float(1).sub(cl)); c.addAssign(vec3(.7, .85, 1).mul(st).mul(.8).mul(U.stars));
    const au = pow(clamp(mx_noise_float(vec3(p.x.mul(2.2).add(w), p.y.mul(.5), time.mul(.05))).mul(1.4), 0, 1), 2).mul(smoothstep(.12, .5, d.y)); c.addAssign(vec3(.05, .55, .42).mul(au).mul(.7).mul(U.stars)); return vec4(c, 1); })();
}

// ---- renderer and film chain ----
async function init(canvas, o = {}) {
  const r = new H.WebGPURenderer({ canvas, antialias: false, powerPreference: 'high-performance', ...o }); await r.init();
  r.shadowMap.enabled = true; r.toneMapping = H.ACESFilmicToneMapping; r.toneMappingExposure = 1.12; return r;
}
function prepare() { N1 ||= detailTexture(512, 11, 'soil'); N2 ||= detailTexture(512, 29, 'rock'); }
function makeScene() {
  prepare(); const s = new H.Scene(); s.backgroundNode = skyNode(); s.fogNode = vec4(haze(output.rgb, positionWorld), output.a);
  const sun = new H.DirectionalLight('#ffcf9a', 4.2); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 260 }); sun.shadow.bias = -.0005; sun.shadow.normalBias = .06; sun.shadow.radius = 2.5;
  const sky = new H.HemisphereLight('#5fd0d8', '#153a30', 1.5); s.add(sun, sun.target, sky); s.userData = { sun, sky };
  s.userData.follow = p => { sun.target.position.copy(p); sun.position.copy(p).addScaledVector(U.sun.value, 120); }; s.userData.follow(new H.Vector3()); return s;
}
// See-through things must not write into the normal and motion buffers, or occlusion draws their square outline.
const veil = m => { m.mrtNode = mrt({ normal: vec4(0), velocity: vec4(0) }); return m; };
// Dry plants: thorn scrub and bleached grass.
function scrub(seed) { const R = rng(seed), out = [], A = lin('#3a2616'), B = lin('#a8875a'), C = lin('#7d8450'); for (let i = 0; i < 26; i++) { const a = R() * 6.28, l = .45 + R() * .75, t = .25 + R() * .9, x = Math.cos(a), z = Math.sin(a), P = k => [x * l * t * k, l * k * (1.1 - k * .25) + (R() - .5) * .06, z * l * t * k]; const pts = [[0, -.1, 0], P(.35), P(.7), P(1)]; out.push(paint(tube(pts, k => .02 * (1.15 - k), 7, 4), (px, py) => [...lerp(A, B, Math.min(1, py / l)), 0, .02 * py])); for (let j = 0; j < 5; j++) { const q = pts[1 + (R() * 3 | 0)], g = new H.SphereGeometry(.05 + R() * .05, 5, 4).scale(1, .5, 1.6).translate(q[0] + (R() - .5) * .18, q[1] + R() * .12, q[2] + (R() - .5) * .18); out.push(paint(g, () => [...lerp(C, B, R() * .6), 0, .03])); } } return merge(out); }
function pebble(seed) { const g = H.mergeVertices(new H.IcosahedronGeometry(1, 5).deleteAttribute('uv').deleteAttribute('normal')); g.computeVertexNormals(); warp(g, .8, 1.3, seed * 5); g.scale(1, .55, .8); g.setAttribute('uv', new H.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; }
// Sheets of sand streaming low over the ground, around the camera.
function sandDrift(n = 500, box = 70) {
  const m = veil(new H.SpriteNodeMaterial({ transparent: true, depthWrite: false })), i = float(instanceIndex), r = vec3(hash(i), hash(i.add(91)), hash(i.add(713))), b = vec3(box, 5, box);
  const q = r.mul(b).add(vec3(time.mul(5).mul(r.x.mul(.6).add(.7)), sin(time.add(r.y.mul(30))).mul(.5), time.mul(3.6).mul(r.z.mul(.6).add(.7))).mul(U.wind));
  const w = fract(q.sub(vec3(cameraPosition.x, 0, cameraPosition.z)).div(b)).sub(vec3(.5, 0, .5)).mul(b); m.positionNode = vec3(w.x.add(cameraPosition.x), w.y.add(cameraPosition.y.sub(2.6)), w.z.add(cameraPosition.z));
  m.scaleNode = vec2(3.4, .7).mul(hash(i.add(33)).add(.6)); const d = length(uv().sub(.5)).mul(2); m.colorNode = mix(U.mid, U.sunCol, .45); m.opacityNode = smoothstep(1, .1, d).mul(texture(N1, uv().mul(vec2(.5, .2)).add(r.xy)).x).mul(.16).mul(U.wind).mul(smoothstep(.5, .3, length(w.xz).div(box))).min(.5);
  const s = new H.Sprite(m); s.count = n; s.frustumCulled = false; return s;
}
// quality 2: ambient occlusion, sun shafts, temporal anti-aliasing, lens; 1: no occlusion; 0: bloom only
function film(r, scene, cam, { quality = 2, shafts = .55 } = {}) {
  const P = new H.RenderPipeline(r), sp = pass(scene, cam), F = TSLFX; let depth;
  const M = mrt(quality ? { output, normal: S.packNormalToRGB(normalView), velocity } : { output }); if (quality) { const b = new H.BlendMode(H.NormalBlending); M.setBlendMode('normal', b); M.setBlendMode('velocity', b); } sp.setMRT(M); const beauty = sp.getTextureNode('output'); depth = sp.getTextureNode('depth'); let c = beauty;
  if (quality > 1) { const nm = S.sample(u => S.unpackRGBToNormal(sp.getTextureNode('normal').sample(u))), g = F.ao(depth, nm, cam); g.resolutionScale = .5; g.radius.value = .9; g.scale.value = 1.25; const a = F.denoise(g.getTextureNode(), depth, nm, cam); c = vec4(c.rgb.mul(mix(vec3(.1, .2, .24), vec3(1), a.r)), c.a); }
  if (quality && shafts) { const gr = F.godrays(depth, cam, scene.userData.sun); gr.density.value = shafts; gr.maxDensity.value = .55; gr.distanceAttenuation.value = 1.6; const bl = F.bilateralBlur(gr.getTextureNode()); c = vec4(c.rgb.add(U.sunCol.mul(bl.r).mul(.17)), c.a); }
  if (quality) c = F.traa(c, depth, sp.getTextureNode('velocity'), cam);
  const b = F.bloom(c, .42, .7, .85); c = c.add(b);
  const grade = Fn(() => { const k = screenUV.sub(.5), v = float(1).sub(dot(k, k).mul(.95)); let x = renderOutput(vec4(c.rgb.mul(v), 1)).rgb.toVar(); const l = dot(x, vec3(.21, .72, .07)); x = mix(vec3(l), x, 1.14); x = mix(x, x.mul(x).mul(vec3(3).sub(x.mul(2))), .28); x = x.add(mix(vec3(-.008, .008, .018), vec3(.016, .004, -.012), l)); return vec4(x.add(hash(screenUV.x.mul(7919).add(screenUV.y.mul(104729)).add(time)).sub(.5).mul(.018)), 1); })();
  P.outputColorTransform = false; P.outputNode = grade; P.pass = sp; return P;
}
return { U, preset, lights, PRESETS, dune, rng, noise, fbm, ridge, init, prepare, makeScene, film, scatter, haze, groundMaterial, lifeMaterial, terrain, place, spores, bigCap, bulbReed, fern, grassTuft, shelf, jelly, boulder, geology, mesas, scrub, pebble, sandDrift, veil, paint, merge, tube, warp, lin, lerp, tri, bend, tex: () => [N1, N2] };
})();

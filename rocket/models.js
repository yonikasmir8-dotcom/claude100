// Everything you can see: materials, rocket parts, sky, launch site, shed, landmarks and vehicles. All procedural.
// Materials and textures are memoised and marked userData.shared: dispose geometries when a model goes, never these.
const T = THREE;
const MEMO = new Map(), memo = (k, f) => { if (!MEMO.has(k)) MEMO.set(k, f()); return MEMO.get(k); };
const keyOf = o => Object.entries(o).map(([k, v]) => k + ':' + (v?.uuid || v)).join();
const shared = m => { m.userData.shared = true; return m; };
const mat = (color, o = {}) => memo('m' + color + keyOf(o), () => shared(new T.MeshStandardMaterial({ color, roughness: .6, metalness: .05, ...o })));
const metal = (color, o) => mat(color, { metalness: .75, roughness: .42, envMapIntensity: .6, ...o });
const glow = (color, k = 1.5) => mat(color, { emissive: color, emissiveIntensity: k * 1.6, roughness: .4 });
const glass = (color, o = {}) => memo('g' + color + keyOf(o), () => shared(new T.MeshPhysicalMaterial({ color, transparent: true, opacity: .32, roughness: .06, clearcoat: 1, envMapIntensity: 1.8, side: T.DoubleSide, depthWrite: false, ...o })));
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
const cyl = (r1, r2, h, m, y = 0, x = 0, z = 0) => mesh(new T.CylinderGeometry(r1, r2, h, 40), m, x, y, z);
const ball = (r, m, x = 0, y = 0, z = 0) => mesh(new T.SphereGeometry(r, 32, 22), m, x, y, z);
const box = (w, h, d, m, x = 0, y = 0, z = 0) => mesh(new T.BoxGeometry(w, h, d), m, x, y, z);
const ring = (r, t, m, y = 0) => { const o = mesh(new T.TorusGeometry(r, t, 12, 56), m, 0, y); o.rotation.x = Math.PI / 2; return o; };
// profiles may be written top-down or bottom-up; the lathe needs bottom-up or the surface is inside out
const upward = v => v[0].y > v[v.length - 1].y ? v.reverse() : v;
const spin = (pts, m, y = 0) => mesh(new T.LatheGeometry(upward(pts.map(p => new T.Vector2(...p))), 56), m, 0, y);
// like spin, but the profile is a smooth curve through the points
const turn = (pts, m, y = 0, n = 60) => mesh(new T.LatheGeometry(upward(new T.SplineCurve(pts.map(p => new T.Vector2(...p))).getPoints(n).map(v => v.set(Math.max(.001, v.x), v.y))), 56), m, 0, y);
const grp = (...o) => { const g = new T.Group(); g.add(...o); return g; };
const at = (o, x, y, z, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
const canvasTex = (w, h, draw, color = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); if (color) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const around = (n, r, make) => Array.from({ length: n }, (_, i) => { const g = new T.Group(), o = make(i); o.position.x += r; g.add(o); g.rotation.y = i / n * Math.PI * 2; return g; });
const scaled = (pts, r, l) => pts.map(([a, b]) => [a * r, b * l]);

// Merges the plain meshes of a finished model by material, to save draw calls. Groups in `keep` (moving parts) stay as they are.
function bake(root, keep = []) {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), sets = new Map();
  const walk = o => { if (keep.includes(o)) return; for (const c of [...o.children]) walk(c); if (o !== root && o.isMesh && !o.isInstancedMesh && !o.children.length && o.visible && o.geometry.attributes.uv && !o.geometry.attributes.color && !o.material.isShaderMaterial) { const k = o.material.uuid + o.castShadow + o.receiveShadow; (sets.get(k) || sets.set(k, []).get(k)).push(o); } };
  walk(root);
  for (const list of sets.values()) if (list.length > 1) {
    const pos = [], nor = [], uv = [], idx = [], v = new T.Vector3(), nm = new T.Matrix3(), M = new T.Matrix4();
    for (const o of list) { const g = o.geometry, p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv, base = pos.length / 3; M.multiplyMatrices(inv, o.matrixWorld); nm.getNormalMatrix(M);
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); uv.push(t.getX(i), t.getY(i)); }
      if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i)); else for (let i = 0; i < p.count; i++) idx.push(base + i);
      o.removeFromParent(); g.dispose(); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const o = new T.Mesh(g, list[0].material); o.castShadow = list[0].castShadow; o.receiveShadow = list[0].receiveShadow; root.add(o);
  }
  return root;
}

// Many struts in one draw call. list: [ax,ay,az, bx,by,bz, radius]
function beams(list, m, sides = 6) {
  const o = new T.InstancedMesh(new T.CylinderGeometry(1, 1, 1, sides), m, list.length), a = new T.Vector3(), b = new T.Vector3(), up = new T.Vector3(0, 1, 0), q = new T.Quaternion(), M4 = new T.Matrix4();
  list.forEach((l, i) => { a.set(l[0], l[1], l[2]); b.set(l[3], l[4], l[5]); const mid = a.clone().add(b).multiplyScalar(.5), d = b.sub(a), len = d.length(); o.setMatrixAt(i, M4.compose(mid, q.setFromUnitVectors(up, d.divideScalar(len || 1)), new T.Vector3(l[6], len, l[6]))); });
  o.castShadow = o.receiveShadow = true; return o;
}
// Copies of one geometry. list: [x,y,z, sx,sy,sz, rx,ry,rz, color?]
function copies(geo, m, list) {
  const o = new T.InstancedMesh(geo, m, list.length), d = new T.Object3D(), c = new T.Color();
  list.forEach((l, i) => { d.position.set(l[0], l[1], l[2]); d.scale.set(l[3], l[4], l[5]); d.rotation.set(l[6] || 0, l[7] || 0, l[8] || 0); d.updateMatrix(); o.setMatrixAt(i, d.matrix); if (l[9]) o.setColorAt(i, c.set(l[9])); });
  o.castShadow = o.receiveShadow = true; return o;
}
// A sagging cable through points
const cable = (pts, r, m) => mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), 20, r, 6), m);

// ---- Hull skins: panel seams, rivets, grime and stencils, with matching bump and roughness ----
function hull(base, { text = '', stripe = '', sy = .1, check = false, cols = 8, rows = 4, dirt = 1, metalness = .35, rough = .5, font = 74, foil = false } = {}) {
  return memo('h' + [base, text, stripe, sy, check, cols, rows, dirt, metalness, rough, font, foil], () => {
    const W = 1024, H = 512, R = rng(base.length * 77 + cols * 13 + rows * 7 + text.length * 31 + (stripe ? 5 : 0));
    const seams = (c, col, wide) => { c.strokeStyle = col; c.lineWidth = wide; for (let j = 0; j <= rows; j++) { c.beginPath(); c.moveTo(0, j * H / rows); c.lineTo(W, j * H / rows); c.stroke(); } for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const x = (i + (j % 2) / 2) * W / cols; c.beginPath(); c.moveTo(x, j * H / rows); c.lineTo(x, (j + 1) * H / rows); c.stroke(); } };
    const rivets = (c, col) => { c.fillStyle = col; for (let j = 0; j <= rows; j++) for (let x = 8; x < W; x += 21) for (const s of [-9, 9]) { c.beginPath(); c.arc(x, j * H / rows + s, 2.3, 0, 7); c.fill(); } };
    const crumple = (c, n, a, b, k) => { for (let i = 0; i < n; i++) { c.fillStyle = `rgba(${R() < .5 ? a : b},${R() * k})`; const x = R() * W, y = R() * H; c.beginPath(); c.moveTo(x, y); c.lineTo(x + R() * 70 - 35, y + R() * 60 - 30); c.lineTo(x + R() * 70 - 35, y + R() * 60 - 30); c.fill(); } };
    const map = canvasTex(W, H, c => {
      c.fillStyle = base; c.fillRect(0, 0, W, H);
      if (check) { c.fillStyle = '#20262b'; for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) c.fillRect((i * 2 + j) * W / 8, j * H / 2, W / 8, H / 2); }
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { c.fillStyle = R() < .5 ? `rgba(0,0,0,${R() * .09})` : `rgba(255,255,255,${R() * .1})`; c.fillRect((i + (j % 2) / 2) * W / cols, j * H / rows, W / cols, H / rows); }
      if (foil) crumple(c, 500, '255,240,190', '90,50,10', .3);
      if (stripe) { c.fillStyle = stripe; c.fillRect(0, H * sy, W, H * .13); c.fillRect(0, H * (sy + .16), W, H * .025); }
      if (text) { c.fillStyle = check ? '#d8352a' : '#1d2529'; c.globalAlpha = .88; c.font = `700 ${font}px "Barlow Condensed","Arial Narrow",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; for (const x of [.25, .75]) c.fillText(text, W * x, H * .6, W * .27); c.globalAlpha = 1; c.font = '600 17px "Barlow Condensed",sans-serif'; for (const x of [.06, .44, .58, .93]) c.fillText('NO STEP', W * x, H * .87); }
      seams(c, 'rgba(10,14,16,.55)', 2); rivets(c, 'rgba(10,14,16,.38)');
      // streaks run down from the seams, soot gathers at the bottom
      for (let i = 0; i < 90 * dirt; i++) { const x = R() * W, y = Math.floor(R() * rows) * H / rows, l = 20 + R() * 120, g = c.createLinearGradient(0, y, 0, y + l), a = R() * .3; g.addColorStop(0, `rgba(${R() < .5 ? '84,46,22' : '28,24,20'},${a})`); g.addColorStop(1, 'rgba(60,40,24,0)'); c.fillStyle = g; c.fillRect(x, y, 2 + R() * 9, l); }
      for (let i = 0; i < 140 * dirt; i++) { c.fillStyle = `rgba(${R() < .6 ? '255,255,255' : '60,36,20'},${R() * .22})`; c.fillRect(R() * W, R() * H, 1 + R() * 26, 1 + R() * 2); }
      const s = c.createLinearGradient(0, H * .7, 0, H); s.addColorStop(0, 'rgba(24,18,14,0)'); s.addColorStop(1, `rgba(24,18,14,${Math.min(.6, .34 * dirt)})`); c.fillStyle = s; c.fillRect(0, 0, W, H);
    });
    const bump = canvasTex(W, H, c => { c.fillStyle = '#888'; c.fillRect(0, 0, W, H); if (foil) crumple(c, 700, '255,255,255', '0,0,0', .5); seams(c, '#222', 4); rivets(c, '#fff'); }, false);
    return shared(new T.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 2, roughnessMap: wear(), roughness: rough * 1.5, metalness, envMapIntensity: .7 }));
  });
}
const wear = () => memo('wear', () => { const t = canvasTex(512, 512, c => { const R = rng(4); c.fillStyle = '#b4b4b4'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 260; i++) { const v = R() * 255 | 0; c.fillStyle = `rgba(${v},${v},${v},.16)`; c.beginPath(); c.ellipse(R() * 512, R() * 512, 6 + R() * 60, 4 + R() * 30, R() * 3, 0, 7); c.fill(); } c.strokeStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 160; i++) { const x = R() * 512, y = R() * 512; c.beginPath(); c.moveTo(x, y); c.lineTo(x + R() * 70 - 35, y + R() * 20 - 10); c.stroke(); } }, false); t.wrapS = t.wrapT = T.RepeatWrapping; return t; });
const worn = (color, o = {}) => mat(color, { roughnessMap: wear(), bumpMap: wear(), bumpScale: .6, roughness: .85, ...o });
const foil = () => hull('#c8952f', { foil: true, rows: 2, cols: 6, metalness: .9, rough: .3, dirt: .2 });
const windowsTex = () => memo('windows', () => canvasTex(1024, 128, c => { const R = rng(9); c.fillStyle = '#000'; c.fillRect(0, 0, 1024, 128); for (let j = 0; j < 3; j++) for (let i = 0; i < 48; i++) if (R() < .78) { c.fillStyle = R() < .7 ? '#ffcf86' : '#9ff0d4'; c.fillRect(i * 21.3 + 5, j * 42 + 11, 11, 20); } }));
const litHull = base => memo('lit' + base, () => shared(new T.MeshStandardMaterial({ color: base, emissive: '#fff', emissiveMap: windowsTex(), emissiveIntensity: 2.2, roughness: .45, metalness: .3 })));
const solar = () => memo('solar', () => shared(new T.MeshStandardMaterial({ metalness: .5, roughness: .3, map: canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#c8d0d2'; c.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? '#1f3f86' : '#274c9a'; c.fillRect(i * 32 + 2, j * 32 + 2, 28, 28); c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(i * 32 + 14, j * 32 + 2, 2, 28); } }) })));

// ---- Electronics and actuators ----
const pcbMat = () => memo('pcb', () => shared(new T.MeshStandardMaterial({ roughness: .45, metalness: .15, map: canvasTex(512, 512, (c, w) => { const R = rng(64); c.fillStyle = '#14523c'; c.fillRect(0, 0, w, w); c.strokeStyle = '#3f9468'; c.lineWidth = 4; for (let i = 0; i < 70; i++) { let x = Math.round(R() * 32) * 16, y = Math.round(R() * 32) * 16; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 4; k++) { const d = (1 + Math.floor(R() * 5)) * 16; if (R() < .5) x += R() < .5 ? d : -d; else y += R() < .5 ? d : -d; c.lineTo(x, y); } c.stroke(); c.fillStyle = '#d9ab4a'; c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill(); c.fillStyle = '#0b2a1f'; c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill(); } c.strokeStyle = '#e8f0e4'; c.lineWidth = 2; c.strokeRect(10, 10, w - 20, w - 20); c.fillStyle = '#e8f0e4'; c.font = '700 22px monospace'; c.fillText('PELL R7', 24, w - 24); }) })));
// A populated circuit board lying flat, w by d
function board(w, d, seed = 1) {
  const R = rng(seed), s = Math.min(w, d), chips = [], caps = [], leds = [], pins = [];
  for (let i = 0; i < 7; i++) { const x = (R() - .5) * w * .76, z = (R() - .5) * d * .76, a = s * (.09 + R() * .13), b = a * (.6 + R() * .8); chips.push([x, s * .045, z, a, s * .05, b]); for (const k of [-1, 1]) pins.push([x, s * .03, z + k * b * .55, a * .9, s * .015, s * .03]); }
  for (let i = 0; i < 9; i++) caps.push([(R() - .5) * w * .85, s * .06, (R() - .5) * d * .85, s * .025, s * .09, s * .025]);
  for (let i = 0; i < 4; i++) leds.push([w * (-.36 + i * .1), s * .035, d * .42, s * .03, s * .03, s * .02]);
  return grp(box(w, s * .025, d, pcbMat()), copies(new T.BoxGeometry(1, 1, 1), mat('#15191b', { roughness: .35 }), chips), copies(new T.BoxGeometry(1, 1, 1), metal('#d4d8d8'), pins), copies(new T.CylinderGeometry(1, 1, 1, 12), metal('#8fa3ad'), caps), copies(new T.BoxGeometry(1, 1, 1), glow('#7fd6c2', 2), leds), ...[-1, 1].flatMap(a => [-1, 1].map(b => cyl(s * .025, s * .025, s * .05, metal('#c99a3a'), s * .01, a * w * .45, b * d * .45))));
}
// Linear actuator between two points: body, polished rod and clevis pins
function actuator(a, b, r = .03, color = '#d9622b') {
  const m = a.map((v, i) => v + (b[i] - v) * .58); return grp(beams([[...a, ...m, r]], metal(color, { metalness: .4 }), 14), beams([[...m, ...b, r * .5]], metal('#eef2f2', { roughness: .15 }), 12), ball(r * 1.2, metal('#4b5459'), ...a), ball(r * .9, metal('#4b5459'), ...b));
}
const bolts = (list, r = .02) => copies(new T.CylinderGeometry(1, 1, 1, 6), metal('#c9cfd0'), list.map(([x, y, z, rx = 0, rz = 0]) => [x, y, z, r, r * .8, r, rx, 0, rz]));
const WIRE = { red: () => mat('#c9382a', { roughness: .45 }), teal: () => mat('#3fae96', { roughness: .45 }), yel: () => mat('#e0ac2e', { roughness: .45 }), blk: () => mat('#16191a', { roughness: .6 }) };

// ---- Rocket parts. Every shape sits with its centre at y=0 and is p.l tall. ----
const bell = (p, color, inner, heat = '#54413a') => { const n = 7, pipes = []; for (let i = 0; i < n; i++) { const a = i / n * 6.283; pipes.push([Math.cos(a) * p.r * .62, p.l * .48, Math.sin(a) * p.r * .62, Math.cos(a + .5) * p.r * .46, p.l * .06, Math.sin(a + .5) * p.r * .46, p.r * .045]); }
  return [turn([[p.r * .3, p.l * .2], [p.r * .28, p.l * .12], [p.r * .5, -p.l * .08], [p.r * .78, -p.l * .28], [p.r * .96, -p.l * .5]], metal(color, { side: T.DoubleSide, roughnessMap: wear(), roughness: .6 })), spin(scaled([[.94, -.5], [.74, -.28], [.46, -.08], [.01, .08]], p.r, p.l), mat(heat, { side: T.DoubleSide, roughness: 1 })),
    cyl(p.r * .72, p.r * .66, p.l * .1, hull('#a8afb3', { rows: 1 }), p.l * .45), cyl(p.r * .4, p.r * .34, p.l * .24, metal(inner), p.l * .3), ...[-.14, -.3].map((y, i) => ring(p.r * (.6 + i * .24), p.r * .035, metal(inner), y * p.l)), ring(p.r * .96, p.r * .04, metal(color), -p.l * .5), beams(pipes, metal('#8c6a4a')),
    ...[1, -1].map(s => cyl(p.r * .15, p.r * .15, p.l * .28, metal('#6d757a'), p.l * .24, s * p.r * .52))]; };
const tank = (p, skin, band = '#6f7a80') => [turn(scaled([[.72, .5], [.93, .482], [1, .45], [1, .2], [1, -.2], [1, -.45], [.93, -.482], [.72, -.5]], p.r, p.l), skin), ...[.45, -.45].map(y => ring(p.r, p.r * .035, metal(band), y * p.l)), cyl(p.r * .05, p.r * .05, p.l * .9, metal('#9aa3a8'), 0, p.r * 1.03)];
const label = () => memo('fizz', () => shared(new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .45, map: canvasTex(1024, 192, (c, w, h) => { c.fillStyle = '#d7382b'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.fillRect(0, 12, w, 7); c.fillRect(0, h - 19, w, 7); c.font = 'italic 900 128px Arial,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (const x of [.25, .75]) { c.fillStyle = '#7c130e'; c.fillText('Fizz!', w * x + 5, h * .54 + 5); c.fillStyle = '#fff6df'; c.fillText('Fizz!', w * x, h * .54); } c.fillStyle = '#7fd6c2'; for (let i = 0; i < 30; i++) { c.beginPath(); c.arc(i * 167 % w, 30 + i * 53 % (h - 60), 3 + i % 5, 0, 7); c.fill(); } }) })));
const BOTTLE = [[.02, .5], [.34, .485], [.62, .5], [.9, .47], [1, .4], [.985, .33], [.985, .13], [1, .08], [.95, .05], [1, .01], [.95, -.03], [1, -.07], [.95, -.11], [1, -.16], [.95, -.23], [.74, -.33], [.42, -.41], [.31, -.45], [.3, -.5]];
const bottle = (p, liquid, lab, lid) => [
  turn(scaled(BOTTLE, p.r, p.l), glass('#c4ecf7', { opacity: .3 }), 0, 150),
  turn([[.001, .08 * p.l], ...scaled(BOTTLE.filter(b => b[1] <= .08), p.r * .93, p.l)], liquid, 0, 120),
  mesh(new T.CylinderGeometry(p.r * 1.005, p.r * 1.005, p.l * .2, 56, 1, true), lab, 0, p.l * .23), cyl(p.r * .36, p.r * .36, p.l * .05, lid, -p.l * .475), ring(p.r * .36, .02 * p.r, lid, -p.l * .44)];
const nose = (p, skin, tip) => [turn(scaled([[1, -.5], [.99, -.32], [.9, -.08], [.68, .18], [.38, .38], [.13, .48], [.01, .5]], p.r, p.l), skin), ball(p.r * .11, tip, 0, p.l * .485)];
const pack = (p, color, strap) => [turn(scaled([[.01, .5], [.7, .48], [.98, .3], [1, 0], [.98, -.3], [.7, -.48], [.01, -.5]], p.r, p.l), worn(color, { roughness: 1 })), ...around(6, p.r * .99, () => box(.03, p.l * .8, p.r * .13, mat(strap))), ring(p.r, p.l * .07, mat(strap)), ring(p.r * .3, .03, metal('#d5d9da'), p.l * .48)];
const dish = (p, skin) => [turn([[.01, p.l * .5], [p.r * .8, p.l * .5], [p.r, p.l * .2], [p.r * .92, -p.l * .1], [p.r * .6, -p.l * .38], [.01, -p.l * .5]], skin), ring(p.r, p.l * .12, metal('#5b6468'), p.l * .2)];
// Geodesic glass dome: panes, struts and a living floor. The biosphere, big outside and small on the biodome part.
function geodesic(r, detail, life = true) {
  const full = new T.IcosahedronGeometry(r, detail), q = full.attributes.position, keep = [], edges = new Map(), k = v => v.map(n => n.toFixed(2)).join();
  for (let i = 0; i < q.count; i += 3) { const v = [0, 1, 2].map(j => [q.getX(i + j), q.getY(i + j), q.getZ(i + j)]); if ((v[0][1] + v[1][1] + v[2][1]) / 3 < 0) continue; for (const w of v) w[1] = Math.max(0, w[1]); keep.push(...v.flat()); for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) edges.set([k(v[a]), k(v[b])].sort().join('|'), [...v[a], ...v[b], r * .009]); }
  const g = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(keep, 3)); g.computeVertexNormals();
  const pane = mesh(g, glass('#8fe8cf', { opacity: .13, emissive: '#1f8f70', emissiveIntensity: .3, envMapIntensity: .7, flatShading: true })); pane.castShadow = false;
  const o = grp(pane, beams([...edges.values()], metal('#dfe9e4'), 5), ring(r * 1.005, r * .035, metal('#7d8c8a')));
  if (!life) return o;
  const R = rng(12), trees = [], trunks = [], homes = [], lights = [];
  for (let i = 0; i < 75; i++) { const a = R() * 6.283, d = Math.sqrt(R()) * r * .84, h = r * (.06 + R() * .11) * (1.2 - d / r), x = Math.cos(a) * d, z = Math.sin(a) * d; trees.push([x, h * 1.5, z, h * .75, h, h * .75, 0, a, 0, ['#3e8f4c', '#62b558', '#2f7a50', '#8ccf5c'][i % 4]]); trunks.push([x, 0, z, x, h, z, h * .1]); }
  for (let i = 0; i < 14; i++) { const a = i * 2.4, d = r * (.16 + i % 5 * .11), s = r * .055, x = Math.cos(a) * d, z = Math.sin(a) * d; homes.push([x, s * .7, z, s * 1.5, s * 1.5, s * 1.2, 0, a, 0]); lights.push([x, s * .8, z, s * 1.55, s * .4, s * .7, 0, a, 0]); }
  o.add(cyl(r * .99, r * .99, r * .03, mat('#4c8a45', { emissive: '#1d4f2a', emissiveIntensity: .6 })), copies(new T.IcosahedronGeometry(1, 1), mat('#fff', { emissive: '#1c4a26', emissiveIntensity: .7, flatShading: true }), trees), beams(trunks, mat('#6b4a30')), copies(new T.BoxGeometry(1, 1, 1), mat('#e9e2d0'), homes), copies(new T.BoxGeometry(1, 1, 1), glow('#ffc873', 1.6), lights));
  return o;
}
// The Firsts' mark: a white ring broken at the top. Lies in the xy plane, facing +z.
const firstsMark = r => grp(mesh(new T.TorusGeometry(r, r * .13, 8, 40, Math.PI * 1.66).rotateZ(Math.PI * .67), glow('#ffffff', 1.1)));

const SHAPES = {
  cap: p => [turn(scaled([[.01, .5], [.84, .5], [.95, .4], [.97, -.3], [1, -.5]], p.r, p.l), mat('#d7382b', { roughness: .35 })), ...around(30, p.r * .965, () => box(.022, p.l * .72, .026, mat('#b92a1f'), 0, -.01)), ring(p.r * .99, .015, mat('#a52218'), -p.l * .42)],
  bottle: p => bottle(p, memo('water', () => shared(new T.MeshPhysicalMaterial({ color: '#2f95cf', transparent: true, opacity: .72, roughness: .08, clearcoat: 1 }))), label(), mat('#f4f4ef', { roughness: .4 })),
  nozzle: p => [cyl(p.r * .9, p.r * .95, p.l * .4, mat('#f0b429', { roughness: .4 }), p.l * .28), ...around(14, p.r * .93, () => box(.03, p.l * .3, .03, mat('#c98d12'), 0, p.l * .28)), turn(scaled([[.7, .08], [.42, -.12], [.5, -.3], [.74, -.5]], p.r, p.l), metal('#555f64', { side: T.DoubleSide })), ring(p.r * .5, .025, mat('#222'), 0)],
  mint: p => [cyl(p.r, p.r * .86, p.l * .5, mat('#5c2a14', { roughness: .3 }), p.l * .22), ring(p.r, .03, mat('#f4e8d2'), p.l * .4), ...[0, 1, 2, 3].map(i => at(cyl(p.r * .6, p.r * .6, .055, mat('#effff6', { roughness: .8 })), .02 * (i % 2), -.04 - i * .055, 0, .06 * (i % 2 ? 1 : -1))), ring(p.r * .7, .02, mat('#3fa88a'), 0)],
  foam: p => [...nose(p, worn('#ef7a34', { roughness: 1, bumpScale: 3 }), mat('#f9a569')), ring(p.r * .99, .03, mat('#d9dedd'), -p.l * .42)],
  tube: p => [cyl(p.r, p.r, p.l, worn('#b98a55', { roughness: 1, bumpScale: 2 })), ...[-.36, -.1, .36].map(y => cyl(p.r * 1.012, p.r * 1.012, .13, mat('#c7cdcb', { roughness: .35, metalness: .3 }), y * p.l)), mesh(new T.CylinderGeometry(p.r * 1.008, p.r * 1.008, p.l * .3, 40, 1, true), memo('tubelabel', () => shared(new T.MeshStandardMaterial({ transparent: true, side: T.DoubleSide, roughness: 1, map: canvasTex(1024, 256, (c, w) => { c.fillStyle = '#5a3317'; c.font = '700 92px "Courier New",monospace'; c.textAlign = 'center'; for (const x of [.25, .75]) { c.fillText('THIS WAY UP', w * x, 110, 420); c.fillRect(w * x - 90, 210, 180, 9); c.beginPath(); c.moveTo(w * x, 140); c.lineTo(w * x - 30, 190); c.lineTo(w * x + 30, 190); c.fill(); } }) }))), 0, p.l * .13)],
  powder: p => [cyl(p.r, p.r, p.l * .6, hull('#c93326', { text: 'BANG', rows: 1, font: 190, stripe: '#f0b429', sy: .04, metalness: 0 }), p.l * .2), turn(scaled([[.5, -.1], [.38, -.24], [.8, -.5]], p.r, p.l), metal('#3b4145', { side: T.DoubleSide })), cyl(p.r * .8, p.r * .8, .03, mat('#6b4a2c'), -p.l * .1)],
  alu: p => tank(p, hull('#cfd5d7', { text: 'DOME-120', stripe: '#3f8fb0', metalness: .7, rough: .4 })),
  sugar: p => [...bell(p, '#aeb5b8', '#e6d9b8'), ring(p.r * .7, .05, mat('#f2eee0'), p.l * .38)],
  cone: p => [...nose(p, hull('#eceee9', { stripe: '#f0b429', sy: .62, dirt: .6 }), metal('#333')), ...around(3, p.r * .93, () => ball(p.r * .12, glass('#17303a', { opacity: .9 }), 0, -p.l * .12))],
  steel: p => tank(p, hull('#e9eae4', { check: true, text: 'V', font: 200, metalness: .2 })),
  alcohol: p => bell(p, '#68737a', '#b8452c'),
  kero: p => bell(p, '#454c50', '#a8713a'),
  orange: p => [...tank(p, hull('#c8642a', { rows: 5, cols: 10, rough: .8, metalness: 0, text: '45 T' })), cyl(p.r * 1.015, p.r * 1.015, p.l * .07, mat('#eceee9'), p.l * .32)],
  capsule: p => [turn(scaled([[.99, -.4], [.96, -.3], [.62, .22], [.42, .36], [.3, .4]], p.r, p.l), hull('#e7eae7', { text: 'PELL 1', rows: 3, stripe: '#d7382b', sy: .78, dirt: .6 })), turn(scaled([[1, -.4], [1.02, -.44], [.8, -.49], [.01, -.5]], p.r, p.l), worn('#4b3428')), cyl(p.r * .24, p.r * .3, p.l * .12, metal('#d7382b'), p.l * .44), ...around(5, p.r * .69, () => { const q = mesh(new T.TorusGeometry(p.r * .125, .025, 8, 24), metal('#596267')); q.rotation.y = Math.PI / 2; const o = grp(ball(p.r * .12, glow('#ffca7a', .9)), q); o.position.y = .05; return o; }), ...around(4, p.r * .93, () => box(.08, .12, .2, metal('#333c40'), 0, -p.l * .28))],
  hydro: p => bell(p, '#c3cacd', '#4d93bd', '#31414c'),
  mega: p => [...tank(p, hull('#dfe4e5', { rows: 7, cols: 9, metalness: .85, rough: .28, dirt: .5, text: 'FIELD WELD' })), ...around(2, p.r * 1.06, () => box(.16, p.l * .3, .5, hull('#8f989c'), 0, p.l * .28))],
  probe: p => [mesh(new T.CylinderGeometry(p.r * .55, p.r * .6, p.l * .5, 8), foil(), 0, -p.l * .25), turn([[.01, 0], [p.r * .5, .08], [p.r * .95, .36]], mat('#f2f3ee', { side: T.DoubleSide, roughness: .5 }), p.l * .08), beams([0, 1, 2].map(i => { const a = i * 2.094; return [Math.cos(a) * p.r * .6, p.l * .26, Math.sin(a) * p.r * .6, 0, p.l * .48, 0, .018]; }), metal('#ddd')), ball(.07, glow('#ff6a3a', 2), 0, p.l * .48), at(board(p.r * .5, p.r * .5, 3), 0, -p.l * .25, p.r * .58, Math.PI / 2), ...around(2, p.r * 1.35, () => grp(box(p.r * 1.25, .04, p.r * .62, solar(), 0, -p.l * .15), box(p.r * .5, .03, .05, metal('#999'), -p.r * .5, -p.l * .15)))],
  nuclear: p => [...bell(p, '#50575b', '#d9a520'), ball(p.r * .27, glow('#ff6a4a', 1.6), 0, p.l * .2), cyl(p.r * .74, p.r * .74, p.l * .06, hull('#f0b429', { text: 'HOT', rows: 1, font: 260 }), p.l * .47)],
  ion: p => [cyl(p.r, p.r * .96, p.l * .7, hull('#aab2b5', { rows: 2 }), p.l * .15), cyl(p.r * .8, p.r * .8, .06, glow('#4f9dff', 2), -p.l * .2), ...[.8, .55, .3].map(k => ring(p.r * k, .025, metal('#3a4246'), -p.l * .25)), ring(p.r * .9, .07, metal('#b5793a'), -p.l * .22), ...around(8, p.r * .99, () => box(.1, p.l * .5, .08, metal('#b5793a'), 0, p.l * .12))],
  pulse: p => [cyl(p.r * .4, p.r * .55, p.l * .5, hull('#7d878b', { rows: 2 }), p.l * .25), ...around(8, p.r * .72, () => grp(cyl(.06, .06, p.l * .7, metal('#dfe5e6')), cyl(.1, .1, p.l * .35, metal('#9b4b2e'), p.l * .12))), turn(scaled([[.01, -.34], [.9, -.35], [1.18, -.46], [1.15, -.5], [.01, -.5]], p.r, p.l), worn('#4b4540', { metalness: .6 }))],
  deut: p => [cyl(p.r * .25, p.r * .25, p.l, hull('#8d979b')), ...[-.25, .25].flatMap(y => around(4, p.r * .55, () => ball(p.r * .47, hull('#edf0ee', { rows: 2, cols: 6, dirt: .4, rough: .35, stripe: '#4d93bd', sy: .42 }), 0, y * p.l))), ring(p.r * .98, .05, metal('#6f7a80')), beams([0, 1, 2, 3].map(i => { const a = (i + .5) * 1.5708, c = Math.cos(a) * p.r * .9, s = Math.sin(a) * p.r * .9; return [c, -p.l * .5, s, c, p.l * .5, s, .05]; }), metal('#9aa3a8'))],
  fusion: p => [cyl(p.r * .55, p.r * .5, p.l * .3, hull('#49545a', { rows: 2 }), p.l * .35), ...[.15, -.1, -.35].flatMap((y, i) => [ring(p.r * (.55 + i * .2), .11, metal('#c26a35'), y * p.l), ring(p.r * (.55 + i * .2), .05, glow('#8ff5ff', 1), y * p.l - .1)]), ball(p.r * .34, glow('#8ff5ff', 2.4)), beams([0, 1, 2, 3, 4, 5].map(i => { const a = i * 1.047; return [Math.cos(a) * p.r * .5, p.l * .25, Math.sin(a) * p.r * .5, Math.cos(a) * p.r, -p.l * .42, Math.sin(a) * p.r, .045]; }), metal('#8b959a'))],
  cryo: p => [turn(scaled([[1, -.5], [1, .1], [.93, .28], [.7, .42], [.35, .49], [.01, .5]], p.r, p.l), hull('#e9eeee', { rows: 5, text: 'SLEEP', dirt: .4 })), ...around(6, p.r * .97, () => grp(mesh(new T.CapsuleGeometry(.17, .62, 6, 16), glow('#63dff0', .8), 0, -p.l * .12), mesh(new T.CapsuleGeometry(.21, .62, 6, 16), glass('#bdf3ff'), 0, -p.l * .12)))],
  anti: p => [...bell(p, '#5f4d78', '#e6e0ee'), ...[.3, .05].map(y => ring(p.r * .78, .07, glow('#ff6fd0', 1.5), y * p.l)), ...around(3, p.r * .8, () => cyl(.06, .06, p.l * .4, metal('#d8d3e2'), p.l * .18))],
  exotic: p => [...bottle(p, glow('#7d5be0', .7), hull('#332b52', { text: 'DO NOT SHAKE', rows: 1, font: 110, stripe: '#f0b429', sy: .02 }), metal('#272c33')), ...[-.06, .05].map(y => ring(p.r * 1.05, .06, metal('#c99a3a'), y * p.l)), ...around(4, p.r * 1.07, () => box(.1, p.l * .7, .12, metal('#4a4f5a'), 0, .1))],
  warp: p => [cyl(p.r * .3, p.r * .34, p.l, hull('#87909a', { rows: 3 })), ring(p.r * 1.5, .13, glow('#5f8dff', 2.2)), ring(p.r * 1.5, .24, metal('#39435c'), .2), ring(p.r * 1.5, .2, metal('#39435c'), -.2), ...around(6, p.r * 1.5, () => box(.5, .7, .34, hull('#5b6678', { rows: 1, cols: 2 }))), ...around(3, p.r * .85, () => box(p.r * 1.3, .16, .26, metal('#4b556b')))],
  hyper: p => [turn(scaled([[.45, .5], [.62, .35], [.9, -.1], [.95, -.4], [.7, -.5]], p.r, p.l), hull('#37474d', { rows: 4, metalness: .7 })), ...around(3, p.r * .98, () => grp(mesh(new T.CapsuleGeometry(.2, p.l * .55, 6, 20), glow('#2fe6c4', 1.6)), mesh(new T.CapsuleGeometry(.3, p.l * .55, 6, 20), glass('#aaffee')), cyl(.32, .32, .1, metal('#b9c3c6'), p.l * .3), cyl(.32, .32, .1, metal('#b9c3c6'), -p.l * .3)))],
  crystal: p => [mesh(new T.OctahedronGeometry(p.r * .9).scale(1, 1.2, 1), glass('#ffb0dc', { opacity: .55, flatShading: true, emissive: '#b8307e', emissiveIntensity: .5 }), 0, .1), mesh(new T.OctahedronGeometry(p.r * .4).scale(1, 1.3, 1), glow('#ff8ad0', 1.6), 0, .1), ring(p.r * .9, .1, metal('#c99a3a'), -p.l * .38), ring(p.r * .7, .05, metal('#c99a3a'), .1), cyl(p.r * .9, p.r, p.l * .1, hull('#59464f', { rows: 1 }), -p.l * .45)],
  worm: p => [ball(p.r * .5, mat('#020305', { roughness: 0 })), ball(p.r * .54, glass('#bfe4ff', { opacity: .25 })), ...[0, 1, 2].map(i => { const o = ring(p.r * 1.05, .08, glow(['#ffffff', '#ffb648', '#7fd6ff'][i], 1.3)), q = ring(p.r * 1.17, .07, metal('#59646c')); for (const k of [o, q]) k.rotation.set(Math.PI / 2 + (i - 1) * .7, i * .5, 0); return grp(o, q); }), cyl(.22, .3, p.l * .36, hull('#8d979b'), p.l * .32)],
  binbag: p => [...pack(p, '#22282a', '#c7cdcb'), mesh(new T.ConeGeometry(p.r * .2, .1, 10), worn('#22282a'), 0, p.l * .5)],
  nylon: p => pack(p, '#d9622b', '#f3ecd9'), canvas: p => pack(p, '#8a8156', '#4b3a24'), ring: p => pack(p, '#e4e4da', '#d7382b'),
  kit: p => [cyl(p.r * .82, p.r * .82, p.l * .8, glass('#d5f3ee', { opacity: .35 }), -p.l * .05), cyl(p.r * .86, p.r * .86, p.l * .16, metal('#c99a3a'), p.l * .42), cyl(.02, .02, p.l * .7, glow('#ff5a3a', 1), -.01), at(board(p.r * .9, p.l * .6, 5), -.06, -.02, -.02, Math.PI / 2), cyl(p.r * .95, p.r * .95, p.l * .1, mat('#555'), -p.l * .45)],
  spectro: p => [cyl(p.r * .96, p.r * .96, p.l * .9, hull('#39464b', { rows: 2, text: 'EYES' })), ...around(3, p.r * .95, () => { const o = grp(cyl(.15, .17, .16, metal('#c7cdcf')), ball(.12, glass('#58b8d8', { opacity: .85 }), 0, .06)); o.rotation.z = -Math.PI / 2; return o; }), ring(p.r * .97, .03, glow('#7fd6c2', 1), p.l * .36)],
  array: p => [mesh(new T.CylinderGeometry(p.r * .95, p.r * .95, p.l * .7, 8), foil()), ...around(8, p.r * .92, () => { const o = grp(turn([[.01, 0], [.14, .03], [.24, .12]], mat('#f2f3ee', { side: T.DoubleSide })), ball(.035, glow('#7fd6c2', 2), 0, .12)); o.rotation.z = -Math.PI / 2; return o; }), ring(p.r * .96, .04, metal('#8d979b'), p.l * .4), ring(p.r * .96, .04, metal('#8d979b'), -p.l * .4)],
  skate: p => { const v = roverModel(); v.scale.setScalar(p.r * .55); v.position.y = -p.l * .22; return [cyl(p.r, p.r, p.l * .1, hull('#8d979b', { rows: 1 }), p.l * .45), cyl(p.r, p.r, p.l * .1, hull('#8d979b', { rows: 1 }), -p.l * .45), ...around(4, p.r * .93, () => box(.06, p.l * .85, .1, metal('#d9622b'))), v]; },
  cork: p => dish(p, worn('#a8774a', { roughness: 1, bumpScale: 3 })), ablate: p => dish(p, hull('#3b2c26', { rows: 6, cols: 24, rough: .9, metalness: 0, dirt: .3 })),
  lander: p => { const v = landerModel(); v.scale.setScalar(p.r * .78); return [cyl(p.r, p.r, p.l * .07, hull('#8d979b', { rows: 1 }), p.l * .46), cyl(p.r, p.r, p.l * .07, hull('#8d979b', { rows: 1 }), -p.l * .46), beams([0, 1, 2].map(i => { const a = i * 2.094 + .5, c = Math.cos(a) * p.r * .95, s = Math.sin(a) * p.r * .95; return [c, -p.l * .46, s, c, p.l * .46, s, .05]; }), metal('#8b959a')), v]; },
  kinetic: p => [mesh(new T.OctahedronGeometry(p.r * .42).scale(1, 1.7, 1), metal('#8f979c', { flatShading: true, roughness: .22 }), 0, p.l * .22), turn(scaled([[1, -.5], [1, -.22], [.8, -.16], [.55, -.14]], p.r, p.l), hull('#a8402c', { rows: 2, text: 'KNOCK KNOCK', font: 120, stripe: '#f0b429', sy: .05 })), ring(p.r * .98, .05, glow('#ff6a2b', 2), -p.l * .16), ...around(4, p.r * .78, () => grp(box(.09, p.l * .52, .16, metal('#39464b'), 0, p.l * .12), cyl(.05, .07, .14, metal('#59646a'), p.l * .42))), ...around(4, p.r * .96, () => at(cyl(.05, .08, .1, metal('#c9cfd0')), 0, -p.l * .36, 0, 0, 0, -1.57))],
  ark: p => { const r = p.r * .8, d = geodesic(r, 2), y = p.l * .5 - r; d.position.y = y; return [d, turn([[r * 1.02, y], [p.r, y - .12], [p.r, 0], [p.r, -p.l * .35], [p.r * .86, -p.l * .5], [.01, -p.l * .5]], hull('#edf0ec', { rows: 7, cols: 12, text: 'THE ARK', dirt: .5, stripe: '#3f9c82', sy: .84 })), ...[.2, -.24].map(k => mesh(new T.CylinderGeometry(p.r * 1.012, p.r * 1.012, p.l * .07, 56, 1, true), litHull('#39464b'), 0, k * p.l * .5)), ring(p.r * 1.02, .09, metal('#c99a3a'), -p.l * .36), ring(r * 1.04, .07, metal('#c99a3a'), y), ...around(4, p.r * 1.05, () => box(.24, p.l * .42, .5, hull('#7d878b', { rows: 3 }), 0, -p.l * .18))]; },
  biodome: p => { const d = geodesic(p.r * .98, 2), top = p.l * .5 - p.r * .98; d.position.y = top; return [d, turn([[1.06, 0], [1.08, -.12], [1, -.5], [.78, -.86], [.6, -1]].map(([r, y]) => [r * p.r, top + y * (top + p.l * .5)]), hull('#dfe6e2', { rows: 5, cols: 14, text: '120 ABOARD', dirt: .8 })), mesh(new T.CylinderGeometry(p.r * 1.09, p.r * 1.085, p.l * .07, 56, 1, true), litHull('#2c3a3c'), 0, top - p.l * .09), ring(p.r * 1.06, .08, metal('#c99a3a'), top), ...around(8, p.r * .98, () => at(box(.14, p.l * .42, .2, metal('#7d878b')), 0, top - p.l * .3, 0, 0, 0, -.2))]; },
};
const FIN = { cardfins: () => worn('#b98a55', { roughness: 1, side: T.DoubleSide }), steelfins: () => hull('#b93528', { rows: 2, cols: 4, metalness: .4 }) };
function finSet(id, r, h) {
  const s = new T.Shape(), w = r * .9 + .2; s.moveTo(0, h * .45); s.bezierCurveTo(w * .3, h * .3, w * .8, 0, w, -h * .18); s.lineTo(w, -h * .52); s.quadraticCurveTo(w * .5, -h * .36, 0, -h * .38);
  const g = new T.ExtrudeGeometry(s, { depth: .035, bevelEnabled: true, bevelSize: .015, bevelThickness: .015, bevelSegments: 2 }), m = (FIN[id] || FIN.steelfins)();
  return around(4, r * .97, () => grp(mesh(g, m, 0, 0, -.02), ...(id === 'cardfins' ? [] : [box(.08, h * .8, .1, metal('#6f7a80'), 0, .02)])));
}
const boosterSet = (p, r) => around(2, r + p.r * 1.08, () => grp(
  cyl(p.r, p.r, p.l * .78, p.id === 'srb' ? hull('#eceee9', { rows: 6, cols: 5, text: '80 T', stripe: '#d7382b', sy: .05 }) : hull('#2f6f8f', { rows: 2, text: 'WHEE', font: 190, stripe: '#f0b429', metalness: 0 })),
  turn(scaled([[1, .39], [.85, .43], [.45, .48], [.01, .5]], p.r, p.l), mat('#d7382b', { roughness: .4 })), cyl(p.r * .55, p.r * .85, p.l * .11, metal('#40474b'), -p.l * .445), ...[.25, -.25].map(y => box(p.r * .7, .07, p.r * .5, metal('#8b959a'), -p.r, y * p.l))));
function shape(id) {
  const p = P[id] || { id, kind: 'pod', r: 1.9, l: 4.5 }, g = new T.Group(); // ids not in the list yet still draw
  g.add(...(p.kind === 'fins' ? finSet(id, .5, 1.6) : p.kind === 'boost' ? boosterSet(p, p.r * .4) : SHAPES[id] ? SHAPES[id](p) : tank(p, hull('#9aa3a8'))));
  return bake(g);
}

// Builds the rocket top to bottom. Each stage is its own group so it can fall away. Base of rocket is y=0.
function buildRocket(stack) {
  const root = new T.Group(), rows = [], pay = payloadOf(stack).length; let y = 0, prev = null;
  const stages = []; let cur = null, body = null;
  const place = (o, i, into) => { o.userData.i = i; into.add(o); };
  const collar = (a, b, into) => { const h = .3; into.add(cyl(a * .93, b * .97, h, hull('#b6bdbf', { rows: 1, cols: 12 }), y - h / 2), ring(b * .97, .035, metal('#5b6468'), y - h)); y -= h; };
  const noseG = new T.Group(); root.add(noseG);
  for (let i = 0; i < stack.length; i++) {
    const p = P[stack[i]];
    if (!p) continue;
    if (i <= pay) { if (prev && p.r - prev.r > .12) collar(prev.r, p.r, noseG); const o = shape(p.id); o.position.y = y - p.l / 2; place(o, i, noseG); y -= p.l; prev = p; continue; }
    if (!cur || (p.kind === 'tank' && cur.engines.length)) { stages.push(cur = { g: new T.Group(), engines: [], boosters: [], top: y }); root.add(cur.g); body = null; }
    if (p.kind === 'fins' || p.kind === 'boost' || PAY.includes(p.kind)) { rows.push({ p, i, s: cur }); continue; }
    if (p.kind === 'engine') {
      if (cur.engines.length) { cur.engines.push({ p, i }); continue; }
      cur.engines.push({ p, i }); cur.ey = y; y -= p.l; // cluster members share one row; the tallest sets its height below
      let j = i; while (++j < stack.length && P[stack[j]]?.kind !== 'tank') if (P[stack[j]]?.kind === 'engine') y = Math.min(y, cur.ey - P[stack[j]].l);
      prev = p; continue;
    }
    if (prev && Math.abs(prev.r - p.r) > .08) collar(prev.r, p.r, cur.g);
    const o = shape(p.id); o.position.y = y - p.l / 2; place(o, i, cur.g);
    body = { r: p.r, y: y - p.l / 2, l: p.l }; cur.body = body; y -= p.l; prev = p;
  }
  for (const s of stages) {
    const n = s.engines.length; s.jets = [];
    s.engines.forEach(({ p, i }, k) => {
      const o = shape(p.id), sc = n > 2 ? .8 : 1, R0 = n > 1 ? Math.max(p.r * .55 / Math.sin(Math.PI / n), (s.body?.r || .5) * .5) : 0, a = k / n * Math.PI * 2;
      o.scale.setScalar(sc); o.position.set(Math.cos(a) * R0, s.ey - p.l * sc / 2, Math.sin(a) * R0); place(o, i, s.g);
      if (p.jet) s.jets.push({ x: o.position.x, y: s.ey - p.l * sc, z: o.position.z, r: p.r * sc, color: p.jet });
    });
  }
  const seen = new Map();
  for (const { p, i, s } of rows) {
    const b = s.body || { r: .5, y: s.top, l: 1 }, side = PAY.includes(p.kind), k = `${stages.indexOf(s)}${side ? 'pack' : p.kind}`, n = seen.get(k) || 0; seen.set(k, n + 1);
    const o = new T.Group(); o.rotation.y = side ? n * 1.05 + 1.9 : n * .8 + (p.kind === 'boost' ? .25 : .5);
    if (p.kind === 'fins') o.add(...finSet(p.id, b.r, Math.min(b.l, 2)));
    else if (side) { const q = shape(p.id), sc = Math.min(.42 * b.r / p.r, .5); q.scale.setScalar(sc); q.position.set(b.r + p.r * sc * .8, b.l * .2, 0); o.add(q, box(p.r * sc, .05, .08, metal('#8b959a'), b.r, b.l * .2, 0)); }
    else { const d = b.r + p.r * 1.08; o.add(...boosterSet(p, b.r)); s.boosters.push(o); o.userData.jets = [0, Math.PI].map(a => ({ x: Math.cos(a + o.rotation.y) * d, z: -Math.sin(a + o.rotation.y) * d, y: b.y - p.l / 2, r: p.r, color: p.jet })); }
    bake(o); o.position.y = b.y; place(o, i, s.g);
  }
  // boosters can hang lower than the engine, so measure the real base
  const H = -new T.Box3().setFromObject(root).min.y;
  for (const c of root.children) c.position.y = H;
  return { root, nose: noseG, stages: stages.reverse(), H, top: H };
}

// ---- Fire, shock and parachutes ----
const NOISE = `float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float ns(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fb(vec3 p){ return ns(p)*.5+ns(p*2.1)*.27+ns(p*4.3)*.15+ns(p*8.7)*.08; }`;
const FLAME = new T.LatheGeometry(new T.SplineCurve([[.72, 0], [.98, -.1], [.9, -.3], [.55, -.65], [.02, -1]].map(p => new T.Vector2(...p))).getPoints(28), 28);
const addShader = (uniforms, vert, frag) => new T.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, vertexShader: vert, fragmentShader: frag });
const FACE = 'varying vec3 q,n,e; void main(){ q=position; vec4 m=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); e=normalize(-m.xyz); gl_Position=projectionMatrix*m; }';
function flame(j) {
  const g = new T.Group(); g.position.set(j.x, j.y, j.z); g.userData.color = new T.Color(j.color);
  for (const [k, len, hot] of [[1, 8, 0], [.55, 5, 1]]) {
    const m = new T.Mesh(FLAME, addShader({ time: { value: 0 }, c: { value: g.userData.color }, hot: { value: hot } }, FACE, `precision highp float; varying vec3 q,n,e; uniform float time,hot; uniform vec3 c; ${NOISE}
void main(){ float y=-q.y, f=pow(abs(dot(n,e)),1.4), t=ns(vec3(q.x*3.,q.y*7.+time*16.,q.z*3.))*.65+ns(vec3(q.x*7.,q.y*15.+time*30.,q.z*7.))*.35;
 float a=f*smoothstep(1.,.15,y+t*.45)*(.7+.6*t); float dia=hot*.7*pow(.5+.5*cos(y*38.),4.)*(1.-y);
 vec3 col=mix(c*1.7,vec3(2.,1.8,1.55),hot*.7*(1.-y)); gl_FragColor=vec4(col*(a+dia*f),1.); }`));
    m.scale.set(j.r * k, j.r * len, j.r * k); m.onBeforeRender = () => { m.material.uniforms.time.value = performance.now() / 1000 % 1000; }; m.frustumCulled = false; g.add(m);
  }
  g.visible = false; return g;
}
// Reentry plasma around a falling ship, unit radius, leading face at -y.
function shockglow() {
  const u = { k: { value: 0 }, time: { value: 0 } }, pts = [[.001, -1], [.5, -.86], [.95, -.35], [1.15, .3], [1.1, 1.4], [.8, 3.2]].map(p => new T.Vector2(...p));
  const m = new T.Mesh(new T.LatheGeometry(new T.SplineCurve(pts).getPoints(40).map(v => v.set(Math.max(.001, v.x), v.y)), 48), addShader(u, FACE, `precision highp float; varying vec3 q,n,e; uniform float k,time; ${NOISE}
void main(){ float f=1.-abs(dot(n,e)), t=ns(vec3(q.x*4.,q.y*2.5-time*14.,q.z*4.)), body=smoothstep(3.2,-1.,q.y); float a=(.25+f*1.1)*body*body*(.55+.8*t);
 vec3 col=mix(vec3(2.6,.55,.12),vec3(3.2,2.1,1.5),smoothstep(.1,-1.,q.y)*k); gl_FragColor=vec4(col*a*k,1.); }`));
  m.visible = false; m.userData.set = k => { u.k.value = k; u.time.value = performance.now() / 1000 % 1000; m.visible = k > .01; }; m.frustumCulled = false; return m;
}
const CHUTES = { binbag: ['#1d2324', '#2c3436'], nylon: ['#e0622b', '#f5ecd8'], canvas: ['#8d8458', '#6f683f'], ring: ['#eef0ea', '#d7382b'] };
// Open parachute: lines meet at y=0, canopy above, about 1 unit in radius.
function canopy(id) {
  const [a, b] = CHUTES[id] || CHUTES.nylon, n = id === 'binbag' ? 8 : 16, seg = n * 6, rings = 18, pos = [], uv = [], idx = [], lines = [];
  const one = (cx, cz, s) => {
    const base = pos.length / 3;
    for (let j = 0; j <= rings; j++) for (let i = 0; i <= seg; i++) { const th = i / seg * 6.28318, ph = .1 + j / rings * 1.5, w = Math.abs(Math.sin(th * n / 2)), puff = 1 + .055 * w * (j / rings), r = Math.sin(ph) * puff * s; pos.push(cx + Math.cos(th) * r, 1.45 + Math.cos(ph) * .72 * puff * s - (1 - w) * .05 * s * (j / rings) ** 6, cz + Math.sin(th) * r); uv.push(i / seg, j / rings); }
    for (let j = 0; j < rings; j++) { if (id === 'ring' && j > 7 && j % 4 === 3) continue; for (let i = 0; i < seg; i++) { const k = base + j * (seg + 1) + i; idx.push(k, k + 1, k + seg + 1, k + 1, k + seg + 2, k + seg + 1); } }
    for (let i = 0; i < n; i++) { const th = i / n * 6.28318; lines.push(0, 0, 0, cx + Math.cos(th) * s * .997, 1.45, cz + Math.sin(th) * s * .997); }
  };
  if (id === 'ring') for (let i = 0; i < 3; i++) one(Math.cos(i * 2.094) * .62, Math.sin(i * 2.094) * .62, .6); else one(0, 0, 1);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const skin = memo('chute' + id, () => shared(new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: id === 'binbag' ? .35 : .9, emissive: a, emissiveIntensity: .08, map: canvasTex(1024, 256, (c, w, h) => { for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? a : b; c.fillRect(i * w / n, 0, w / n + 1, h); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(i * w / n, 0, 3, h); } c.fillStyle = 'rgba(0,0,0,.18)'; for (let j = 1; j < 9; j++) c.fillRect(0, j * h / 9, w, 2); if (id === 'canvas') { c.fillStyle = '#d8d0a8'; for (const [x, y] of [[90, 120], [400, 170], [760, 110]]) c.fillRect(x, y, 70, 46); } }) })));
  return grp(mesh(g, skin), new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(lines, 3)), memo('cord', () => shared(new T.LineBasicMaterial({ color: '#e8e0cc', transparent: true, opacity: .75 })))));
}

// ---- Sky: stars, dusk haze and the ruined Earth in one shader. Earth's disc is traced from the real height, so the horizon curves correctly. ----
const makeSky = () => {
  const m = new T.Mesh(new T.SphereGeometry(5000, 48, 32), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: { air: { value: 1 }, sinA: { value: 1 }, land: { value: 0 }, down: { value: new T.Vector3(0, -1, 0) }, deep: { value: 0 }, blue: { value: 0 }, green: { value: 0 }, time: { value: 0 } },
    vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `precision highp float; varying vec3 d; uniform float air,sinA,land,deep,blue,green,time; uniform vec3 down; ${NOISE}
void main(){
 vec3 v=normalize(d), sun=normalize(vec3(-.62,.13,-.78)); float up=v.y, sd=max(0.,dot(v,sun));
 vec3 col=vec3(.006,.010,.026);
 for(int k=0;k<2;k++){ float sc=k==0?70.:150.; vec3 c=v*sc, o=fract(c)-.5; float s=h3(floor(c)), b=fract(s*991.); col+=step(.984,s)*smoothstep(.34,.0,length(o))*(k==0?1.5:.55)*(.3+b*b*1.6)*mix(vec3(1.,.78,.58),vec3(.7,.86,1.),fract(s*77.)); }
 float bd=dot(v,normalize(vec3(.35,.8,.45)))*3.2, band=exp(-bd*bd), n=fb(v*2.3+4.), n2=fb(v*5.+9.);
 col+=band*(.25+.75*n2)*vec3(.045,.040,.060)*smoothstep(.3,.75,n2);
 col+=deep*(vec3(.16,.05,.15)*smoothstep(.45,.85,n)+vec3(.02,.13,.15)*smoothstep(.45,.9,fb(v*2.9+19.))+vec3(.20,.09,.03)*smoothstep(.55,.95,fb(v*3.7+40.)))*(.6+.8*n2);
 col+=blue*vec3(.03,.08,.20)*(.5+.5*up);
 float e=clamp(up,0.,1.); vec3 day=mix(vec3(.72,.36,.19),vec3(.43,.27,.22),smoothstep(0.,.18,e)); day=mix(day,vec3(.13,.17,.21),smoothstep(.1,.75,e));
 float cl=fb(vec3(v.x,v.y*4.5,v.z)*2.2+vec3(time*.01,0.,3.)), str=smoothstep(.42,.72,cl)*smoothstep(.0,.12,e)*(1.-e*.7);
 day=mix(day,mix(vec3(.22,.14,.13),vec3(1.05,.50,.24),pow(sd,3.)*.9+.12),str*.75);
 day+=vec3(1.1,.48,.16)*pow(sd,6.)*.45+vec3(1.3,.8,.45)*pow(sd,90.)*.8+vec3(5.,3.4,2.)*smoothstep(.9985,.9992,sd);
 col=mix(col,day,air);
 float mu=dot(v,down), cosA=sqrt(max(0.,1.-sinA*sinA)), sn=sqrt(max(0.,1.-mu*mu));
 if(sinA>.0015){
  if(mu>0. && sn<sinA){
   float H=1./sinA, t=H*mu-sqrt(max(0.,1.-H*H*sn*sn)); vec3 p=v*t-down*H;
   float h=fb(p*2.6+7.)+.12*(fb(p*11.)-.5)+.035*(fb(p*60.)-.5), coast=smoothstep(.492,.512,h), f=fb(p*9.+2.)*.6+fb(p*46.)*.4;
   vec3 sea=mix(vec3(.028,.050,.052),vec3(.085,.088,.060),f), dirt=mix(vec3(.20,.095,.045),vec3(.36,.20,.10),smoothstep(.35,.7,f)); dirt=mix(dirt,vec3(.07,.045,.035),smoothstep(.56,.72,fb(p*6.+30.)));
   vec3 g=mix(sea,dirt,coast); g=mix(g,mix(vec3(.05,.20,.10),vec3(.03,.15,.28),1.-coast),green);
   g+=smoothstep(.02,.0,abs(h-.5))*.25*vec3(.20,.14,.07);
   vec3 w=p*3.; w.xz+=vec2(fb(p*2.+1.),fb(p*2.+50.))*2.4; float storm=smoothstep(.46,.74,fb(w)+.10*(fb(w*9.)-.5)); g=mix(g,vec3(.30,.185,.11),storm*.75);
   float lit=smoothstep(-.25,.65,dot(p,normalize(vec3(.55,.45,.7)))), fires=step(.80,ns(p*90.))*coast*(1.-storm); g=g*(.10+1.25*lit)+fires*vec3(.16,.035,.01)*(1.-lit);
   float gl=max(0.,dot(p,normalize(-down+vec3(.10,.12,.16)))); g+=vec3(.15,1.9,1.1)*(smoothstep(.99998,.999998,gl)*1.6+exp(-(1.-gl)*9000.)*.3);
   float rim=pow(sn/sinA,9.); g=mix(g,vec3(.62,.33,.19)*(.25+lit),rim*.75);
   vec3 field=mix(vec3(.150,.078,.042),vec3(.60,.31,.17),pow(clamp(1.-mu,0.,1.),5.)); field*=.82+.36*fb(vec3(v.xz/max(.05,mu)*3.,1.));
   col=mix(field,g,land);
  } else { float a=acos(clamp(mu,-1.,1.))-asin(min(sinA,1.)); col+=land*(vec3(.75,.33,.14)*exp(-a*(16.+34.*cosA))+vec3(.10,.28,.42)*exp(-a*(6.+14.*cosA))*.5); }
 }
 gl_FragColor=vec4(col,1.);
}` }));
  m.renderOrder = -10; m.frustumCulled = false; m.onBeforeRender = () => { m.material.uniforms.time.value = performance.now() / 1000 % 10000; }; return m;
};
const sky = makeSky();

// ---- Launch site ----
const blot = (c, x, y, r, col) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col + '55'); g.addColorStop(1, col + '00'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
const earthTex = () => memo('earth', () => { const t = canvasTex(1024, 1024, (c, w) => { const R = rng(21); c.fillStyle = '#a8785a'; c.fillRect(0, 0, w, w);
  for (let i = 0; i < 420; i++) { const r = 15 + R() * 80, x = R() * w, y = R() * w, col = ['#8a5c41', '#c1916c', '#7a5140', '#b98660'][i % 4]; for (const dx of [0, w, -w]) for (const dy of [0, w, -w]) blot(c, x + dx, y + dy, r, col); }
  c.strokeStyle = '#4b2f2366'; for (let i = 0; i < 330; i++) { let x = R() * w, y = R() * w, a = R() * 6.3; c.lineWidth = .6 + R() * 1.8; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 7; k++) { a += R() * 1.4 - .7; x += Math.cos(a) * 15; y += Math.sin(a) * 15; c.lineTo(x, y); } c.stroke(); }
  for (let i = 0; i < 1800; i++) { c.fillStyle = i % 3 ? '#5a3b2c77' : '#dcb08c77'; c.fillRect(R() * w, R() * w, 1 + R() * 3, 1 + R() * 2); } }); t.wrapS = t.wrapT = T.RepeatWrapping; return t; });
const concrete = () => memo('concrete', () => canvasTex(1024, 1024, (c, w) => { const R = rng(8); c.fillStyle = '#9b958a'; c.fillRect(0, 0, w, w); for (let i = 0; i < 700; i++) { c.fillStyle = `rgba(${R() < .5 ? '50,42,36' : '200,190,175'},${R() * .12})`; c.beginPath(); c.ellipse(R() * w, R() * w, 5 + R() * 60, 4 + R() * 40, R() * 3, 0, 7); c.fill(); } c.strokeStyle = 'rgba(40,34,30,.6)'; c.lineWidth = 3; for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(i * 128, 0); c.lineTo(i * 128, w); c.moveTo(0, i * 128); c.lineTo(w, i * 128); c.stroke(); } for (let i = 0; i < 24; i++) { let x = R() * w, y = R() * w; c.lineWidth = 1 + R(); c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 9; k++) c.lineTo(x += R() * 60 - 30, y += R() * 60 - 30); c.stroke(); } }));
const facade = () => memo('facade', () => shared(new T.MeshStandardMaterial({ roughness: 1, map: canvasTex(256, 512, (c, w, h) => { const R = rng(31); c.fillStyle = '#8d7365'; c.fillRect(0, 0, w, h); for (let j = 0; j < 22; j++) for (let i = 0; i < 9; i++) { const q = R(); c.fillStyle = q < .68 ? '#2b211f' : q < .85 ? '#574239' : '#a58978'; c.fillRect(8 + i * 27, 8 + j * 23, 17, 14); } for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(40,26,20,${R() * .35})`; c.fillRect(R() * w, R() * h, 3 + R() * 18, 20 + R() * 130); } }) })));
const corrugated = base => memo('corr' + base, () => { const t = canvasTex(512, 512, (c, w) => { const R = rng(3); c.fillStyle = base; c.fillRect(0, 0, w, w); for (let x = 0; x < w; x += 32) { const g = c.createLinearGradient(x, 0, x + 32, 0); g.addColorStop(0, 'rgba(0,0,0,.42)'); g.addColorStop(.5, 'rgba(255,235,210,.22)'); g.addColorStop(1, 'rgba(0,0,0,.42)'); c.fillStyle = g; c.fillRect(x, 0, 32, w); } if (base !== '#888') for (let i = 0; i < 150; i++) { const x = R() * w, y = R() * w, l = 30 + R() * 200, g = c.createLinearGradient(0, y, 0, y + l); g.addColorStop(0, `rgba(${['64,28,14', '150,92,56', '70,88,86'][i % 3]},${R() * .5})`); g.addColorStop(1, 'rgba(80,40,20,0)'); c.fillStyle = g; c.fillRect(x, y, 5 + R() * 34, l); } for (const y of [20, 260]) for (let x = 16; x < w; x += 64) { c.fillStyle = '#2c201b'; c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); } }); t.wrapS = t.wrapT = T.RepeatWrapping; return t; });
function deadTree(x, z, s, R, out) { const grow = (px, py, pz, a, b, len, r, d) => { const qx = px + Math.cos(a) * Math.sin(b) * len, qy = py + Math.cos(b) * len, qz = pz + Math.sin(a) * Math.sin(b) * len; out.push([px, py, pz, qx, qy, qz, r]); if (d) for (let k = 0; k < 2 + (R() < .4); k++) grow(qx, qy, qz, a + R() * 4 - 2, b + R() * .9 - .15, len * (.6 + R() * .2), r * .6, d - 1); }; grow(x, 0, z, R() * 6, R() * .15, s * 2.2, s * .12, 3); }
function makeGround() {
  const g = new T.Group(), R = rng(5), ground = earthTex().clone(); ground.repeat.set(70, 70); ground.needsUpdate = true;
  const DX = 62, DZ = -150, SX = -17, SZ = -19; // dome and shed
  const plane = new T.PlaneGeometry(2400, 2400, 120, 120).rotateX(-Math.PI / 2), q = plane.attributes.position, col = [], K = new T.Color(), ramp = (d, a, b) => Math.min(1, Math.max(0, (d - a) / b));
  for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i), d = Math.hypot(x, z); q.setY(i, (Math.sin(x * .013 + 1) * Math.cos(z * .017) * 6 + Math.sin(x * .041 + z * .03) * 2.2 + Math.sin(z * .07 - x * .02)) * ramp(d, 45, 160) * ramp(Math.hypot(x - DX, z - DZ), 62, 60) + Math.max(0, d - 620) * .16 * (.6 + .6 * Math.sin(x * .009 + 2) * Math.cos(z * .008))); K.setHSL(.055 + Math.sin(x * .02) * .01, .2, .5 + Math.sin(x * .05) * Math.cos(z * .043) * .1); col.push(K.r, K.g, K.b); }
  plane.setAttribute('color', new T.Float32BufferAttribute(col, 3)); plane.computeVertexNormals();
  const floor = mesh(plane, new T.MeshStandardMaterial({ map: ground, bumpMap: ground, bumpScale: 3, vertexColors: true, roughness: 1, envMapIntensity: .4 }), 0, -.16); floor.castShadow = false; g.add(floor);
  const flat = (geo, m, y, x = 0, z = 0) => { const o = new T.Mesh(geo, m); o.rotation.x = -Math.PI / 2; o.position.set(x, y, z); o.receiveShadow = true; g.add(o); return o; };
  flat(new T.PlaneGeometry(36, 48), memo('apron', () => shared(new T.MeshStandardMaterial({ map: concrete(), roughness: 1, color: '#a89a8c' }))), -.1, -3, -4);
  g.add(cyl(7, 7.6, .5, worn('#77716a', { roughness: 1 }), -.25)); flat(new T.CircleGeometry(6.98, 64), memo('padtop', () => shared(new T.MeshStandardMaterial({ map: concrete(), roughness: .95 }))), .006);
  flat(new T.CircleGeometry(5.4, 64), memo('scorch', () => shared(new T.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 1, map: canvasTex(256, 256, c => { const R2 = rng(2); for (let i = 0; i < 90; i++) { const a = R2() * 6.3, d = R2() * 46; blot(c, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 20 + R2() * 50, '#0e0b09'); } }) }))), .018);
  flat(new T.RingGeometry(5.6, 6.1, 64), memo('hazard', () => shared(new T.MeshStandardMaterial({ roughness: .9, map: (() => { const t = canvasTex(64, 64, c => { c.fillStyle = '#d99a22'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#211d1a'; c.beginPath(); c.moveTo(0, 0); c.lineTo(32, 0); c.lineTo(64, 32); c.lineTo(64, 64); c.fill(); }); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(14, 14); return t; })() }))), .014);
  // gantry, 11 tall at scale 1
  const L = [], w = .7, H = 11, cs = [[-w, -w], [w, -w], [w, w], [-w, w]]; for (let j = 0; j < H; j++) for (let s = 0; s < 4; s++) { const a = cs[s], b = cs[(s + 1) % 4]; L.push([a[0], j, a[1], a[0], j + 1, a[1], .07], [a[0], j + 1, a[1], b[0], j + 1, b[1], .045], [a[0], j, a[1], b[0], j + 1, b[1], .035]); }
  const gantry = grp(beams(L, worn('#a8402c', { metalness: .4 })), ...[3.4, 7.2].map(y => grp(box(2.2, .12, .5, metal('#7c868a'), 1.6, y), box(.2, .5, .7, metal('#d99a22'), 2.6, y))), cable([[.5, 7.4, .3], [1.5, 6.4, .4], [2.6, 7.1, .3]], .05, WIRE.blk()), cable([[.5, 3.6, .3], [1.6, 2.8, .4], [2.6, 3.3, .3]], .05, WIRE.blk()), box(1.7, .1, 1.7, metal('#7c868a'), 0, H + .05), cyl(.03, .05, 2, metal('#999'), H + 1), ball(.1, glow('#ff3b2a', 3), 0, H + 2)); gantry.position.set(-4.6, 0, -1.6); g.add(gantry);
  for (const [x, z, a] of [[9, 6, 2.4], [-10, 7, .7], [10, -8, -2.3]]) g.add(at(grp(cyl(.1, .14, 7, metal('#59646a'), 3.5), box(1.5, .7, .25, metal('#394247'), 0, 7.1), box(1.3, .5, .05, glow('#ffe2b0', 2), 0, 7.1, .16)), x, 0, z, 0, a + Math.PI));
  // the shed from outside
  const rust = memo('corrugated', () => shared(new T.MeshStandardMaterial({ roughness: .9, metalness: .3, side: T.DoubleSide, map: corrugated('#9a6044'), bumpMap: corrugated('#888'), bumpScale: 5 })));
  const gable = new T.Shape(); gable.moveTo(-4, 0); gable.lineTo(4, 0); gable.lineTo(4, 5); gable.lineTo(0, 7.6); gable.lineTo(-4, 5); const wallG = new T.ExtrudeGeometry(gable, { depth: 10, bevelEnabled: false }).translate(0, 0, -5), uv = wallG.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * .25, uv.getY(i) * .25);
  const shed = grp(mesh(wallG, rust), ...[1, -1].map(s => at(box(5.1, .16, 11, worn('#5d4438', { metalness: .4 })), s * 2.12, 6.35, 0, 0, 0, -s * .576)), box(4.4, 4, .1, mat('#2a1b14'), 0, 2, 5.02), box(4, 3.7, .1, glow('#ffae5a', .45), 0, 1.9, 5.06), ...[-1, 1].map(s => at(box(2.1, 4, .16, rust), s * 3.1, 2, 5.5, 0, -s * .5)), cyl(.3, .3, 2.4, metal('#4b5459'), 7.2, 2, -2), box(3.4, .8, .1, hull('#2f6b58', { text: 'PELL & CO', rows: 1, cols: 3, font: 210 }), 0, 4.85, 5.1)); at(shed, SX, 0, SZ, 0, .62); g.add(shed);
  // skyline, pylons, wrecks, rubble and trees
  const B = new T.BoxGeometry(1, 1, 1).translate(0, .5, 0), tower = []; for (let i = 0; i < 105; i++) { const a = -2.95 + R() * 2.75, d = 260 + R() * 300, h = 18 + R() * R() * 150, lean = R() < .24 ? (R() - .5) * .5 : 0, x = Math.cos(a) * d, z = Math.sin(a) * d; tower.push([x, -3, z, 14 + R() * 22, h, 14 + R() * 20, lean, R() * 3, lean * .7, ['#c0a292', '#9c8274', '#d3b29c'][i % 3]]); if (R() < .5) tower.push([x + 12, -3, z + 6, 9 + R() * 10, h * (.3 + R() * .5), 10, 0, R(), 0, '#8a7064']); }
  const city = copies(B, facade(), tower); city.castShadow = false; g.add(city);
  const poles = []; for (let i = 0; i < 9; i++) { const x = -150 + i * 46, z = -118 - i * 7, t = i === 4 ? 9 : 0; if (Math.hypot(x - DX, z - DZ) < 55) continue; for (const s of [-2.4, 2.4]) poles.push([x + s, 0, z, x + s * .25 + t, 24, z, .3]); poles.push([x - 7 + t, 20, z, x + 7 + t, 20, z, .28], [x - 5 + t, 16, z, x + 5 + t, 16, z, .25]); for (let k = 0; k < 6; k++) poles.push([x - 2.4 + k * .35 + t * k / 6, k * 4, z, x + 2.4 - k * .35 + t * k / 6, k * 4 + 4, z, .14]); } g.add(beams(poles, metal('#4e4640', { roughness: .8 }), 4));
  const clear = (x, z) => Math.hypot(x - DX, z - DZ) > 52 && Math.hypot(x - SX, z - SZ) > 12 && !(Math.cos(Math.atan2(z, x) - 1.2) > .75 && Math.hypot(x, z) < 60);
  const trees = []; for (let i = 0; i < 46; i++) { const a = R() * 6.283, d = 20 + R() * 130, x = Math.cos(a) * d, z = Math.sin(a) * d; if (clear(x, z)) deadTree(x, z, 1 + R() * 1.5, R, trees); } g.add(beams(trees, worn('#4a3528', { roughness: 1 }), 5));
  const rocks = [], cars = [], tops = [], wheels = []; for (let i = 0; i < 260; i++) { const a = R() * 6.283, d = 11 + R() * R() * 170, s = .15 + R() * R() * 1.5; rocks.push([Math.cos(a) * d, s * .1 - .1, Math.sin(a) * d, s, s * .6, s * .8, R() * 3, R() * 3, 0, ['#6b4a38', '#4d372c', '#7d5a45'][i % 3]]); }
  for (let i = 0; i < 30; i++) { const a = R() * 6.283, d = 20 + R() * 75, x = Math.cos(a) * d, z = Math.sin(a) * d, ry = R() * 6, c = ['#8d4a30', '#5f6e6c', '#a5803c', '#6f4d3d'][i % 4]; if (!clear(x, z)) continue; cars.push([x, .25, z, 2, .7, 4.4, 0, ry, 0, c]); tops.push([x, .9, z, 1.7, .6, 2.2, 0, ry, 0, c]); for (const [wx, wz] of [[1, 1.4], [-1, 1.4], [1, -1.4]]) wheels.push([x + Math.cos(ry) * wx + Math.sin(ry) * wz, .3, z - Math.sin(ry) * wx + Math.cos(ry) * wz, .38, .26, .38, 0, ry, Math.PI / 2]); }
  g.add(copies(new T.IcosahedronGeometry(1, 0), mat('#fff', { roughness: 1, flatShading: true }), rocks), copies(B, worn('#fff', { metalness: .3 }), cars), copies(B, worn('#ddd', { metalness: .3 }), tops), copies(new T.CylinderGeometry(1, 1, 1, 14), mat('#1b1817', { roughness: 1 }), wheels));
  const old = grp(...tank({ r: 3, l: 20 }, hull('#d8d2c4', { text: 'ORBITAL', dirt: 2.4, rows: 6, cols: 10 })), ...around(4, 3, () => box(3, 4, .2, worn('#9b3a2a'), 1, -7))); at(old, 40, 1.2, -52, .1, .5, 1.42); g.add(old);
  const dome = geodesic(40, 3); dome.position.set(DX, 0, DZ); const lit = new T.PointLight('#7fffd0', 2600, 200, 2); lit.position.y = 16; dome.add(lit, ...around(3, 42, () => at(cyl(4, 4, 16, hull('#8d979b', { rows: 2 })), 4, 0, 0, 0, 0, Math.PI / 2)));
  const beam = new T.Mesh(new T.CylinderGeometry(14, 37, 210, 40, 1, true), addShader({}, FACE, 'varying vec3 q,n,e; void main(){ float a=pow(abs(dot(n,e)),2.)*pow(1.-(q.y+105.)/210.,2.2)*.045; gl_FragColor=vec4(vec3(.25,1.,.72)*a,1.); }')); beam.position.y = 118; dome.add(beam); g.add(dome);
  bake(gantry); bake(dome); bake(shed); Object.assign(g.userData, { gantry, dome, shed }); return bake(g, [gantry, dome, shed]);
}

// ---- Inside the shed. Room is 10 high at scale 1, open at the front, the rocket stands at the origin. ----
const poster = (w, h, draw) => new T.MeshStandardMaterial({ roughness: .95, envMapIntensity: .3, map: canvasTex(w, h, draw) });
function makeShed() {
  const g = new T.Group(), R = rng(17), Z = -6.5, X = 10.5, wood = memo('wood', () => shared(new T.MeshStandardMaterial({ roughness: .9, envMapIntensity: .3, map: canvasTex(512, 512, c => { c.fillStyle = '#8a5f3c'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 700; i++) { c.fillStyle = `rgba(${R() < .5 ? '48,26,12' : '196,148,98'},${R() * .25})`; c.fillRect(R() * 512 - 100, R() * 512, 80 + R() * 340, 1 + R() * 2.4); } for (let y = 0; y < 512; y += 128) { c.fillStyle = '#2c180c'; c.fillRect(0, y, 512, 4); } }) })));
  const wall = memo('tin', () => shared(new T.MeshStandardMaterial({ map: corrugated('#7f5a48'), bumpMap: corrugated('#888'), bumpScale: 6, roughness: .85, metalness: .25, envMapIntensity: .3 })));
  const slab = (w, h, x, y) => { const o = box(w, h, .2, wall, x, y, Z), uv = o.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 6, uv.getY(i) * h / 6); g.add(o); return o; };
  const fl = new T.Mesh(new T.PlaneGeometry(2 * X + 10, 30), memo('shedfloor', () => shared(new T.MeshStandardMaterial({ map: concrete(), roughness: .6, color: '#8d8378', envMapIntensity: .35 })))); fl.rotation.x = -Math.PI / 2; fl.position.z = 8; fl.receiveShadow = true; g.add(fl);
  // back wall around a wide window
  const wx = 4.4, wy = 5.6, ww = 5, wh = 3.4, l = wx - ww / 2, r = wx + ww / 2; slab(l + X, 10, (l - X) / 2, 5); slab(X - r, 10, (X + r) / 2, 5); slab(ww, wy - wh / 2, wx, (wy - wh / 2) / 2); slab(ww, 10 - wy - wh / 2, wx, (10 + wy + wh / 2) / 2);
  for (const s of [-1, 1]) { const o = slab(22, 10, 0, 0); o.position.set(s * X, 5, Z + 11); o.rotation.y = Math.PI / 2; }
  const timbers = []; for (const x of [-X + .3, -5.2, 0, X - .3]) timbers.push([x, 5, Z + .25, .32, 10, .32]); for (const z of [2, 7, 12]) for (const s of [-1, 1]) timbers.push([s * (X - .25), 5, Z + z, .32, 10, .32]); for (const z of [-5, -1, 3]) timbers.push([0, 9.7, z, 2 * X, .42, .36]); timbers.push([0, 9.3, Z + .3, 2 * X, .36, .3], [wx, wy - wh / 2 - .1, Z + .2, ww + .5, .22, .5], [wx, wy + wh / 2 + .1, Z + .15, ww + .5, .22, .3], [wx, wy, Z + .1, ww, .1, .16]); for (const x of [l, wx, r]) timbers.push([x, wy, Z + .1, .14, wh, .2]);
  g.add(copies(new T.BoxGeometry(1, 1, 1), wood, timbers), box(2 * X, .2, 22, mat('#2a1d17', { roughness: 1, envMapIntensity: .3 }), 0, 10.1, Z + 11));
  // dusk outside: haze, broken city, the dome
  const view = new T.Mesh(new T.PlaneGeometry(ww + 3, wh + 2), new T.MeshBasicMaterial({ map: canvasTex(1024, 720, (c, w, h) => { const s = c.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#54595c'); s.addColorStop(.45, '#c08058'); s.addColorStop(.72, '#f2b27a'); s.addColorStop(1, '#8a5a40'); c.fillStyle = s; c.fillRect(0, 0, w, h); const su = c.createRadialGradient(300, 440, 0, 300, 440, 300); su.addColorStop(0, '#fff1cf'); su.addColorStop(.13, '#ffd08acc'); su.addColorStop(1, '#ffb06000'); c.fillStyle = su; c.fillRect(0, 0, w, h); for (let k = 0; k < 2; k++) { c.fillStyle = ['#a87055', '#7b4f3e'][k]; for (let i = 0; i < 26; i++) { const t = 60 + R() * (190 - k * 70); c.fillRect(i * 42 + R() * 20 - 20, 525 + k * 25 - t, 20 + R() * 24, t + 200); } } c.fillStyle = '#5d3b2d'; c.fillRect(0, 548, w, 200);
    const d = c.createRadialGradient(660, 560, 20, 660, 560, 190); d.addColorStop(0, '#d9fff0'); d.addColorStop(.6, '#5fd8b0'); d.addColorStop(1, '#2f9c80'); c.fillStyle = d; c.beginPath(); c.arc(660, 570, 165, Math.PI, 0); c.fill(); c.fillStyle = '#2c7a4c'; for (let i = 0; i < 16; i++) { c.beginPath(); c.arc(525 + i * 18, 562 - R() * 22, 8 + R() * 14, Math.PI, 0); c.fill(); } c.strokeStyle = '#e8fff6aa'; c.lineWidth = 3; for (let i = -2; i < 3; i++) { c.beginPath(); c.ellipse(660, 570, Math.abs(i) * 70 + 8, 165, 0, Math.PI, 0); c.stroke(); } for (const y of [45, 95, 135]) { const q = Math.sqrt(165 * 165 - y * y); c.beginPath(); c.moveTo(660 - q, 570 - y); c.lineTo(660 + q, 570 - y); c.stroke(); } }) })); view.position.set(wx, wy, Z - .9); view.material.color.setScalar(1.25); g.add(view);
  const pane = new T.Mesh(new T.PlaneGeometry(ww, wh), glass('#f5d9b8', { opacity: .1 })); pane.position.set(wx, wy, Z); g.add(pane);
  const A = [l, wy + 1.6, Z], Bq = [r, wy + 1.6, Z], Cq = [r, wy - 1.6, Z], Dq = [l, wy - 1.6, Z], far = p => [p[0] - 8, p[1] - 5.2, p[2] + 9], sides = [[A, Bq], [Dq, Cq], [A, Dq], [Bq, Cq]], sh = new T.BufferGeometry(); sh.setAttribute('position', new T.Float32BufferAttribute(sides.flatMap(([p, q]) => [...p, ...q, ...far(q), ...p, ...far(q), ...far(p)]), 3)); sh.setAttribute('k', new T.Float32BufferAttribute(sides.flatMap(() => [1, 1, 0, 1, 0, 0]), 1)); g.add(new T.Mesh(sh, addShader({}, 'attribute float k; varying float a; void main(){ a=k; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', 'varying float a; void main(){ gl_FragColor=vec4(vec3(1.,.55,.28)*a*a*.04,1.); }')));
  // long bench: electronics at one end, rocket clutter at the other
  const bx = -5.8, bz = Z + 1.5, mini = (id, x, y, z, s, rz = 0) => { const o = shape(id); o.scale.setScalar(s); g.add(at(o, x, y, z, 0, R() * 3, rz)); };
  g.add(box(7.6, .28, 1.9, wood, bx, 2.5, bz), ...[-3.5, 3.5].flatMap(x => [-.7, .7].map(z => box(.26, 2.4, .26, wood, bx + x, 1.2, bz + z))), box(7.2, .12, 1.6, wood, bx, .7, bz)); mini('bottle', bx + 3.2, 3.48, bz - .2, .98); mini('sugar', bx + 2.3, 3.1, bz + .2, 1.2); mini('foam', bx - 3.2, 3.15, bz + .3, .85); mini('bottle', bx + 1.9, 1.2, bz, .78, 1.57); mini('tube', bx - .6, 1.22, bz, .7, 1.57);
  const screen = memo('cad', () => shared(new T.MeshStandardMaterial({ color: '#000', emissive: '#fff', emissiveIntensity: 1.7, roughness: .2, emissiveMap: canvasTex(640, 400, (c, w, h) => { const Q = rng(40); c.fillStyle = '#04201c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#0d4038'; c.lineWidth = 1; for (let i = 0; i < w; i += 20) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, h); c.moveTo(0, i); c.lineTo(w, i); c.stroke(); } c.strokeStyle = '#7fd6c2'; c.lineWidth = 3; c.strokeRect(40, 50, 330, 300); for (let i = 0; i < 16; i++) { let x = 60 + Math.floor(Q() * 15) * 20, y = 70 + Math.floor(Q() * 13) * 20; c.strokeStyle = i % 3 ? '#4fb89c' : '#ff9a5c'; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 3; k++) { if (k % 2) x = 60 + Math.floor(Q() * 15) * 20; else y = 70 + Math.floor(Q() * 13) * 20; c.lineTo(x, y); } c.stroke(); } c.fillStyle = '#0b3d34'; for (const [x, y, a, b] of [[90, 90, 90, 60], [230, 110, 100, 100], [110, 230, 70, 90], [250, 260, 90, 50]]) { c.fillRect(x, y, a, b); c.strokeStyle = '#c8fff0'; c.strokeRect(x, y, a, b); } c.fillStyle = '#c8fff0'; c.font = '700 26px monospace'; c.fillText('drone r7', 400, 80); c.font = '20px monospace'; ['motors 4', 'laser ok', 'arm ok', 'heat 61 C', 'lift 3.2', '', 'rule check', '0 faults'].forEach((s, i) => c.fillText(s, 400, 125 + i * 28)); c.strokeStyle = '#ff9a5c'; c.beginPath(); c.moveTo(400, 370); for (let i = 0; i < 20; i++) c.lineTo(400 + i * 11, 355 - Q() * 30); c.stroke(); }) })));
  g.add(at(grp(box(2, 1.3, .1, mat('#23292b')), at(new T.Mesh(new T.PlaneGeometry(1.84, 1.15), screen), 0, 0, .055), box(.14, .5, .1, metal('#59646a'), 0, -.8, -.05), box(.8, .06, .5, metal('#59646a'), 0, -1.05)), bx - .1, 3.76, bz - .35, -.06, .12), at(box(1.4, .07, .5, mat('#33403f')), bx - .1, 2.69, bz + .6, 0, .05), copies(new T.BoxGeometry(1, 1, 1), mat('#cfd8d2'), Array.from({ length: 48 }, (_, i) => [bx - .71 + i % 12 * .11, 2.74, bz + .44 + Math.floor(i / 12) * .11, .085, .04, .085])), at(board(1.1, .8, 9), bx + 1.35, 2.7, bz + .35, 0, .25), at(board(.7, .5, 12), bx - 1.7, 2.7, bz + .5, 0, -.3), at(board(.5, .45, 20), bx - 2.3, 2.7, bz + .2, 0, .5),
    // oscilloscope, soldering iron, reels of wire
    at(grp(box(.9, .6, .6, hull('#3f6b66', { rows: 1, cols: 3 })), box(.42, .36, .02, glow('#58ffb0', .5), -.16, .04, .31), ...[0, 1, 2].map(i => at(cyl(.045, .045, .05, metal('#ccc')), .22, .15 - i * .15, .32, Math.PI / 2))), bx - 1.75, 2.96, bz - .4, 0, .3), at(cyl(.03, .05, .55, mat('#d9622b')), bx + .75, 2.95, bz + .1, .5, 0, .3), ...['red', 'teal', 'yel'].map((k, i) => at(cyl(.16, .16, .16, WIRE[k]()), bx + .95 + i * .2, 2.8, bz - .55, Math.PI / 2)), cable([[bx - 1.4, 2.72, bz - .1], [bx - .9, 2.68, bz + .75], [bx + .3, 2.72, bz + .85], [bx + .9, 2.74, bz + .5]], .018, WIRE.red()), cable([[bx - 1.5, 2.72, bz], [bx - 1.2, 2.66, bz + .5], [bx - .8, 2.7, bz + .3]], .018, WIRE.yel()),
    at(grp(cyl(.3, .36, .1, metal('#33403f')), beams([[0, 0, 0, .35, 1.1, 0, .035], [.35, 1.1, 0, -.35, 1.7, 0, .035]], metal('#33403f')), at(mesh(new T.ConeGeometry(.28, .36, 24, 1, true), mat('#d9622b', { side: T.DoubleSide })), -.45, 1.62, 0, 0, 0, -.5), ball(.09, glow('#ffd9a0', 2.5), -.5, 1.52)), bx + 2, 2.65, bz - .5));
  // pegboard of tools
  const steel = metal('#b9c1c4'), tz = Z + .4; g.add(box(6.4, 2.4, .1, mat('#6b4b34', { roughness: 1, envMapIntensity: .3 }), bx, 6.1, Z + .25));
  const wrench = s => grp(box(.11, s, .05, steel), at(mesh(new T.TorusGeometry(.14, .05, 6, 16, 4.6), steel), 0, s / 2 + .1, 0, 0, 0, -.7), at(mesh(new T.TorusGeometry(.1, .04, 6, 16), steel), 0, -s / 2 - .08, 0)), driver = c => grp(cyl(.03, .03, .7, steel, .3), cyl(.09, .07, .45, mat(c), -.25)), hammer = () => grp(box(.1, 1.3, .1, wood), box(.55, .22, .2, steel, 0, .68)), saw = () => grp(at(box(1.3, .32, .03, steel), .2, 0, 0, 0, 0, .06), box(.4, .5, .08, mat('#c93a2a'), -.6, 0));
  [[wrench(1.3), -2.8], [wrench(1.05), -2.3], [wrench(.8), -1.85], [hammer(), -1.1], [driver('#d9622b'), -.4], [driver('#3f9c82'), 0], [driver('#d99a22'), .4], [saw(), 1.6], [hammer(), 2.7]].forEach(([o, x], i) => g.add(at(o, bx + x, 6.1 + (i % 2) * .12, tz)));
  // shelf of jars on the right
  const sx = X - 1.4, jars = [], goo = [], jc = ['#d98a2b', '#3f9c82', '#b8452c', '#d9c27a', '#4d93bd']; for (const y of [3.2, 5, 6.8]) g.add(box(2.2, .14, 5.4, wood, sx, y, -2)); g.add(...[-4.6, .6].map(z => box(.16, 7, .16, metal('#59646a'), sx - .9, 3.5, z))); for (let i = 0; i < 22; i++) { const y = [3.2, 5, 6.8][i % 3], h = .5 + R() * .7, q = .17 + R() * .13, z = -4.3 + Math.floor(i / 3) * .66; jars.push([sx - .2, y + .07 + h / 2, z, q, h, q]); goo.push([sx - .2, y + .07 + h * .32, z, q * .86, h * .6, q * .86, 0, 0, 0, jc[i % 5]]); } g.add(copies(new T.CylinderGeometry(1, 1, 1, 18), glass('#dff5ef', { opacity: .28 }), jars), copies(new T.CylinderGeometry(1, 1, 1, 18), mat('#fff', { roughness: .3, emissive: '#3a2410', emissiveIntensity: .4 }), goo));
  // crates, barrels, the drone, and an exosuit that is not finished yet
  const crate = s => grp(box(s, s, s, wood), ...[-1, 1].map(k => box(s * 1.04, s * .14, s * 1.04, mat('#5c3d26', { envMapIntensity: .3 }), 0, k * s * .44))); g.add(at(crate(2), 6.6, 1, -3.9, 0, .2), at(crate(1.3), 8.6, .65, -1.6, 0, -.35), at(crate(1.5), -9.3, .75, .2, 0, .4)); const dr = droneModel(); dr.scale.setScalar(.95); g.add(at(dr, 6.6, 2.45, -3.8, 0, .6));
  const exo = exoModel(false); exo.scale.setScalar(1.75); g.add(at(grp(exo, beams([[-.9, 0, -.8, -.9, 4.2, -.8, .07], [.9, 0, -.8, .9, 4.2, -.8, .07], [-.9, 4.1, -.8, .9, 4.1, -.8, .07], [-.9, 2.9, -.8, .9, 2.9, -.8, .05], [0, 2.9, -.8, 0, 2.7, -.2, .06], [-.9, .1, -1.1, -.9, .1, .5, .07], [.9, .1, -1.1, .9, .1, .5, .07]], metal('#c98d22')), cable([[.3, 4.1, -.8], [.7, 3.4, -.5], [.2, 2.8, -.5]], .03, WIRE.red())), -6.4, .1, -1.6, 0, .7));
  for (const [x, z, c] of [[-9.3, 2.6, '#3f6b66'], [8.9, 2.2, '#c98d22'], [8.7, 3.9, '#a8402c']]) g.add(at(grp(cyl(.72, .72, 2, hull(c, { rows: 2, cols: 3, dirt: 2, text: 'FUEL' }), 1), ...[.1, 1, 1.9].map(y => ring(.73, .05, metal('#6b6f70'), y))), x, 0, z));
  // paper on the walls
  const P1 = poster(360, 500, (c, w, h) => { c.fillStyle = '#e2d3b0'; c.fillRect(0, 0, w, h); c.fillStyle = '#1d4a40'; c.beginPath(); c.arc(w / 2, 250, 120, Math.PI, 0); c.fill(); c.fillStyle = '#c8402a'; c.textAlign = 'center'; c.font = '900 150px "Barlow Condensed","Arial Narrow",sans-serif'; c.fillText('120', w / 2, 388); c.fillStyle = '#1d2a28'; c.font = '700 44px "Barlow Condensed",sans-serif'; c.fillText('of us left', w / 2, 444); c.fillText('Every bolt counts', w / 2, 78, 320); });
  const P2 = poster(700, 440, (c, w, h) => { c.fillStyle = '#243c38'; c.fillRect(0, 0, w, h); c.strokeStyle = c.fillStyle = '#dbe8de'; c.lineWidth = 3; c.globalAlpha = .85; c.beginPath(); c.moveTo(150, 90); c.quadraticCurveTo(195, 150, 190, 300); c.lineTo(110, 300); c.quadraticCurveTo(105, 150, 150, 90); c.moveTo(110, 260); c.lineTo(75, 330); c.lineTo(112, 300); c.moveTo(190, 260); c.lineTo(225, 330); c.lineTo(188, 300); c.stroke(); c.setLineDash([8, 9]); c.beginPath(); c.moveTo(190, 120); c.bezierCurveTo(330, -20, 520, 50, 585, 190); c.stroke(); c.setLineDash([]); c.beginPath(); c.arc(600, 245, 52, 0, 7); c.stroke(); c.font = '30px "Segoe Print",cursive'; c.fillText('up = good', 255, 190); c.fillText('Moon?', 555, 340); c.fillText('dv = ve ln(m0/m1)', 250, 290); c.fillText('do NOT shake', 255, 380); });
  g.add(at(new T.Mesh(new T.PlaneGeometry(1.5, 2.1), P1), -1.1, 6, Z + .14, 0, 0, .03), at(new T.Mesh(new T.PlaneGeometry(3.3, 2.1), P2), -X + .2, 5, -2.2, 0, Math.PI / 2, 0));
  // turntable, string lights, lamp, dust
  const table = grp(cyl(2.7, 2.8, .16, hull('#59646a', { rows: 1, cols: 12 }), -.07), ring(2.7, .05, metal('#d99a22'), 0)); g.add(table);
  const bulbs = [], wire = []; for (let k = 0; k < 2; k++) { let prev = null; for (let i = 0; i <= 18; i++) { const x = -X + i * 2 * X / 18, z = [Z + .9, -1.5][k], y = 9.2 - Math.sin(i % 6 / 6 * Math.PI) * .7; if (prev) wire.push([...prev, x, y, z, .018]); prev = [x, y, z]; bulbs.push([x, y - .14, z, .09, .12, .09]); } } g.add(beams(wire, mat('#1c1714'), 4), copies(new T.SphereGeometry(1, 10, 8), glow('#ffb35c', 2), bulbs));
  const lampArm = grp(cyl(.025, .025, 1, mat('#1c1714'), -.5), mesh(new T.ConeGeometry(.8, .5, 32, 1, true), mat('#2f6b58', { side: T.DoubleSide, metalness: .3, roughness: .4 }), 0, -1.1), ball(.17, glow('#ffdba6', 3), 0, -1.25)); lampArm.position.set(0, 9.9, 1.2); g.add(lampArm);
  // lights here have no falloff, so they keep their strength when the room is scaled up for big rockets
  const lamp = new T.SpotLight('#ffc98c', 3.3, 0, .9, .75, 0); lamp.position.set(1.6, 9.4, 6); lamp.target.position.set(-.5, 2, -1); lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.bias = -.0004; lamp.shadow.normalBias = .03; g.add(lamp, lamp.target);
  const aim = (color, k, x, y, z) => { const o = new T.DirectionalLight(color, k); o.position.set(x, y, z); o.target.position.set(0, 2, 0); g.add(o, o.target); }; aim('#ff9a5e', .9, 8, 7, -6); aim('#7fd6c2', .55, -8, 5, 7); g.add(new T.HemisphereLight('#ffd0a0', '#33302f', .75));
  const N = 260, motes = new Float32Array(N * 3); for (let i = 0; i < N; i++) { motes[i * 3] = (R() - .5) * 18; motes[i * 3 + 1] = R() * 9; motes[i * 3 + 2] = -6 + R() * 12; } const mg = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(motes, 3)); g.add(new T.Points(mg, new T.PointsMaterial({ map: dot, size: 2.2, sizeAttenuation: false, color: '#ffcf96', transparent: true, opacity: .35, depthWrite: false, blending: T.AdditiveBlending })));
  bake(g, [table, lampArm]);
  return { group: g, lamp, table, setScale: s => g.scale.setScalar(s), tick: t => { lampArm.rotation.z = Math.sin(t * .9) * .035; for (let i = 0; i < N; i++) { motes[i * 3] += Math.sin(t * .4 + i) * .0016; motes[i * 3 + 1] += .0015 + Math.sin(t * .3 + i * 2) * .001; if (motes[i * 3 + 1] > 9) motes[i * 3 + 1] = 0; } mg.attributes.position.needsUpdate = true; } };
}

// ---- Landmarks pass the ship as it reaches their height. s is size in camera distances. ----
const striped = (cols, spots) => canvasTex(1024, 512, (c, w, h) => { const R = rng(cols.length * 9 + 2); let y = 0, i = 0; while (y < h) { const k = 10 + R() * 42; c.fillStyle = cols[i++ % cols.length]; c.fillRect(0, y, w, k + 1); y += k; } for (let k = 0; k < 520; k++) { c.fillStyle = `rgba(${R() < .5 ? '255,244,220' : '90,50,30'},${R() * .16})`; c.beginPath(); c.ellipse(R() * w, R() * h, 20 + R() * 130, 1 + R() * 5, 0, 0, 7); c.fill(); } c.globalAlpha = .45; for (const [x, yy, rx, ry, f] of spots || []) for (let q = 3; q > 0; q--) { c.fillStyle = q === 3 ? '#fff0d8' : f; c.beginPath(); c.ellipse(x * 2, yy * 2, rx * (1 + q * .25), ry * (1 + q * .25), 0, 0, 7); c.fill(); } });
const cratered = (base, a, b) => canvasTex(1024, 512, (c, w, h) => { const R = rng(base.charCodeAt(1) * 7 + base.charCodeAt(3)); c.fillStyle = base; c.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) blot(c, R() * w, R() * h, 30 + R() * 110, i % 2 ? a : b); for (let i = 0; i < 420; i++) { const x = R() * w, y = R() * h, r = 2 + R() * R() * 26, st = 1 / Math.max(.35, Math.sin(y / h * Math.PI)); c.fillStyle = a + '88'; c.beginPath(); c.ellipse(x, y, r * st, r, 0, 0, 7); c.fill(); c.strokeStyle = b + 'aa'; c.lineWidth = 1 + r * .12; c.beginPath(); c.ellipse(x, y, r * st, r, 0, 2.4, 5.4); c.stroke(); } });
const planet = t => ball(.5, new T.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 3, roughness: 1, envMapIntensity: .15, fog: false }));
const dot = canvasTex(64, 64, c => { const r = c.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.3, '#fffc'); r.addColorStop(1, '#fff0'); c.fillStyle = r; c.fillRect(0, 0, 64, 64); });
const halo = (color, s) => { const o = new T.Sprite(new T.SpriteMaterial({ map: dot, color, transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending })); o.scale.setScalar(s); return o; };
// thin lit shell of air around a planet of radius r
const airShell = (r, color) => new T.Mesh(new T.SphereGeometry(r * 1.06, 48, 32), new T.ShaderMaterial({ side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { c: { value: new T.Color(color) } }, vertexShader: FACE, fragmentShader: 'varying vec3 q,n,e; uniform vec3 c; void main(){ float k=clamp(-dot(n,e)*2.6,0.,1.); gl_FragColor=vec4(c*k*k*1.1,1.); }' }));
function galaxy(c1, c2, arms = 2, n = 9000) {
  const pos = [], col = [], a = new T.Color(c1), b = new T.Color(c2), pink = new T.Color('#ff7aa0'), q = new T.Color(), R = rng(arms * 41 + n);
  for (let i = 0; i < n; i++) { const r = Math.pow(R(), .8) * .5, t = r * 13 + (i % arms) * Math.PI * 2 / arms, k = .02 + r * .11, g = () => (R() + R() - 1) * k; pos.push(Math.cos(t) * r + g(), g() * .3 + (r < .08 ? g() * 1.5 : 0), Math.sin(t) * r + g()); q.lerpColors(a, b, r * 2); if (i % 23 === 0) q.copy(pink); const f = .35 + R() * .9; col.push(q.r * f, q.g * f, q.b * f); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  const wash = halo(c2, .9); wash.material.opacity = .25; return grp(new T.Points(g, new T.PointsMaterial({ size: 2.6, sizeAttenuation: false, map: dot, vertexColors: true, transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending })), halo(c1, .35), halo(c1, .15), wash);
}
const puffTex = () => memo('puff', () => canvasTex(256, 256, c => { const R = rng(77); for (let i = 0; i < 70; i++) { const a = R() * 6.3, d = R() * 62, x = 128 + Math.cos(a) * d * 1.2, y = 140 + Math.sin(a) * d * .6, r = 20 + R() * 34, g = c.createRadialGradient(x, y - r * .3, 0, x, y, r), v = y < 135 ? '255,226,198' : '176,128,108'; g.addColorStop(0, `rgba(${v},.34)`); g.addColorStop(1, `rgba(${v},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); } }));
const cloud = k => grp(...[[0, 0, 1], [.42, -.05, .7], [-.4, -.04, .75]].map(([x, y, s], i) => { const o = new T.Sprite(new T.SpriteMaterial({ map: puffTex(), transparent: true, depthWrite: false, opacity: .8, rotation: (k + i) * .5 % .6 - .3 })); o.position.set(x, y, i * .03); o.scale.set(s * 1.4, s * .8, 1); return o; }));
const satellite = plain => grp(box(.2, .2, .32, plain ? hull('#e9eae4', { rows: 2, cols: 3 }) : foil()), ...[-.46, .46].map(x => box(.6, .015, .26, solar(), x)), turn([[.01, 0], [.08, .01], [.14, .06]], mat('#f2f3ee', { side: T.DoubleSide }), .14), ball(.02, glow('#ff6a3a', 3), 0, .2));
// A lumpy, cratered asteroid about 1 unit in radius
function rockModel(seed = 1) {
  const R = rng(seed * 7919), geo = new T.IcosahedronGeometry(1, 24), q = geo.attributes.position, v = new T.Vector3(), col = [], K = new T.Color(), ax = [1 + R() * .3, .7 + R() * .25, .75 + R() * .3], f = Array.from({ length: 9 }, () => [R() * 6, R() * 6, R() * 6, 1.3 + R() * 2]), pits = Array.from({ length: 26 }, () => [new T.Vector3(R() - .5, R() - .5, R() - .5).normalize(), .07 + R() * R() * .5]);
  for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i).normalize(); let h = 1, sh = 0; f.forEach(([a, b, c, k], j) => { k *= 1 + j * .55; h += Math.sin(v.x * k + a) * Math.sin(v.y * k + b) * Math.sin(v.z * k + c) * .2 / (1 + j * .6); }); for (const [p, r] of pits) { const d = v.distanceTo(p) / r; if (d < 1.3) { h += r * (d < 1 ? (d * d - 1) * .5 + .08 : .08 * (1.3 - d) / .3); sh -= d < 1 ? .1 * (1 - d) : -.05; } } q.setXYZ(i, v.x * h * ax[0], v.y * h * ax[1], v.z * h * ax[2]); K.setHSL(.07 + Math.sin(v.x * 3 + seed) * .015, .1, Math.max(.04, .15 + sh * 1.3 + (h - 1) * .25 + R() * .03)); col.push(K.r, K.g, K.b); }
  geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  // the sphere's corners are not shared between faces, so average normals by position for a smooth surface
  geo.computeVertexNormals(); const nn = geo.attributes.normal, sum = new Map(), key = i => `${q.getX(i).toFixed(4)},${q.getY(i).toFixed(4)},${q.getZ(i).toFixed(4)}`; for (let i = 0; i < q.count; i++) { const k = key(i), s = sum.get(k) || sum.set(k, new T.Vector3()).get(k); s.add(v.fromBufferAttribute(nn, i)); } for (const s of sum.values()) s.normalize(); for (let i = 0; i < q.count; i++) { const s = sum.get(key(i)); nn.setXYZ(i, s.x, s.y, s.z); }
  return grp(mesh(geo, mat('#fff', { vertexColors: true, roughness: 1, envMapIntensity: .2, fog: false })));
}
const LANDMARKS = () => [
  ...[[700, -1.3], [1100, 1.2], [1500, -.7], [1900, 1.5], [2400, -1.5], [3200, .9], [4500, -1.2], [6500, 1.4]].map(([h, x], i) => ({ at: h, x, z: -1.1 + i % 3 * .3, s: 1.3, o: cloud(i) })),
  { at: 450, x: .95, z: -.9, s: .55, o: grp(turn([[.01, .68], [.25, .62], [.41, .32], [.34, 0], [.14, -.2], [.1, -.24]], hull('#c9a23c', { stripe: '#a8402c', sy: .4, rows: 3, cols: 14, metalness: 0, rough: .8 })), box(.17, .13, .17, worn('#7a5234'), 0, -.46), beams([[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([a, b]) => [a * .1, -.24, b * .1, a * .08, -.4, b * .08, .006]), mat('#333'))) },
  { at: 11e3, x: .9, z: -1, s: .9, o: grp(at(turn([[.01, .55], [.05, .48], [.075, .3], [.075, -.25], [.03, -.5], [.01, -.55]], hull('#d8d2c4', { text: 'GHOST AIR', dirt: 2, rows: 3 })), 0, 0, 0, 0, 0, Math.PI / 2), box(.2, .015, 1.05, worn('#b5b0a6', { metalness: .4 })), box(.1, .22, .015, worn('#a8402c'), .47, .12), ...[-.28, .28].map(z => at(cyl(.035, .03, .16, metal('#6f7a80')), -.05, -.05, z, 0, 0, Math.PI / 2))) },
  { at: 3e4, x: -.9, z: -.8, s: .55, o: grp(turn([[.01, .62], [.3, .5], [.37, .25], [.22, -.05], [.03, -.22]], glass('#f2f4ee', { opacity: .6 })), cyl(.005, .005, .3, mat('#999'), -.37), box(.11, .11, .11, hull('#d9622b', { rows: 1, cols: 2 }), 0, -.55), ball(.015, glow('#ff6a3a', 3), 0, -.48)) },
  { at: 4.08e5, x: 1, z: -1, s: 1.1, o: grp(...[0, .18, -.18].map(y => cyl(.065, .065, .17, hull('#d5d2c8', { rows: 1, cols: 4, dirt: 2 }), y)), ...[-.62, -.42, .42].map(x => box(.15, .62, .008, solar(), x)), at(box(.15, .5, .008, solar()), .66, -.1, 0, .2, .3, .5), box(1.2, .03, .03, metal('#aab2b5')), at(cyl(.05, .05, .2, hull('#d5d2c8', { rows: 1, cols: 4, dirt: 2 })), .14, .1, 0, 0, 0, 1.57)) },
  { at: 2.02e7, x: -1, z: -.8, s: .6, o: satellite(false) },
  { at: 3.844e8, x: 1.1, z: -1.4, s: 1.5, o: planet(cratered('#a9a49c', '#6f6a64', '#d6d1c6')) },
  { at: 7.8e10, x: -1.2, z: -1.5, s: 1.5, o: grp(planet(cratered('#b0562f', '#74331f', '#d8855a')), airShell(.5, '#d9824e')) },
  { at: 6.29e11, x: 1.6, z: -2, s: 2.8, o: grp(planet(striped(['#c79a70', '#e9d3b4', '#a36a48', '#dcb98e', '#8d5a40'], [[330, 165, 74, 34, '#b0452c']])), airShell(.5, '#a8815c')) },
  { at: 1.28e12, x: -1.5, z: -2, s: 2, o: (() => { const geo = new T.RingGeometry(.64, 1.16, 128, 1), q = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < q.count; i++) uv.setXY(i, (Math.hypot(q.getX(i), q.getY(i)) - .64) / .52, .5); const r = new T.Mesh(geo, new T.MeshStandardMaterial({ side: T.DoubleSide, transparent: true, roughness: 1, fog: false, depthWrite: false, map: canvasTex(512, 4, (c, w) => { const R = rng(6); for (let x = 0; x < w; x += 3) { c.fillStyle = `rgba(${200 + R() * 40 | 0},${175 + R() * 30 | 0},${135 + R() * 30 | 0},${x > 300 && x < 325 ? .03 : .25 + R() * .7})`; c.fillRect(x, 0, 3, 4); } }) })); r.rotation.x = 1.25; return grp(planet(striped(['#dcc48e', '#c9ac76', '#eddcb4', '#d3b682'])), r, airShell(.5, '#9c8458')); })() },
  { at: 5.76e12, x: 1, z: -1.2, s: .8, o: planet(cratered('#c4a184', '#75523e', '#eddccb')) },
  { at: 2.5e13, x: -.8, z: -.7, s: .6, o: satellite(true) },
  { at: 3e14, x: .9, z: -1, s: .6, o: (() => { const r = rockModel(5); r.scale.setScalar(.4); return grp(r, halo('#4f8aa0', 1.3)); })() },
  { at: 4.25 * LY, x: -1.2, z: -1.6, s: 1.3, o: grp(ball(.36, new T.MeshBasicMaterial({ color: new T.Color('#ff8a5a').multiplyScalar(2.2), fog: false })), halo('#ff5a2a', 2.2), halo('#ffb080', 1.1)) },
  { at: 430 * LY, x: 1.2, z: -1.6, s: 1, o: grp(ball(.25, new T.MeshBasicMaterial({ color: new T.Color('#cfe4ff').multiplyScalar(2.5), fog: false })), halo('#5f9dff', 2.6), halo('#ffffff', .9)) },
  { at: 1200 * LY, x: -1.1, z: -1.4, s: 1.5, o: grp(planet(cratered('#2f7f78', '#1d5a46', '#8fd0a0')), airShell(.5, '#6fe0cc')) },
  { at: 26e3 * LY, x: 1, z: -2, s: 3, tilt: 1, o: galaxy('#ffe0a8', '#7fa8ff', 4) },
  { at: 2.5e6 * LY, x: -1.2, z: -2, s: 2.6, tilt: .7, o: galaxy('#fff0d0', '#a89cff', 2) },
  { at: 5.4e7 * LY, x: 1.3, z: -2, s: 2, tilt: 1.2, o: galaxy('#ffd0b0', '#59e0d0', 3) },
  { at: 1e9 * LY, x: -1.2, z: -2, s: 2, tilt: .4, o: galaxy('#ffffff', '#ff7fae', 2) },
  { at: 4.65e10 * LY, x: 0, z: -2.5, s: 4, tilt: 1.57, o: (() => { const g = galaxy('#ffffff', '#ffb648', 9); g.add(halo('#ffd88a', 2.2)); return g; })() },
].map(l => { l.o.traverse(m => { m.castShadow = m.receiveShadow = false; }); if (l.tilt) l.o.rotation.x = l.tilt; return l; });

// ---- Vehicles, about 1 unit in radius, facing +z ----
function droneModel() {
  const g = new T.Group(), rotors = [], M4 = [[1, 1], [-1, 1], [1, -1], [-1, -1]], arms = [], legs = [], screws = [];
  g.add(at(grp(...bottle({ r: .2, l: .85 }, mat('#3f9c82', { transparent: true, opacity: .6 }), label(), mat('#f4f4ef'))), 0, -.12, -.02, Math.PI / 2), box(.5, .02, .72, mat('#22282a', { roughness: .35, metalness: .3 }), 0, .1), box(.5, .02, .72, mat('#22282a', { roughness: .35, metalness: .3 }), 0, .2), at(board(.34, .44, 2), 0, .225, .08), box(.3, .07, .24, hull('#c98d22', { rows: 1, cols: 2, text: '11 V', font: 200 }), 0, .15, -.2));
  for (const [a, b] of M4) { screws.push([a * .21, .22, b * .31]); legs.push([a * .2, .1, b * .22, a * .3, -.4, b * .3, .02]); }
  for (const [x, z] of M4) {
    const r = grp(box(.62, .01, .055, mat('#e9eae4')), at(box(.62, .01, .055, mat('#e9eae4')), 0, 0, 0, 0, 1.57), cyl(.035, .045, .05, metal('#d9622b'), .02)), disc = cyl(.32, .32, .004, glass('#dfeee9', { opacity: .1 })); disc.castShadow = false; r.add(disc); r.position.set(x * .62, .3, z * .58); rotors.push(r); arms.push([x * .18, .15, z * .25, x * .62, .15, z * .58, .035]);
    g.add(r, cyl(.075, .075, .1, metal('#c9a24a'), .21, x * .62, z * .58), cyl(.06, .08, .05, metal('#39464b'), .14, x * .62, z * .58), ball(.025, glow(z > 0 ? '#7fd6c2' : '#ff6a2b', 3), x * .62, .09, z * .58), at(ring(.36, .014, mat('#d9622b')), x * .62, .3, z * .58, Math.PI / 2), cable([[x * .15, .23, z * .15], [x * .35, .2, z * .38], [x * .58, .19, z * .55]], .011, WIRE[z > 0 ? 'red' : 'yel']()));
  }
  // camera gimbal and a folding two-finger arm underneath
  g.add(beams(arms, mat('#2b3336', { metalness: .4, roughness: .35 }), 10), beams(legs, metal('#8b959a')), beams([[.3, -.4, -.42, .3, -.4, .42, .022], [-.3, -.4, -.42, -.3, -.4, .42, .022]], mat('#22282a')), bolts(screws, .018), grp(box(.2, .05, .1, metal('#59646a'), 0, .06, .4), ball(.1, mat('#e6e8e3', { roughness: .35 }), 0, -.04, .44), at(cyl(.055, .06, .06, metal('#222')), 0, -.04, .54, Math.PI / 2), at(cyl(.04, .04, .01, glow('#7fd6c2', 2)), 0, -.04, .575, Math.PI / 2)), actuator([0, -.3, -.1], [0, -.5, .14], .03), actuator([0, -.5, .14], [0, -.46, .36], .022, '#39464b'), ...[-1, 1].map(s => at(box(.025, .02, .13, metal('#c9cfd0')), s * .04, -.46, .43, 0, s * .3)), cyl(.004, .004, .35, metal('#ddd'), .4, -.15, -.3));
  g.userData.rotors = rotors; rotors.forEach(r => bake(r)); return bake(g, rotors);
}
function roverModel() {
  const g = new T.Group(), wheels = [], links = [];
  g.add(box(.78, .24, 1.2, foil(), 0, .05), box(.84, .03, 1.28, hull('#d5dad8', { rows: 1, cols: 4 }), 0, .19), at(board(.5, .42, 4), 0, .215, .3), at(box(1.05, .03, .62, solar()), 0, .42, -.32, .12), beams([[.25, .2, -.3, .25, .4, -.3, .018], [-.25, .2, -.3, -.25, .4, -.3, .018]], metal('#888')),
    cyl(.05, .06, .08, metal('#59646a'), .24, .3, .5), cyl(.025, .03, .55, metal('#c7cdcf'), .5, .3, .5), box(.28, .15, .15, hull('#eceee9', { rows: 1, cols: 2 }), .3, .82, .52), ...[-.06, .06].map(x => at(cyl(.045, .045, .05, glow('#7fd6c2', 1.6)), .3 + x, .82, .61, Math.PI / 2)), cable([[.24, .24, .42], [.22, .5, .44], [.27, .78, .46]], .012, WIRE.red()), cable([[.1, .24, .3], [.2, .32, .42], [.28, .26, .5]], .012, WIRE.teal()), cable([[-.15, .24, .25], [-.3, .3, .1], [-.38, .1, -.1]], .014, WIRE.yel()),
    cyl(.006, .006, .7, metal('#ddd'), .6, -.34, -.5), ball(.025, glow('#ff6a2b', 3), -.34, .95, -.5), ...[-.28, .28].map(x => at(cyl(.055, .045, .05, glow('#ffe2b0', 2.5)), x, .04, .62, Math.PI / 2)), cyl(.09, .1, .08, metal('#59646a'), .24, -.25, .48), actuator([-.25, .28, .48], [-.3, .5, .72], .035), ball(.045, metal('#c99a3a'), -.3, .5, .72), actuator([-.3, .5, .72], [-.25, .22, .95], .028, '#39464b'), ...[-1, 1].map(s => at(box(.025, .14, .03, metal('#c9cfd0')), -.25 + s * .045, .14, .97, 0, 0, s * .2)), bolts([-.36, .36].flatMap(x => [-.5, 0, .55].map(z => [x, .21, z]))));
  for (const s of [-1, 1]) { for (const z of [-.55, 0, .55]) { const w = grp(at(cyl(.2, .2, .2, metal('#aab2b5')), 0, 0, 0, 0, 0, Math.PI / 2), copies(new T.BoxGeometry(1, 1, 1), mat('#23282a', { roughness: .95 }), Array.from({ length: 18 }, (_, i) => { const a = i / 18 * 6.283; return [0, Math.cos(a) * .215, Math.sin(a) * .215, .23, .045, .05, a]; })), at(cyl(.09, .09, .215, mat('#22282a')), 0, 0, 0, 0, 0, Math.PI / 2), at(cyl(.045, .045, .24, metal('#c99a3a')), 0, 0, 0, 0, 0, Math.PI / 2)); w.position.set(s * .58, -.26, z); wheels.push(w); g.add(w); } links.push([s * .42, .02, .1, s * .47, -.2, .55, .03], [s * .42, .02, .1, s * .45, -.08, -.28, .03], [s * .45, -.08, -.28, s * .47, -.24, -.55, .03], [s * .45, -.08, -.28, s * .47, -.24, 0, .03]); g.add(actuator([s * .41, .1, .25], [s * .46, -.14, .48], .02)); }
  g.add(beams(links, metal('#c7cdcf'), 8)); g.userData.wheels = wheels; wheels.forEach(w => bake(w)); return bake(g, wheels);
}
function landerModel() {
  const g = new T.Group(), b = [], r = .62;
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, c = Math.cos(a), s = Math.sin(a); b.push([c * .62, -.3, s * .62, c * .98, -.78, s * .98, .028], [c * .45 - s * .2, -.25, s * .45 + c * .2, c * .86, -.56, s * .86, .02], [c * .45 + s * .2, -.25, s * .45 - c * .2, c * .86, -.56, s * .86, .02]); g.add(actuator([c * .5, .1, s * .5], [c * .98, -.78, s * .98], .045, '#c7cdcf'), cyl(.17, .2, .05, metal('#c7cdcf'), -.8, c * .98, s * .98), ball(.03, glow('#ff6a2b', 3), c * r, .22, s * r)); }
  g.add(mesh(new T.CylinderGeometry(r, r, .5, 8), foil(), 0, -.08), mesh(new T.CylinderGeometry(r * .55, r * .95, .34, 8), hull('#dfe3e0', { rows: 2, cols: 8, text: 'DOME-120' }), 0, .33), cyl(.16, .2, .1, metal('#59646a'), .54), turn([[.01, 0], [.14, .02], [.25, .1]], mat('#f2f3ee', { side: T.DoubleSide }), .62), ball(.1, glow('#7fd6c2', 1.2), 0, .34, .42), turn([[.1, -.3], [.13, -.4], [.28, -.62]], metal('#4b5358', { side: T.DoubleSide })), beams(b, metal('#c7cdcf')));
  g.userData.jets = [{ x: 0, y: -.62, z: 0, r: .24, color: '#ffc45e' }]; return bake(g);
}
// Powered exoskeleton, 2 units tall, feet at y=0. Each leg and arm is a pivot; userData.bend on it is the knee or elbow pivot.
// wearer=false leaves it empty and half built, as it stands in the shed.
function exoModel(wearer = true) {
  const g = new T.Group(), legs = [], arms = [], suit = worn('#c9c3b2', { roughness: .95 }), frame = metal('#39464b'), plate = hull('#d9622b', { rows: 2, cols: 3, dirt: 1.4 });
  const limb = (r, a, b) => { const o = mesh(new T.CapsuleGeometry(r, a - b - r, 6, 16), suit, 0, (a + b) / 2); return o; };
  if (wearer) g.add(mesh(new T.CapsuleGeometry(.17, .34, 8, 20).scale(1.15, 1, .85), suit, 0, 1.3), ball(.155, mat('#e9eae4', { roughness: .35 }), 0, 1.76), at(mesh(new T.SphereGeometry(.13, 28, 18).scale(1, .85, .8), mat('#c98d22', { metalness: 1, roughness: .08 })), 0, 1.77, .07), ring(.11, .025, metal('#c9cfd0'), 1.62), box(.24, .16, .08, hull('#e9eae4', { rows: 1, cols: 2 }), 0, 1.38, .17), ...[-1, 0, 1].map(i => ball(.014, glow(['#ff6a2b', '#ffcf86', '#7fd6c2'][i + 1], 3), i * .06, 1.4, .215)));
  // spine, pelvis, shoulder yoke, power pack with its board showing
  g.add(beams([[-.24, 1.02, -.04, .24, 1.02, -.04, .045], [0, 1.02, -.2, 0, 1.58, -.22, .04], [-.36, 1.55, -.16, .36, 1.55, -.16, .04], [-.14, 1.02, -.18, -.24, 1.02, -.02, .035], [.14, 1.02, -.18, .24, 1.02, -.02, .035]], frame, 10), ...[1.14, 1.26, 1.38, 1.5].map(y => box(.11, .07, .07, metal('#8b959a'), 0, y, -.23)), at(ring(.3, .025, plate), 0, 1.02, 0, Math.PI / 2), ...[-1, 1].map(s => box(.045, .42, .03, plate, s * .12, 1.36, .19)));
  if (wearer) g.add(box(.34, .44, .16, hull('#dfe3e0', { rows: 3, cols: 3 }), 0, 1.36, -.34), cyl(.06, .06, .36, metal('#c99a3a'), 1.36, .2, -.34), cyl(.06, .06, .36, metal('#c99a3a'), 1.36, -.2, -.34));
  g.add(at(board(.26, .32, 7), 0, 1.38, wearer ? -.43 : -.28, -Math.PI / 2));
  for (const s of [-1, 1]) {
    const leg = at(new T.Group(), s * .17, 1, 0), knee = at(new T.Group(), 0, -.45, 0), arm = at(new T.Group(), s * .34, 1.53, 0), elbow = at(new T.Group(), 0, -.35, 0);
    if (wearer) { leg.add(limb(.095, 0, -.46)); knee.add(limb(.08, .02, -.42), box(.15, .1, .28, mat('#2b3336', { roughness: .9 }), 0, -.48, .04)); arm.add(limb(.07, .02, -.34)); elbow.add(limb(.06, .02, -.3), ball(.062, mat('#2b3336', { roughness: .9 }), 0, -.35)); }
    const hinge = r => at(cyl(r, r, .07, metal('#c9a24a')), 0, 0, 0, 0, 0, Math.PI / 2), rail = (x, a, b, z = 0) => beams([[x, a, z - .035, x, b, z - .035, .02], [x, a, z + .035, x, b, z + .035, .02]], frame, 8);
    const hip = hinge(.075); hip.position.x = s * .13; const kn = hinge(.06); kn.position.x = s * .13; const shd = hinge(.07); shd.position.x = s * .05; const el = hinge(.05); el.position.x = s * .09;
    leg.add(hip, rail(s * .13, -.04, -.42), box(.03, .2, .15, plate, s * .155, -.22), actuator([s * .13, -.1, -.09], [s * .13, -.42, -.1], .026), cable([[s * .1, .02, -.12], [s * .17, -.2, -.11], [s * .15, -.44, -.06]], .012, WIRE.red()), box(.16, .12, .05, plate, 0, -.2, .1));
    knee.add(kn, rail(s * .13, -.04, -.44), actuator([s * .13, -.08, -.08], [s * .13, -.4, -.07], .024, '#c98d22'), box(.19, .04, .34, metal('#59646a'), 0, -.525, .04), beams([[s * .13, -.44, 0, s * .1, -.52, 0, .025]], frame), box(.13, .22, .04, plate, 0, -.2, .09)); leg.add(knee);
    arm.add(shd, mesh(new T.SphereGeometry(.13, 20, 10, 0, 6.3, 0, 1.4), plate, s * .03, .01), rail(s * .09, -.03, -.32), actuator([s * .1, -.05, -.07], [s * .1, -.32, -.07], .022), cable([[s * .02, .04, -.1], [s * .12, -.14, -.09], [s * .1, -.34, -.04]], .011, WIRE.teal()));
    elbow.add(el, rail(s * .09, -.03, -.3), box(.1, .2, .12, plate, s * .07, -.17, .02)); if (s > 0) elbow.add(...(wearer ? [at(cyl(.045, .05, .24, metal('#39464b')), .02, -.34, .1, 0), at(cyl(.03, .03, .02, glow('#ff6a2b', 3)), .02, -.47, .1)] : [cable([[.09, -.3, 0], [.14, -.42, .05], [.06, -.5, 0]], .011, WIRE.red()), cable([[.09, -.3, .02], [.03, -.45, .06], [.1, -.52, .04]], .011, WIRE.yel())])); else elbow.add(...[-.05, 0, .05].map(x => at(actuator([x, -.3, .02], [x * 1.3, -.46, .07], .013, '#39464b'), 0, 0, 0)));
    if (wearer || s < 0) arm.add(elbow); g.add(leg, arm); leg.userData.bend = knee; arm.userData.bend = elbow; legs.push(leg); arms.push(arm);
  }
  Object.assign(g.userData, { legs, arms }); for (const o of [...legs, ...arms]) { bake(o.userData.bend); bake(o, [o.userData.bend]); } return bake(g, [...legs, ...arms]);
}
// The player's ships: 1 Swift (a fast dart), 2 Heron (a hauler), 3 Albatross (the big one).
function shipModel(level = 1) {
  const g = new T.Group(), jets = [], k3 = Math.max(0, Math.min(2, level - 1)), acc = ['#d9622b', '#3f9c82', '#c99a3a'][k3], fat = [.2, .27, .33][k3], span = [.78, .7, .85][k3], skin = hull('#e6e8e3', { rows: 5, cols: 10, stripe: acc, sy: .3, text: ['SWIFT', 'HERON', 'ALBATROSS'][k3], dirt: .9 }), dark = hull('#3c484d', { rows: 3, cols: 6 });
  const body = at(turn([[.01, 1], [.28, .9], [.62, .62], [.95, .2], [1, -.2], [.9, -.62], [.7, -.82], [.5, -.84]].map(([r, y]) => [r * fat, y]), skin), 0, 0, 0, Math.PI / 2); body.scale.x = 1.15;
  const hood = ball(1, glass('#174a52', { opacity: .8, emissive: '#0c3a3c', emissiveIntensity: .6 }), 0, fat * .68, .34); hood.scale.set(fat * .5, fat * .48, fat * 1.45); const ribs = beams([-.5, 0, .5].flatMap(t => { const z = .34 + t * fat * 1.45, q = Math.sqrt(1 - t * t), pts = []; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI, b = (i + 1) / 8 * Math.PI; pts.push([Math.cos(a) * fat * .51 * q, fat * .68 + Math.sin(a) * fat * .49 * q, z, Math.cos(b) * fat * .51 * q, fat * .68 + Math.sin(b) * fat * .49 * q, z, .009]); } return pts; }), metal('#8b959a')); g.add(body, hood, ribs);
  const wing = new T.Shape(); wing.moveTo(0, .32); wing.lineTo(span, -.38); wing.lineTo(span, -.62); wing.lineTo(0, -.55);
  for (const s of [-1, 1]) {
    const pts = wing.getPoints().map(p => new T.Vector2(p.x * s, p.y)), wg = new T.ExtrudeGeometry(new T.Shape(pts), { depth: .035, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 2 }).rotateX(Math.PI / 2), tip = s * (fat * .8 + span);
    g.add(mesh(wg, worn('#cfd4d1', { metalness: .4 }), s * fat * .8, 0), at(box(.05, .2, .34, mat(acc)), tip, .06, -.5), ball(.022, glow(s > 0 ? '#7fd6c2' : '#ff4b2a', 4), tip, .17, -.4), box(.12, .03, .4, mat(acc), s * (fat * .8 + span * .55), .01, -.3), at(cyl(.022, .026, .5, metal('#4b5459')), s * (fat * .8 + span * .36), -.05, .2, Math.PI / 2));
    for (let k = 0; k <= k3; k++) { const x = s * (fat * .9 + .1 + k * .2), y = level > 1 ? .1 * (k % 2 ? -1 : 1) : .02, r = .1 + level * .008; g.add(at(grp(turn([[.7, .5], [1, .36], [1.02, -.2], [.86, -.5]].map(([q, h]) => [q * r, h * .62]), dark), turn([[.86, -.5], [.72, -.56], [.95, -.72]].map(([q, h]) => [q * r, h * .62]), metal('#59646a', { side: T.DoubleSide })), cyl(r * .6, r * .6, .01, glow('#8fe0ff', 2), -.34), cyl(r * .68, r * .68, .01, mat('#111'), .3)), x, y, -.5, Math.PI / 2)); jets.push({ x, y, z: -.95, r: r * .9, color: '#8fe0ff' }); }
  }
  if (level > 1) g.add(...[-1, 1].map(s => box(.16, .2, .62, hull(acc, { rows: 1, cols: 4, dirt: 1.5 }), s * fat * 1.02, -.16, -.05)), box(.05, .3, .32, skin, 0, fat + .1, -.58));
  if (level > 2) g.add(at(geodesic(.17, 1), 0, fat * .8, -.25), at(ring(.62, .035, glow('#5f8dff', 2)), 0, 0, -.55), at(ring(.62, .06, metal('#39435c')), 0, 0, -.5));
  g.add(at(cyl(.05, .07, .1, metal('#c99a3a')), 0, 0, 1, Math.PI / 2)); g.userData.jets = jets; return bake(g);
}
// The Firsts' machines: bone-white shells, black joints, red eyes. userData: rotors (raider), jets (interceptor, warden), turrets, nodes, core (warden).
function enemyModel(kind) {
  const g = new T.Group(), bone = hull('#dcd8ce', { rows: 4, cols: 7, metalness: .25, rough: .35, dirt: .5 }), black = hull('#1b2022', { rows: 3, cols: 5, metalness: .7, rough: .35, dirt: .3 }), eye = glow('#ff2a1a', 3), mark = (r, x, y, z, rx = 0, ry = 0) => g.add(at(firstsMark(r), x, y, z, rx, ry));
  if (kind === 'raider') {
    const rotors = []; g.add(ball(.34, black), mesh(new T.SphereGeometry(.4, 36, 18, 0, Math.PI * 2, 0, 1.25).scale(1, .9, 1.15), bone), at(cyl(.1, .13, .12, metal('#333')), 0, -.04, .36, Math.PI / 2), at(ball(.075, eye), 0, -.04, .42), at(board(.3, .22, 31), 0, -.3, -.05, Math.PI));
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + Math.PI / 2, c = Math.cos(a), s = Math.sin(a), r = grp(box(.5, .012, .06, black), ball(.04, black)); r.position.set(c * .78, .16, s * .78); rotors.push(r); g.add(r, at(ring(.29, .035, bone), c * .78, .16, s * .78, Math.PI / 2), beams([[c * .3, 0, s * .3, c * .78, .1, s * .78, .045]], black), cyl(.05, .07, .12, metal('#39464b'), .08, c * .78, s * .78)); const b = a + 1.047, cb = Math.cos(b), sb = Math.sin(b); g.add(actuator([cb * .25, -.2, sb * .25], [cb * .52, -.38, sb * .52], .035, '#dcd8ce'), actuator([cb * .52, -.38, sb * .52], [cb * .36, -.78, sb * .36], .025, '#1b2022')); }
    for (const s of [-1, 1]) g.add(at(cyl(.03, .035, .4, metal('#4b5459')), s * .17, -.2, .34, Math.PI / 2), at(cyl(.018, .018, .01, glow('#ff6a2b', 2)), s * .17, -.2, .545, Math.PI / 2)); mark(.11, 0, .355, .1, -Math.PI / 2 + .25); g.userData.rotors = rotors;
  } else if (kind === 'interceptor') {
    const jets = [], blade = new T.Shape(); blade.moveTo(0, .5); blade.quadraticCurveTo(.5, .35, .95, .7); blade.quadraticCurveTo(.72, -.1, .28, -.55); blade.lineTo(0, -.42); const pts = blade.getPoints(14);
    for (const s of [-1, 1]) { const geo = new T.ExtrudeGeometry(new T.Shape(pts.map(p => new T.Vector2(p.x * s, p.y))), { depth: .05, bevelEnabled: true, bevelSize: .02, bevelThickness: .025, bevelSegments: 3 }).rotateX(Math.PI / 2); const o = mesh(geo, worn('#dcd8ce', { metalness: .25, roughness: .5 }), s * .1, .03); o.rotation.z = s * .16; g.add(o, at(cyl(.025, .03, .6, metal('#39464b')), s * .5, -.02, .55, Math.PI / 2), ball(.028, eye, s * .99, .21, .66), at(cyl(.09, .12, .34, black), s * .2, 0, -.5, Math.PI / 2)); jets.push({ x: s * .2, y: 0, z: -.68, r: .1, color: '#ff5a3a' }); }
    const b = at(turn([[.01, .85], [.1, .7], [.2, .25], [.22, -.2], [.14, -.55], [.01, -.6]], black), 0, 0, 0, Math.PI / 2), vis = ball(1, eye, 0, .12, .42); vis.scale.set(.1, .03, .2); g.add(b, vis, box(.04, .26, .34, bone, 0, .24, -.36)); mark(.12, .5, .15, .05, -Math.PI / 2 + .1); mark(.12, -.5, .15, .05, -Math.PI / 2 + .1); g.userData.jets = jets;
  } else { // the Warden: a broken ring around a spine, with a lit core
    const jets = [], turrets = [], nodes = [], hoop = mesh(new T.TorusGeometry(.62, .1, 16, 90, Math.PI * 1.66).rotateZ(Math.PI * .67), bone), trim = mesh(new T.TorusGeometry(.62, .035, 8, 90, Math.PI * 1.64).rotateZ(Math.PI * .68), litHull('#1b2022')); trim.scale.setScalar(1.17); trim.scale.z = 1;
    const ribs = []; for (let i = 0; i < 30; i++) { const a = Math.PI * (.69 + 1.62 * i / 29); ribs.push([Math.cos(a) * .62, Math.sin(a) * .62, 0, .22, .03, .21, 0, 0, a]); } for (let i = 0; i < 6; i++) { const a = Math.PI * (.75 + i * .3); g.add(beams([[Math.cos(a) * .12, Math.sin(a) * .12, 0, Math.cos(a) * .56, Math.sin(a) * .56, 0, .028]], black, 8)); }
    g.add(hoop, trim, copies(new T.BoxGeometry(1, 1, 1), black, ribs), at(turn([[.01, 1], [.05, .9], [.12, .5], [.17, .1], [.2, -.3], [.14, -.75], [.17, -.85], [.1, -.88]], bone, 0, 90), 0, 0, 0, Math.PI / 2), at(mesh(new T.CylinderGeometry(.168, .19, .3, 40, 1, true), litHull('#1b2022')), 0, 0, -.1, Math.PI / 2));
    const core = ball(.13, glow('#ff3a20', 2.6), 0, 0, .12); core.scale.set(1.5, 1.5, 1); g.add(core); for (let i = 0; i < 4; i++) { const a = Math.PI * (.85 + i * .435), x = Math.cos(a) * .62, y = Math.sin(a) * .62, t = at(grp(cyl(.07, .085, .06, black), ball(.06, bone, 0, .05), at(cyl(.014, .018, .22, metal('#4b5459')), .025, .07, .11, Math.PI / 2), at(cyl(.014, .018, .22, metal('#4b5459')), -.025, .07, .11, Math.PI / 2)), x * 1.16, y * 1.16, .04, 0, 0, a - Math.PI / 2); turrets.push(t); g.add(t); }
    for (let i = 0; i < 3; i++) { const a = Math.PI * (1.05 + i * .45), n = at(grp(ball(.05, glow('#8fc8ff', 2.4)), ring(.08, .012, metal('#39464b'))), Math.cos(a) * .36, Math.sin(a) * .36, .06); nodes.push(n); g.add(n); } for (const [x, y] of [[0, .07], [.06, -.04], [-.06, -.04]]) jets.push({ x, y, z: -.92, r: .06, color: '#ff5a3a' });
    mark(.07, 0, .15, .45, -Math.PI / 2 + .1); Object.assign(g.userData, { jets, turrets, nodes, core });
  }
  const u = g.userData; return bake(g, [...(u.rotors || []), ...(u.turrets || []), ...(u.nodes || []), ...(u.core ? [u.core] : [])]);
}

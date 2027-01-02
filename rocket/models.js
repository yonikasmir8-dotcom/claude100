// Everything you can see: materials, rocket parts, sky, launch site, shed, landmarks and vehicles. All procedural.
// Needs THREE (webgpu build), TSL and Look. Node materials only, no GLSL.
// Materials and textures are memoised and marked userData.shared: dispose geometries when a model goes, never these.
const T = THREE;
const MEMO = new Map(), memo = (k, f) => { if (!MEMO.has(k)) MEMO.set(k, f()); return MEMO.get(k); };
const keyOf = o => Object.entries(o).map(([k, v]) => k + ':' + (v?.uuid || v)).join();
const shared = m => { m.userData.shared = true; return m; };
const mat = (color, o = {}) => memo('m' + color + keyOf(o), () => shared(new T.MeshStandardMaterial({ color, roughness: .6, metalness: .05, ...o })));
const metal = (color, o) => mat(color, { metalness: .75, roughness: .42, envMapIntensity: .6, ...o });
const glow = (color, k = 1.5) => mat(color, { emissive: color, emissiveIntensity: k * 1.6, roughness: .4 });
const glass = (color, o = {}) => memo('g' + color + keyOf(o), () => shared(Look.veil(new T.MeshPhysicalNodeMaterial({ color, transparent: true, opacity: .32, roughness: .06, clearcoat: 1, envMapIntensity: 1.8, side: T.DoubleSide, depthWrite: false, ...o }))));
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
// Cylinder with softened rims. Thin rods stay plain.
function cylGeo(r1, r2, h) {
  const R = Math.max(r1, r2); if (R < .06 || h < .02) return new T.CylinderGeometry(r1, r2, h, R < .06 ? 14 : 40);
  const b = Math.min(R * .12, h * .22, .12), q = b * .3, lo = Math.max(r2, .001), hi = Math.max(r1, .001), y = h / 2, p = [[.0001, -y], [Math.max(.0002, lo - b * 1.3), -y], [Math.max(.0003, lo - b), -y], [Math.max(.0004, lo - q), q - y], [lo, b - y], [lo, b * 1.3 - y], [hi, y - b * 1.3], [hi, y - b], [Math.max(.0004, hi - q), y - q], [Math.max(.0003, hi - b), y], [Math.max(.0002, hi - b * 1.3), y], [.0001, y]];
  const g = new T.LatheGeometry(p.map(v => new T.Vector2(...v)), 40), a = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, a.getY(i) / h + .5); return g;
}
const cyl = (r1, r2, h, m, y = 0, x = 0, z = 0) => mesh(cylGeo(r1, r2, h), m, x, y, z);
const ball = (r, m, x = 0, y = 0, z = 0) => mesh(new T.SphereGeometry(r, 32, 22), m, x, y, z);
// Box with rounded edges and corners, 108 triangles
function boxGeo(w, h, d, r = Math.min(w, h, d) * .2) {
  const g = new T.BoxGeometry(w, h, d, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(), c = new T.Vector3(), H = [w / 2, h / 2, d / 2];
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); H.forEach((k, a) => { const t = v.getComponent(a) / k; v.setComponent(a, Math.abs(t) > .9 ? t * k : Math.sign(t) * (k - r)); c.setComponent(a, Math.sign(v.getComponent(a)) * Math.min(Math.abs(v.getComponent(a)), k - r)); }); v.sub(c).normalize(); n.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r).add(c); p.setXYZ(i, v.x, v.y, v.z); }
  return g;
}
const box = (w, h, d, m, x = 0, y = 0, z = 0) => mesh(boxGeo(w, h, d), m, x, y, z);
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

// ---- Hull skins: panels of mixed sizes, seams, fasteners, decals and wear; rust 0..1 eats through the paint. Second map: red height, green roughness. ----
function hull(base, { text = '', stripe = '', sy = .1, check = false, cols = 8, rows = 4, dirt = 1, metalness = .2, rough = .42, font = 74, foil = false, rust = 0 } = {}) {
  return memo('h' + [base, text, stripe, sy, check, cols, rows, dirt, metalness, rough, font, foil, rust], () => {
    const big = text || rust || rows * cols > 12, W = big ? 1024 : 512, H = W / 2, k = W / 1024, R = rng(base.length * 77 + cols * 13 + rows * 7 + text.length * 31 + (stripe ? 5 : 0) + rust * 50), cells = [], scabs = [];
    for (let j = 0; j < rows; j++) { let x = 0; const ch = H / rows; while (x < W - 1) { let w = W / cols * (R() < .3 ? .5 : R() < .6 ? 1 : 1.5); if (W - x - w < W / cols * .5) w = W - x; cells.push([x, j * ch, w, ch, R(), R()]); x += w; } }
    if (rust) for (let i = 0; i < 120; i++) { const x = R() * W, y = R() * H; if (Look.fbm(x * .008 + rows, y * .008 + cols, 4) < .36 + rust * .24) for (let n = 0; n < 9; n++) scabs.push([x + (R() - .5) * 90, y + (R() - .5) * 70, 4 + R() * R() * 42, R()]); }
    const crumple = (c, n, a, b, q) => { for (let i = 0; i < n; i++) { c.fillStyle = `rgba(${R() < .5 ? a : b},${R() * q})`; const x = R() * W, y = R() * H; c.beginPath(); c.moveTo(x, y); c.lineTo(x + R() * 70 - 35, y + R() * 60 - 30); c.lineTo(x + R() * 70 - 35, y + R() * 60 - 30); c.fill(); } };
    const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, Math.max(1, w), Math.max(1, h), r); }, pins = f => { for (const [x, y, w, h] of cells) for (const a of [12 * k, w - 12 * k]) for (const b of [12 * k, h - 12 * k]) f(x + a, y + b); };
    const scab = (c, x, y, r, a) => { c.beginPath(); for (let i = 0; i <= 11; i++) { const t = i / 11 * 6.283, q = r * (.65 + .6 * Look.noise(a * 99 + Math.cos(t) * 1.6 + 5, x * .1 + Math.sin(t) * 1.6 + 5)); c.lineTo(x + Math.cos(t) * q * 1.3, y + Math.sin(t) * q); } c.fill(); };
    const map = canvasTex(W, H, c => {
      c.fillStyle = base; c.fillRect(0, 0, W, H);
      if (check) { c.fillStyle = '#20262b'; for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) c.fillRect((i * 2 + j) * W / 8, j * H / 2, W / 8, H / 2); }
      if (foil) crumple(c, 500, '255,240,190', '90,50,10', .3);
      for (const [x, y, w, h, a] of cells) { c.fillStyle = a < .5 ? `rgba(40,34,26,${a * .13})` : `rgba(255,255,255,${(a - .5) * .16})`; c.fillRect(x, y, w, h); if (rust && a > .78) { c.fillStyle = ['#8a4a2c', '#5f6a66', '#9a8a6a', '#6f3a24'][a * 100 % 4 | 0]; c.globalAlpha = .75; c.fillRect(x, y, w, h); c.globalAlpha = 1; } }
      if (stripe) { c.fillStyle = stripe; c.fillRect(0, H * sy, W, H * .13); c.fillRect(0, H * (sy + .155), W, H * .018); }
      for (const [x, y, w, h] of cells) { c.lineWidth = 7 * k; c.strokeStyle = 'rgba(24,20,16,.1)'; rr(c, x + 3 * k, y + 3 * k, w - 6 * k, h - 6 * k, 12 * k); c.stroke(); c.lineWidth = 1.6 * k; c.strokeStyle = 'rgba(255,255,255,.28)'; rr(c, x + 4 * k, y + 4 * k, w - 8 * k, h - 8 * k, 11 * k); c.stroke(); c.lineWidth = 3 * k; c.strokeStyle = 'rgba(18,16,14,.62)'; rr(c, x, y, w, h, 13 * k); c.stroke(); }
      if (text) { c.fillStyle = check ? '#e8552f' : rust ? '#e9e0cc' : '#1b2b30'; c.globalAlpha = .9; c.font = `700 ${font}px "Barlow Condensed","Arial Narrow",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; for (const x of [.25, .75]) c.fillText(text, W * x, H * .6, W * .27); c.globalAlpha = 1; }
      for (const [x, y, r, a] of scabs) { c.fillStyle = ['#5a2c18', '#7c3f20', '#3c2218', '#a05a2c'][a * 4 | 0]; c.globalAlpha = .55 + a * .4; scab(c, x, y, r, a); c.globalAlpha = .35; const g = c.createLinearGradient(0, y, 0, y + r * 4); g.addColorStop(0, '#6a341c'); g.addColorStop(1, '#6a341c00'); c.fillStyle = g; c.fillRect(x - r * .4, y, r * .8, r * 4); c.globalAlpha = 1; }
      if (!foil) pins((x, y) => { c.fillStyle = 'rgba(16,18,18,.5)'; c.beginPath(); c.arc(x, y, (rust ? 4.4 : 3.2) * k, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.arc(x - .6 * k, y - .8 * k, 1.6 * k, 0, 7); c.fill(); });
      // dust: runs below seams, chipped edges, sand settled at the foot
      for (let i = 0; i < 26 * dirt; i++) { const q = cells[R() * cells.length | 0], x = q[0] + R() * q[2], l = (20 + R() * 90) * k, g = c.createLinearGradient(0, q[1], 0, q[1] + l); g.addColorStop(0, `rgba(74,48,30,${R() * .26})`); g.addColorStop(1, 'rgba(74,48,30,0)'); c.fillStyle = g; c.fillRect(x, q[1], (2 + R() * 7) * k, l); }
      for (let i = 0; i < 70 * dirt; i++) { const q = cells[R() * cells.length | 0]; c.fillStyle = `rgba(${R() < .5 ? '240,236,224' : '70,52,40'},${R() * .5})`; c.fillRect(q[0] + R() * q[2], q[1] + (R() < .5 ? 1 : q[3] - 3), (1 + R() * 9) * k, 2 * k); }
      const s = c.createLinearGradient(0, H * .68, 0, H); s.addColorStop(0, 'rgba(150,100,60,0)'); s.addColorStop(1, `rgba(150,100,60,${Math.min(.6, .22 * dirt)})`); c.fillStyle = s; c.fillRect(0, 0, W, H);
    });
    const data = canvasTex(W / 2, H / 2, c => { c.scale(.5, .5); c.fillStyle = 'rgb(30,160,0)'; c.fillRect(0, 0, W, H); for (const [x, y, w, h, a] of cells) { const g = 120 + a * 70 | 0; for (const [i, v] of [[1.5, 90], [4, 150], [7, 170]]) { c.fillStyle = `rgb(${v},${g},0)`; rr(c, x + i * k, y + i * k, w - 2 * i * k, h - 2 * i * k, 11 * k); c.fill(); } } if (foil) crumple(c, 700, '255,90,0', '0,150,0', .5); else pins((x, y) => { c.fillStyle = 'rgb(215,90,0)'; c.beginPath(); c.arc(x, y, 3.4 * k, 0, 7); c.fill(); }); for (const [x, y, r, a] of scabs) { c.globalAlpha = .7; c.fillStyle = `rgb(${120 + a * 90 | 0},250,0)`; scab(c, x, y, r, a); } c.globalAlpha = 1; }, false);
    for (const t of [map, data]) t.wrapS = t.wrapT = T.RepeatWrapping;
    return shared(new T.MeshStandardMaterial({ map, bumpMap: data, bumpScale: foil ? 3 : rust ? 2.4 : 1.4, roughnessMap: data, roughness: Math.min(1, rough * 1.55 + rust * .2), metalness: rust ? .3 : metalness, envMapIntensity: .8 }));
  });
}
const scrap = (color = '#7a6a58', o = {}) => hull(color, { rust: .7, rows: 3, cols: 5, dirt: 2, rough: .6, ...o });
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
  const pane = mesh(g, glass('#8fe8cf', { opacity: .1, emissive: '#2fc08a', emissiveIntensity: .14, envMapIntensity: .8, flatShading: true })); pane.castShadow = false;
  const o = grp(pane, beams([...edges.values()], mat('#eef2ee', { roughness: .35, metalness: .15 }), 7), ring(r * 1.005, r * .03, mat('#f0662a', { roughness: .4 })));
  if (!life) return o;
  const R = rng(12), trees = [], trunks = [], homes = [], lights = [];
  for (let i = 0; i < 75; i++) { const a = R() * 6.283, d = Math.sqrt(R()) * r * .84, h = r * (.06 + R() * .11) * (1.2 - d / r), x = Math.cos(a) * d, z = Math.sin(a) * d; trees.push([x, h * 1.5, z, h * .75, h, h * .75, 0, a, 0, ['#3e8f4c', '#62b558', '#2f7a50', '#8ccf5c'][i % 4]]); trunks.push([x, 0, z, x, h, z, h * .1]); }
  for (let i = 0; i < 14; i++) { const a = i * 2.4, d = r * (.16 + i % 5 * .11), s = r * .055, x = Math.cos(a) * d, z = Math.sin(a) * d; homes.push([x, s * .7, z, s * 1.5, s * 1.5, s * 1.2, 0, a, 0]); lights.push([x, s * .8, z, s * 1.55, s * .4, s * .7, 0, a, 0]); }
  o.add(cyl(r * .99, r * .99, r * .03, mat('#4c8a45', { emissive: '#1d4f2a', emissiveIntensity: .6 })), copies(memo('crown', () => Look.warp(new T.SphereGeometry(1, 18, 12), .32, 2.2, 3)), mat('#fff', { emissive: '#1f5a30', emissiveIntensity: .7, roughness: .9 }), trees), beams(trunks, mat('#6b4a30')), copies(boxGeo(1, 1, 1), mat('#f3eee2'), homes), copies(boxGeo(1, 1, 1), glow('#ffc070', 2), lights));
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
// ---- Blender models, where they have loaded ----
const hasPart = (a, p) => typeof Assets !== 'undefined' && Assets.has(a) && !!Assets.names(a)?.includes(p);
// Glass is added here because the baked parts are solid.
const GLAZE = {
  kit: p => [cyl(p.r * .84, p.r * .84, p.l * .78, glass('#d5f3ee', { opacity: .28 }), -p.l * .04)],
  exotic: p => bottle(p, glow('#7d5be0', .7), mat('#332b52', { side: T.DoubleSide }), metal('#272c33')),
  biodome: p => [at(geodesic(p.r * .98, 2), 0, p.l * .5 - p.r * .98, 0)], ark: p => [at(geodesic(p.r * .8, 2), 0, p.l * .5 - p.r * .8, 0)],
  crystal: p => [mesh(new T.OctahedronGeometry(p.r * .62).scale(1, 1.5, 1), glass('#ffb0dc', { opacity: .5, flatShading: true, emissive: '#b8307e', emissiveIntensity: .5 }), 0, p.l * .08), mesh(new T.OctahedronGeometry(p.r * .3).scale(1, 1.6, 1), glow('#ff8ad0', 1.6), 0, p.l * .08)],
};
function modelled(p, g) { // true when the part came from parts.glb
  if (!hasPart('parts', p.id)) return false; const names = Assets.names('parts');
  for (const n of [p.id, p.id + '_glow']) if (names.includes(n)) { const o = Assets.part('parts', n); o.position.set(0, 0, 0); g.add(o); }
  if (GLAZE[p.id]) g.add(...GLAZE[p.id](p)); return true;
}
// A whole vehicle fitted to radius R round its centre (or standing on y=0), lit parts riding with what they belong to.
// Returns null until the file is there. userData.parts has every moving part by name.
function vehicle(name, R, { stand = 0, nest = {} } = {}) {
  if (typeof Assets === 'undefined' || !Assets.has(name)) return null;
  const o = Assets.get(name), q = o.userData.parts, g = new T.Group(); o.updateMatrixWorld(true); const b = new T.Box3().setFromObject(o), c = b.getCenter(new T.Vector3()), z = b.getSize(new T.Vector3()), k = stand ? stand / z.y : R * 2 / Math.max(z.x, z.y, z.z);
  for (const n in q) if (n.endsWith('_glow') && q[n.slice(0, -5)]) q[n.slice(0, -5)].attach(q[n]); for (const n in nest) if (q[n] && q[nest[n]]) q[nest[n]].attach(q[n]);
  o.scale.multiplyScalar(k); o.position.set(-c.x * k, stand ? -b.min.y * k : -c.y * k, -c.z * k); g.add(o); g.userData.parts = q; g.userData.scale = k; g.updateMatrixWorld(true); return g;
}
const named = (g, re) => Object.keys(g.userData.parts).filter(n => re.test(n) && !n.endsWith('_glow')).sort().map(n => g.userData.parts[n]);
// Where a ship's engines breathe out, in the group's own space
const nozzles = (g, re, color) => named(g, re).map(o => { const b = new T.Box3().setFromObject(o), c = b.getCenter(new T.Vector3()), z = b.getSize(new T.Vector3()); return { x: c.x, y: c.y, z: b.min.z + z.z * .04, r: Math.min(z.x, z.y) * .42, color }; });
function shape(id) {
  const p = P[id] || { id, kind: 'pod', r: 1.9, l: 4.5 }, g = new T.Group(); // ids not in the list yet still draw
  if (modelled(p, g)) return g;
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
const FLAME = new T.LatheGeometry(new T.SplineCurve([[.72, 0], [.98, -.1], [.9, -.3], [.55, -.65], [.02, -1]].map(p => new T.Vector2(...p))).getPoints(28), 28);
// Light that only adds. build(TSL, q = local position, face = 1 where the surface looks at you) returns a colour node
const addNode = build => { const S = TSL, m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false }); m.colorNode = S.Fn(() => S.vec4(build(S, S.positionGeometry, S.abs(S.dot(S.normalView, S.positionViewDirection))), 1))(); return Look.veil(m); };
const fireMat = (color, hot) => memo('fire' + color + hot, () => shared(addNode((S, q, face) => {
  const { vec3, cos, float, mix, smoothstep, pow, time, mx_noise_float: nz } = S, y = q.y.negate().toVar(), c = vec3(...Look.lin(color));
  const t = nz(vec3(q.x.mul(3), q.y.mul(6).add(time.mul(14)), q.z.mul(3))).mul(.36).add(nz(vec3(q.x.mul(7), q.y.mul(14).add(time.mul(27)), q.z.mul(7))).mul(.2)).add(.5).toVar();
  const a = pow(face, 1.5).mul(smoothstep(1, .12, y.add(t.mul(.45)))).mul(t.mul(.7).add(.6)), dia = pow(cos(y.mul(38)).mul(.5).add(.5), 4).mul(float(1).sub(y)).mul(.8 * hot).mul(face);
  return mix(c.mul(2), vec3(2.6, 2.2, 1.8), float(1).sub(y).mul(.7 * hot)).mul(a.add(dia));
})));
function flame(j) {
  const g = new T.Group(); g.position.set(j.x, j.y, j.z); g.userData.color = new T.Color(j.color);
  for (const [k, len, hot] of [[1, 8, 0], [.55, 5, 1]]) { const m = new T.Mesh(FLAME, fireMat(j.color, hot)); m.scale.set(j.r * k, j.r * len, j.r * k); m.frustumCulled = false; g.add(m); }
  g.visible = false; return g;
}
// Reentry plasma around a falling ship, unit radius, leading face at -y.
function shockglow() {
  const k = TSL.uniform(0), pts = [[.001, -1], [.5, -.86], [.95, -.35], [1.15, .3], [1.1, 1.4], [.8, 3.2]].map(p => new T.Vector2(...p));
  const m = new T.Mesh(new T.LatheGeometry(new T.SplineCurve(pts).getPoints(40).map(v => v.set(Math.max(.001, v.x), v.y)), 48), addNode((S, q, face) => {
    const { vec3, float, mix, smoothstep, time } = S, t = S.mx_noise_float(vec3(q.x.mul(4), q.y.mul(2.5).sub(time.mul(14)), q.z.mul(4))).mul(.5).add(.5), body = smoothstep(3.2, -1, q.y);
    return mix(vec3(2.6, .55, .12), vec3(3.2, 2.1, 1.5), smoothstep(.1, -1, q.y).mul(k)).mul(float(1).sub(face).mul(1.1).add(.25)).mul(body.mul(body)).mul(t.mul(.8).add(.55)).mul(k);
  }));
  m.visible = false; m.userData.set = v => { k.value = v; m.visible = v > .01; }; m.frustumCulled = false; return m;
}
// A burning drum or well: flames going up and a leaning column of black smoke, h tall. Self animated.
function oilFire(h = 30, r = 1) {
  const S = TSL, g = new T.Group(); for (const [x, z, k] of [[0, 0, 1], [.5, .3, .7], [-.4, .4, .6]]) { const f = flame({ x: x * r, y: 0, z: z * r, r: r * k * .8, color: '#ff8a2a' }); f.visible = true; f.rotation.x = Math.PI; f.scale.y = .55; g.add(f); }
  const m = Look.veil(new T.SpriteNodeMaterial({ transparent: true, depthWrite: false })), i = S.float(S.instanceIndex), t = S.fract(i.div(70).add(S.time.mul(.035))).toVar(), a = S.hash(i.add(5)).mul(6.28), b = S.hash(i.add(55));
  m.positionNode = S.vec3(t.mul(t).mul(h * .7).add(S.sin(a.add(t.mul(5))).mul(t.mul(h * .08).add(r * .3))), t.mul(h).add(r), S.cos(a.add(t.mul(4))).mul(t.mul(h * .08).add(r * .3)));
  m.scaleNode = t.mul(h * .42).add(r * 2.6).mul(b.mul(.5).add(.75)); const d = S.length(S.uv().sub(.5)).mul(2), n = S.mx_noise_float(S.vec3(S.uv().mul(4), i.mul(3.1).add(S.time.mul(.2)))).mul(.5).add(.5);
  m.colorNode = S.mix(S.vec3(.55, .2, .06), S.vec3(.028, .022, .02), S.smoothstep(0, .12, t)).mul(n.mul(.8).add(.5)); m.opacityNode = S.smoothstep(1, .15, d.add(n.mul(.45))).mul(S.smoothstep(1, .5, t)).mul(S.smoothstep(0, .03, t)).mul(.62);
  const s = new T.Sprite(m); s.count = 70; s.frustumCulled = false; s.renderOrder = 2; g.add(s); return g;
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

// ---- Sky: Look's own haze low down, stars above it, and the desert Earth traced from the real height, so the horizon curves correctly. ----
// userData.uniforms: air 1 at the ground to 0 in space, sinA angular size of Earth, land 0..1 globe detail, down, deep nebula, blue FTL tint, green 0..1 regrowth.
const makeSky = () => {
  const { uniform, Fn, If, vec3, vec4, float, mix, smoothstep, clamp, pow, exp, dot, normalize, length, fract, floor, step, hash, sqrt, acos, asin, abs, max, time, positionGeometry, mx_noise_float, mx_fractal_noise_float } = TSL, L = Look;
  const u = { air: uniform(1), sinA: uniform(1), land: uniform(0), down: uniform(new T.Vector3(0, -1, 0)), deep: uniform(0), blue: uniform(0), green: uniform(0), time: { value: 0 } };
  const fb = (p, o = 4) => mx_fractal_noise_float(p, o, 2, .5).mul(.5).add(.5), sm = new T.MeshBasicNodeMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, fog: false });
  sm.colorNode = Fn(() => {
    const v = normalize(positionGeometry).toVar(), up = v.y.toVar(), sun = L.U.sun, col = vec3(.005, .008, .02).toVar();
    for (const [sc, k] of [[70, 1.5], [150, .6]]) { const c = v.mul(sc).toVar(), s = hash(floor(c).dot(vec3(1, 157, 113)).add(90000)).toVar(), b = fract(s.mul(991)); col.addAssign(step(.984, s).mul(smoothstep(.34, 0, length(fract(c).sub(.5)))).mul(k).mul(b.mul(b).mul(1.8).add(.3)).mul(mix(vec3(1, .78, .6), vec3(.65, .88, 1), fract(s.mul(77))))); }
    const bd = dot(v, normalize(vec3(.35, .8, .45))).mul(3.2), n2 = fb(v.mul(5).add(9)).toVar(), n = fb(v.mul(2.3).add(4)).toVar();
    col.addAssign(exp(bd.mul(bd).negate()).mul(n2.mul(.75).add(.25)).mul(smoothstep(.35, .75, n2)).mul(vec3(.055, .05, .08)));
    col.addAssign(vec3(.17, .05, .2).mul(smoothstep(.45, .85, n)).add(vec3(.02, .17, .19).mul(smoothstep(.45, .85, fb(v.mul(2.9).add(19))))).mul(n2.mul(.8).add(.6)).mul(u.deep));
    col.addAssign(vec3(.03, .09, .2).mul(u.blue));
    const day = L.scatter(v, 1).toVar(), p = v.xz.div(max(up, .02).add(.18)).toVar(), w = mx_fractal_noise_float(vec3(p.mul(1.1).add(time.mul(.006)), time.mul(.01)), 5, 2, .5), cl = smoothstep(-.05, .5, w).mul(smoothstep(.02, .3, up)), lit = pow(clamp(dot(v, sun).mul(.5).add(.5), 0, 1), 4);
    day.assign(mix(day, mix(L.U.high.mul(.7).add(L.U.mid.mul(.3)), L.U.sunCol.mul(1.3), lit), cl.mul(.75)));
    col.assign(mix(col, day, u.air));
    const mu = dot(v, u.down).toVar(), sn = sqrt(max(0, float(1).sub(mu.mul(mu)))).toVar(), key = normalize(vec3(.72, .5, .48));
    If(u.sinA.greaterThan(.0015), () => {
      If(mu.greaterThan(0).and(sn.lessThan(u.sinA)), () => {
        const H = float(1).div(u.sinA).toVar(), t = H.mul(mu).sub(sqrt(max(0, float(1).sub(H.mul(H).mul(sn).mul(sn))))), q = v.mul(t).sub(u.down.mul(H)).toVar();
        // continents of sand and red rock round shrunken, salt-rimmed seas
        const h = fb(q.mul(1.9).add(7), 6).add(mx_noise_float(q.mul(38)).mul(.02)).toVar(), coast = smoothstep(.43, .44, h).toVar(), f = fb(q.mul(14).add(2), 6).toVar(), zone = fb(q.mul(3.2).add(31)).toVar(), crease = float(1).sub(abs(mx_fractal_noise_float(q.mul(8).add(3), 4, 2, .55))).toVar();
        const sea = mix(vec3(.006, .035, .05), vec3(.03, .11, .11), smoothstep(.34, .43, h)), sand = mix(vec3(.42, .235, .105), vec3(.66, .42, .21), f), red = mix(vec3(.19, .062, .03), vec3(.37, .14, .06), crease.mul(crease)), dark = vec3(.075, .05, .04);
        const g = mix(sea, mix(mix(sand, red, smoothstep(.47, .6, zone)), dark, smoothstep(.66, .78, f.mul(.6).add(zone.mul(.5)))).mul(crease.mul(.5).add(.55)), coast).toVar();
        g.addAssign(vec3(.5, .44, .36).mul(smoothstep(.016, 0, abs(h.sub(.444)))).mul(.55));
        g.assign(mix(g, mix(vec3(.03, .12, .17), vec3(.05, .19, .07).mul(f.add(.5)), coast), u.green));
        const ld = dot(q, key).toVar(), sunlit = smoothstep(-.12, .6, ld).toVar(), dusk = exp(ld.mul(ld).mul(-26));
        // dust storms: wide smears wound into a great spiral
        const c0 = normalize(vec3(-.25, .35, .9)), ax = q.sub(c0).toVar(), twist = exp(length(ax).mul(-3.2)).mul(5), qs = q.add(TSL.cross(c0, ax).mul(twist)), dust = smoothstep(.47, .72, fb(qs.mul(vec3(2.6, 4.2, 2.6)).add(fb(q.mul(4)).mul(1.3)).add(vec3(time.mul(.003), 0, 0)), 5)).toVar(), wisp = smoothstep(.6, .84, fb(q.mul(4.6).add(fb(q.mul(3)).mul(2)), 5)).mul(.7);
        g.assign(g.mul(sunlit.mul(.62).add(.012))); g.assign(mix(g, mix(vec3(.72, .47, .27), vec3(.95, .42, .2), dusk).mul(sunlit.mul(.5).add(.015)), dust.mul(.82))); g.assign(mix(g, vec3(.95, .88, .78).mul(sunlit.mul(.6).add(.015)), wisp));
        const night = smoothstep(.12, -.16, ld); g.addAssign(vec3(1, .32, .07).mul(step(.93, mx_noise_float(q.mul(70)).mul(.5).add(.5).add(f.mul(.12)))).mul(coast).mul(night).mul(.8));
        g.addAssign(vec3(.55, .62, 1).mul(smoothstep(.72, .9, mx_noise_float(q.mul(26).add(floor(time.mul(7)).mul(3.7))).mul(.5).add(.5))).mul(dust).mul(night).mul(.7));
        // the one green glint
        const spot = dot(q, normalize(u.down.negate().add(vec3(.10, .12, .16)))); g.addAssign(vec3(.12, 1.5, .75).mul(smoothstep(.99994, .99999, spot).mul(1.8).add(exp(spot.sub(1).mul(7000)).mul(.3))));
        const rim = pow(sn.div(u.sinA), 7); g.assign(mix(g, mix(vec3(.62, .42, .26), vec3(1, .44, .2), dusk.mul(.8)).mul(sunlit.mul(.6).add(.05)), rim.mul(.75)));
        const sc = L.scatter(v, .45).toVar(), fp = v.xz.div(mu.add(.05)).toVar(), ripple = fb(vec3(fp.x.mul(5).add(fp.y.mul(3)), fp.y.mul(1.6), 2)), field = sc.add(mix(vec3(.17, .085, .04), vec3(.33, .19, .095), ripple).sub(sc).mul(mu).mul(float(1).sub(u.air).mul(.6).add(.25)));
        col.assign(mix(field, g, u.land));
      }).Else(() => {
        const a = acos(clamp(mu, -1, 1)).sub(asin(clamp(u.sinA, 0, 1))), side = smoothstep(-.6, .7, dot(normalize(v.sub(u.down.mul(mu))), key)), cosA = sqrt(max(0, float(1).sub(u.sinA.mul(u.sinA))));
        col.addAssign(vec3(.95, .46, .2).mul(exp(a.mul(cosA.mul(46).add(24)).negate())).add(vec3(.10, .24, .36).mul(exp(a.mul(cosA.mul(14).add(7)).negate())).mul(.7)).mul(side.mul(.9).add(.08)).mul(u.land));
      });
    });
    return vec4(col, 1);
  })();
  const m = new T.Mesh(new T.SphereGeometry(5000, 48, 32), sm); m.renderOrder = -10; m.frustumCulled = false; sm.uniforms = m.userData.uniforms = u; return m;
};
const sky = makeSky();

// ---- Launch site: a scrapyard spaceport in the dune sea. Belongs in a Look.makeScene() scene with the 'desert' preset. Pad top is y=0. ----
// Blender models are used where they have loaded; the plain shapes here stand in until then.
const orange = () => mat('#c9551c', { roughness: .5 }), grey = () => mat('#4a4844', { roughness: .6, metalness: .3 }), white = o => hull('#d9d3c6', { rows: 2, cols: 6, dirt: 1.6, ...o }), strip = () => glow('#fff0d8', 2.2);
// A model scaled to a height, feet on the ground
function fitted(a, p, tall) { const o = Assets.part(a, p); o.position.set(0, 0, 0); const b = new T.Box3().setFromObject(o), g = grp(o); if (tall) { const k = tall / (b.max.y - b.min.y); o.scale.multiplyScalar(k); o.position.y = -b.min.y * k; } return g; }
const blot = (c, x, y, r, col) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col + '55'); g.addColorStop(1, col + '00'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
const padSkin = () => memo('padskin', () => { const t = canvasTex(1024, 1024, c => { const R = rng(3); c.fillStyle = '#8f8677'; c.fillRect(0, 0, 1024, 1024); c.translate(512, 512); for (const [r, n, col] of [[505, 24, '#a59c8b'], [400, 16, '#958b7b'], [285, 12, '#857b6c'], [170, 8, '#5f574d']]) for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832; c.fillStyle = R() < .12 ? '#6f4a34' : col; c.globalAlpha = .75 + R() * .25; c.beginPath(); c.arc(0, 0, r, a, b); c.lineTo(0, 0); c.fill(); c.globalAlpha = 1; c.strokeStyle = 'rgba(30,24,20,.55)'; c.lineWidth = 4; c.stroke(); }
  c.lineWidth = 20; c.strokeStyle = '#b9481a'; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(0, 0, 440, i * 1.5708 + .12, i * 1.5708 + 1.45); c.stroke(); } c.save(); c.rotate(-.35); c.fillStyle = '#b9481a'; c.font = '800 120px "Barlow Condensed","Arial Narrow",sans-serif'; c.textAlign = 'center'; c.fillText('01', 0, 405); c.restore(); for (let i = 0; i < 90; i++) { const a = R() * 6.3, d = R() * R() * 300; blot(c, Math.cos(a) * d, Math.sin(a) * d, 40 + R() * 90, '#12100f'); } for (let i = 0; i < 90; i++) { const a = R() * 6.3, d = 300 + R() * 220; blot(c, Math.cos(a) * d, Math.sin(a) * d, 30 + R() * 90, '#c08a55'); } }); return shared(new T.MeshStandardMaterial({ map: t, roughness: .8, bumpMap: t, bumpScale: 2, envMapIntensity: .6 })); });
function makeGround() {
  const L = Look, g = new T.Group(), R = L.rng(5), DX = 46, DZ = -96, DR = 27, SX = -20, SZ = -20, D = Math.hypot; L.prepare();
  const land = L.geology({ size: 1800, res: 540, seed: 11, drops: 90000, base: (x, z) => L.mesas(x + 700, z + 380, { amount: .52, tall: 105, open: () => .3 * Math.exp(-(x * x + (z + 30) ** 2) / 44000) }), flat: [{ x: 0, z: -4, r: 24, y: 0 }, { x: DX, z: DZ, r: DR + 9, y: 1.2 }, { x: SX, z: SZ, r: 13, y: 0 }] });
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, height = (x, z) => land.h(x, z) - .5 + (L.fbm(x * .35, z * .35, 3) - .45) * .32 * sm(7, 16, D(x, z)), ground = L.groundMaterial({ desert: true, land });
  const near = L.terrain(height, 240, 240, 0, 0, ground), far = L.terrain((x, z) => height(x, z) - (Math.max(Math.abs(x), Math.abs(z)) < 113 ? 4 : 0), 1800, 360, 0, 0, ground); far.castShadow = false; g.add(near, far);
  const rock = memo('redrock', () => shared(L.groundMaterial({ desert: true, rock: true }))), dry = memo('dry', () => shared(L.lifeMaterial({ thin: .5, rough: .9, pulse: 0 }))), put = (geo, m, list, o) => { if (list.length) g.add(L.place(geo, m, list, o)); };
  const view = (x, z) => D(x, z) < 50 && Math.cos(Math.atan2(z, x) - 1.22) > .8, busy = (x, z, m) => D(x, z) < 8 + m || D(x - DX, z - DZ) < DR + 2 + m || D(x - SX, z - SZ) < 8 + m || D(x - 19, z + 12) < 6 + m;
  const scatter = (n, span, m, f) => { const a = []; for (let k = 0; k < n * 10 && a.length < n; k++) { const x = (R() - .5) * span, z = (R() - .5) * span; if (busy(x, z, m)) continue; const y = height(x, z), sl = D(height(x + .6, z) - y, height(x, z + .6) - y) / .6, o = f(x, y, z, sl, land.mask(x, z)); if (o) a.push({ x, y, z, r: R() * 6.28, ...o }); } return a; };
  for (const i of [1, 2, 3]) put(L.boulder(i), rock, scatter(6, 380, 5, (x, y, z, sl) => (sl > .3 || R() < .06) && sl < 1.3 && !view(x, z) && { y: y - .4, rx: R(), s: 1.6 + R() ** 3 * 3.6 })); for (const i of [4, 5]) put(L.pebble(i), rock, scatter(45, 240, 3, (x, y, z, sl) => (sl > .25 || R() < .1) && !view(x, z) && { y: y - .1, rx: R() * .5, s: .35 + R() ** 2 * 1.1 }));
  for (const i of [1, 2]) put(L.pebble(i), rock, scatter(900, 90, .5, (x, y, z, sl, m) => (m.flow > .2 || R() < .15 || L.noise(x * .15, z * .15) > .62) && { rx: R() * .4, s: .04 + R() ** 3 * .3 }), { cast: false });
  put(L.scrub(2), dry, scatter(90, 200, 2, (x, y, z, sl, m) => sl < .5 && (m.flow > .18 || L.noise(x * .05, z * .05) > .55) && { s: .6 + R() * .9 })); g.add(L.sandDrift(420, 60));
  const lay = (o, x, z, ry = 0, sink = 0, rx = 0, rz = 0) => { at(o, x, height(x, z) - sink, z, rx, ry, rz); g.add(o); return o; };

  // pad
  const top = new T.Mesh(new T.CircleGeometry(6.7, 72), padSkin()); top.rotation.x = -Math.PI / 2; top.position.y = .004; top.receiveShadow = true;
  g.add(top, turn([[6.7, 0], [6.95, -.02], [7.12, -.12], [7.3, -.5], [7.9, -1.5]], scrap('#8a8072', { rows: 2, cols: 16 }), 0, 24), copies(boxGeo(1, 1, 1), strip(), Array.from({ length: 16 }, (_, i) => { const a = i / 16 * 6.283; return [Math.cos(a) * 6.98, -.03, Math.sin(a) * 6.98, .14, .07, .34, 0, -a, 0]; })));
  // gantry, 11 tall at scale 1
  let gantry;
  if (hasPart('launch', 'tower')) { gantry = fitted('launch', 'tower', 11.5); const k = gantry.children[0].scale.x; for (const a of ['arm_1', 'arm_2']) if (hasPart('launch', a)) { const q = Assets.part('launch', a), d = q.position.clone().sub(Assets.get('launch').userData.parts.tower.position); q.scale.setScalar(k); q.position.copy(d.multiplyScalar(k)); q.position.y += gantry.children[0].position.y; gantry.add(q); } }
  else { const H = 11, w = .62, cs = [[-w, -w], [w, -w], [w, w], [-w, w]], legs = [], web = []; for (let s = 0; s < 4; s++) { legs.push([cs[s][0], -.3, cs[s][1], cs[s][0], H, cs[s][1], .085]); for (let j = 0; j < H; j++) { const a = cs[s], b = cs[(s + 1) % 4]; web.push([a[0], j + 1, a[1], b[0], j + 1, b[1], .035], [a[0], j, a[1], b[0], j + 1, b[1], .026]); } }
    const arm = y => grp(box(2, .2, .46, scrap('#c9551c', { rows: 1 }), 1.55, y), box(.24, .6, .8, grey(), 2.62, y), actuator([.6, y - .7, 0], [1.9, y - .12, 0], .06, '#8a8072')); gantry = bake(grp(beams(legs, scrap('#8a4a2c'), 12), beams(web, worn('#6b4a38', { metalness: .4 }), 6), arm(3.4), arm(7.2), ...[2.2, 5.4, 8.8].map((y, i) => at(box(1.3, 1.1, .05, scrap(['#d9d3c6', '#5f7a74', '#c9551c'][i], { rows: 2, cols: 2 })), .05, y, w + .06, 0, 0, .04 * (i - 1))), cyl(1, 1, .08, scrap(), H), cyl(.025, .05, 2, grey(), H + 1), ball(.09, glow('#ff4a2a', 3), 0, H + 2), cable([[.5, 7.4, .3], [1.5, 6.3, .5], [2.6, 7.1, .3]], .06, mat('#1e1c1a')), cable([[.5, 3.6, .3], [1.6, 2.6, .5], [2.6, 3.3, .3]], .06, mat('#1e1c1a')))); }
  gantry.position.set(-4.6, 0, -1.6); g.add(gantry);
  for (const [x, z, a] of [[10.5, 5, -2.2], [-11, 6, 2.1], [10, -10, -.9]]) lay(hasPart('launch', 'floodlight') ? fitted('launch', 'floodlight', 7) : grp(cyl(.09, .14, 6.4, worn('#6b4a38', { metalness: .4 }), 3.2), at(grp(box(1.5, .5, .3, scrap('#d9d3c6', { rows: 1, cols: 3 })), box(1.32, .34, .04, glow('#ffe6bd', 1.8), 0, 0, .15)), 0, 6.4, 0, .4)), x, z, a);
  // garage, fuel, bunker
  let shed;
  if (hasPart('launch', 'garage')) shed = fitted('launch', 'garage'); else { const r = 4.3, l = 11, sg = new T.CylinderGeometry(r, r, l, 40, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), ds = o => memo('ds' + o, () => { const q = scrap(o, { rows: 6, cols: 9 }).clone(); q.side = T.DoubleSide; return shared(q); }); shed = bake(grp(mesh(sg, ds('#9a7a5c')), ...[1, -1].map(s => mesh(new T.CircleGeometry(r, 40, 0, Math.PI), ds('#8a8072'), 0, 0, s * l / 2)), ...[-5.5, -2, 1.6, 5.5].map(z => at(new T.Mesh(new T.TorusGeometry(r + .04, .12, 8, 40, Math.PI), worn('#5d4438', { metalness: .4 })), 0, 0, z)), box(3.9, 3.3, .3, scrap('#5d4438'), 0, 1.6, l / 2), box(3.4, 2.9, .32, glow('#ffb061', .6), 0, 1.45, l / 2 + .03), box(3.4, .8, .12, hull('#2f6b58', { text: 'PELL & CO', rows: 1, cols: 3, font: 210, rust: .3 }), 0, 3.7, l / 2 + .15), at(box(2.4, .05, 1.5, solar()), -1, r + .5, 2, .5))); }
  lay(shed, SX, SZ, .62, .1); const farm = hasPart('launch', 'tank_farm') ? fitted('launch', 'tank_farm') : bake(grp(box(9, .5, 5, scrap('#8a8072'), 0, .1), ...[-2.9, 0, 2.9].flatMap((x, i) => [ball(1.3, scrap(['#d9d3c6', '#a8633a', '#7f8a80'][i], { rows: 4, cols: 8, text: ['LOX', 'KERO', 'H2O'][i] }), x, 2), ...[0, 1, 2, 3].map(k => cyl(.07, .09, 1.1, grey(), .7, x + Math.cos(k * 1.571 + .78), Math.sin(k * 1.571 + .78)))]), cable([[-2.9, 3.4, 0], [-1.4, 3.8, .3], [0, 3.4, 0], [1.5, 3.8, .3], [2.9, 3.4, 0]], .07, worn('#6b4a38')))); lay(farm, 19, -12, -.15, .15);
  g.add(cable([[14.6, .2, -10.5], [11, 0, -8], [8.6, -.1, -4.4], [6.6, .05, -2]], .13, worn('#8a4a2c', { metalness: .4 })), cable([[14.6, .2, -11.2], [10.6, 0, -8.8], [8.2, -.1, -5], [6.2, .05, -2.7]], .08, mat('#1e1c1a')));
  if (hasPart('launch', 'bunker')) lay(fitted('launch', 'bunker'), 27, 12, -1.9, .1);
  // wrecks, stores and bones, half in the sand
  const W = (a, p, x, z, ry, sink, rx = 0, rz = 0, tall) => hasPart(a, p) && lay(fitted(a, p, tall), x, z, ry, sink, rx, rz);
  for (const q of [['bus', -36, -6, .5, .7, .08, .1], ['sedan', 15, 21, 2.3, .25, 0, .06], ['van', -28, 14, -.7, .5, .06, -.1], ['truck', 31, -33, 1.1, .5, -.05, .08], ['tanker', -48, -44, .2, .9, .04, .14], ['tank', 62, -22, -.9, .9, .1, .08], ['sedan', -17, -47, 1.2, .5, .1, -.1], ['sedan', 66, 8, .4, .4, 0, .1]]) W('wrecks', ...q);
  for (const q of [['crate', 9.4, -14, .4, .05], ['barrel', 11, -15.4, 0, .05], ['barrel', 11.8, -14.6, 1, .05], ['tyrepile', -11.5, -10, .6, .05], ['generator', -10.4, 1.5, 1.2, .05], ['container', -33, -24, .3, .3], ['container', -29, -33, 1.5, .2], ['jerrycan', -9, 3.2, .5, .02], ['cable_spool', 12.5, 9, 0, .05], ['pallet', -12.8, -6, .8, .02], ['sign', 13, 26, -2.5, .1]]) W('props', ...q);
  W('bones', 'ribs', 33, 24, 2.2, .6, 0, 0, 5); W('bones', 'skull', 25, 29, -2.2, .2, 0, .1, 1.8); W('booster', 'body', -74, -96, .9, 3, 0, .1);
  if (hasPart('pylon', 'lattice')) { for (let i = 0; i < 6; i++) { const x = -150 + i * 58, z = -126 + Math.sin(i * 2) * 9 - i * 6; if (D(x - DX, z - DZ) > 45) W('pylon', i === 3 ? 'fallen' : 'lattice', x, z, .1, .4); } W('pylon', 'pumpjack', -64, -18, .8, .2); W('pylon', 'mast', 38, 2, 0, .2); }
  else { const poles = []; for (let i = 0; i < 7; i++) { const x = -150 + i * 50, z = -126 - i * 6, t = i === 2 ? 8 : 0; if (D(x - DX, z - DZ) < 45) continue; const y = height(x, z) - 1; for (const s of [-2.4, 2.4]) poles.push([x + s, y, z, x + s * .25 + t, y + 24, z, .3]); poles.push([x - 7 + t, y + 20, z, x + 7 + t, y + 20, z, .28], [x - 5 + t, y + 16, z, x + 5 + t, y + 16, z, .25]); for (let k = 0; k < 6; k++) poles.push([x - 2.4 + k * .35 + t * k / 6, y + k * 4, z, x + 2.4 - k * .35 + t * k / 6, y + k * 4 + 4, z, .14]); } g.add(beams(poles, worn('#5d4438', { metalness: .4 }), 5)); }
  for (const [x, z, h] of [[-88, -70, 70], [130, -150, 95]]) lay(oilFire(h, 2.2), x, z);
  // the biodome: the one green thing out here
  const dome = geodesic(DR, 3, false), lit = new T.PointLight('#8dffc4', 1500, 120, 2); lit.position.y = 12;
  dome.add(lit, turn([[DR - .3, 2], [DR + .25, 1.95], [DR + .6, 1.6], [DR + .7, .6], [DR + 1.4, -2]], white({ rows: 3, cols: 24, stripe: '#c9551c', sy: .1 }), 0, 30), copies(boxGeo(1, 1, 1), glow('#9fffd0', 1.3), Array.from({ length: 28 }, (_, i) => { const a = i / 28 * 6.283; return [Math.cos(a) * (DR + .6), 1, Math.sin(a) * (DR + .6), .1, .6, 2.4, 0, -a, 0]; })), ...[1.9, 3.6].map(a => { const q = grp(at(cyl(2.6, 2.6, 9, white({ rows: 3, cols: 8 })), 0, 1.4, 4.5, Math.PI / 2), ...[1, 4, 7, 9].map(z => at(ring(2.65, .16, orange()), 0, 1.4, z)), at(cyl(1.9, 1.9, .2, glow('#ffc070', .9)), 0, 1.4, 9.05, Math.PI / 2)); q.position.set(Math.cos(a) * DR, 0, Math.sin(a) * DR); q.rotation.y = Math.PI / 2 - a; return q; }));
  const green = memo('lush', () => shared(L.lifeMaterial({}))), hard = memo('lushhard', () => shared(L.lifeMaterial({ thin: .25, rough: .7, wave: 0 }))), inside = (n, k, s) => Array.from({ length: n }, (_, i) => { const a = i * 2.4 + k, r = Math.sqrt((i + .6) / n) * DR * .8; return { x: Math.cos(a) * r, y: .3, z: Math.sin(a) * r, r: a, s: s * (.7 + R() * .6) }; }); for (const [i, c, u] of [[1, '#8a2f6a', '#2ff0d8'], [2, '#b5542c', '#ffc25a']]) dome.add(L.place(L.bigCap(i, c, u), hard, inside(3, i * 2, .95), { cast: false })); dome.add(L.place(L.fern(2), green, inside(150, 1, 1.9), { cast: false }), L.place(L.jelly(), green, [{ x: 5, y: 17, z: 8, s: 1.1 }, { x: -9, y: 14, z: 5, s: .8 }], { cast: false }));
  const beam = new T.Mesh(new T.CylinderGeometry(7, DR - 2, 110, 48, 1, true), addNode((S, q, face) => S.vec3(.25, 1, .6).mul(face.mul(face)).mul(S.pow(S.clamp(S.float(55).sub(q.y).div(110), 0, 1), 2.4)).mul(.035))); beam.position.y = 74; dome.add(beam); dome.position.set(DX, height(DX, DZ) + .2, DZ); bake(dome); g.add(dome);
  Object.assign(g.userData, { gantry, dome, shed, height }); return g;
}

const concrete = () => memo('concrete', () => canvasTex(1024, 1024, (c, w) => { const R = rng(8); c.fillStyle = '#9b958a'; c.fillRect(0, 0, w, w); for (let i = 0; i < 700; i++) { c.fillStyle = `rgba(${R() < .5 ? '50,42,36' : '200,190,175'},${R() * .12})`; c.beginPath(); c.ellipse(R() * w, R() * w, 5 + R() * 60, 4 + R() * 40, R() * 3, 0, 7); c.fill(); } c.strokeStyle = 'rgba(40,34,30,.6)'; c.lineWidth = 3; for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(i * 128, 0); c.lineTo(i * 128, w); c.moveTo(0, i * 128); c.lineTo(w, i * 128); c.stroke(); } for (let i = 0; i < 24; i++) { let x = R() * w, y = R() * w; c.lineWidth = 1 + R(); c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 9; k++) c.lineTo(x += R() * 60 - 30, y += R() * 60 - 30); c.stroke(); } }));
const corrugated = base => memo('corr' + base, () => { const t = canvasTex(512, 512, (c, w) => { const R = rng(3); c.fillStyle = base; c.fillRect(0, 0, w, w); for (let x = 0; x < w; x += 32) { const g = c.createLinearGradient(x, 0, x + 32, 0); g.addColorStop(0, 'rgba(0,0,0,.42)'); g.addColorStop(.5, 'rgba(255,235,210,.22)'); g.addColorStop(1, 'rgba(0,0,0,.42)'); c.fillStyle = g; c.fillRect(x, 0, 32, w); } if (base !== '#888') for (let i = 0; i < 150; i++) { const x = R() * w, y = R() * w, l = 30 + R() * 200, g = c.createLinearGradient(0, y, 0, y + l); g.addColorStop(0, `rgba(${['64,28,14', '150,92,56', '70,88,86'][i % 3]},${R() * .5})`); g.addColorStop(1, 'rgba(80,40,20,0)'); c.fillStyle = g; c.fillRect(x, y, 5 + R() * 34, l); } for (const y of [20, 260]) for (let x = 16; x < w; x += 64) { c.fillStyle = '#2c201b'; c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); } }); t.wrapS = t.wrapT = T.RepeatWrapping; return t; });
// ---- Inside the shed. Room is 10 high at scale 1, open at the front, the rocket stands at the origin. ----
const poster = (w, h, draw) => new T.MeshStandardMaterial({ roughness: .95, envMapIntensity: .3, map: canvasTex(w, h, draw) });
// The garage from shed.glb, with what baked models cannot do: glass, sunbeams, the view, a live screen and a few plants from the dome.
function garage() {
  const L = Look, g = new T.Group(), R = rng(17), W = [4.4, 5.6, 5, 3.4], Z = -6.5; L.prepare();
  const part = n => { const o = Assets.part('shed', n), lit = Assets.names('shed').includes(n + '_glow') && Assets.part('shed', n + '_glow'), q = new T.Group(); q.position.copy(o.position); o.position.set(0, 0, 0); q.add(o); if (lit) { lit.position.set(0, 0, 0); q.add(lit); } return q; };
  const table = part('turntable'), lampArm = part('lamp'); g.add(part('room'), part('bench'), table, lampArm);
  // the view: sun, mesas, pylons, dunes and the dome
  const view = memo('shedview', () => { const c = new T.MeshBasicMaterial({ fog: false, map: canvasTex(1024, 640, (c, w, h) => { const s = c.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#5f86a0'); s.addColorStop(.3, '#c9a684'); s.addColorStop(.6, '#f0c088'); s.addColorStop(1, '#b87a48'); c.fillStyle = s; c.fillRect(0, 0, w, h); const q = c.createRadialGradient(420, 210, 0, 420, 210, 420); q.addColorStop(0, '#fffbe8'); q.addColorStop(.08, '#fff0c8'); q.addColorStop(.25, '#ffd49488'); q.addColorStop(1, '#ffc07000'); c.fillStyle = q; c.fillRect(0, 0, w, h);
    for (let k = 0; k < 3; k++) { const top = c.createLinearGradient(0, 250, 0, 480); top.addColorStop(0, ['#d9a478', '#b8764c', '#8a4a2c'][k]); top.addColorStop(1, ['#e4b488', '#cc9060', '#b87a48'][k]); c.fillStyle = top; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 4) { const m = L.fbm(x * .006 + k * 9, k * 4.4, 3), e = Math.max(0, Math.min(1, (m - .44) * 14)); c.lineTo(x, 430 + k * 22 - e * (150 - k * 30) - L.ridge(x * .03, k, 3) * 14 * e); } c.lineTo(w, h); c.fill(); }
    c.strokeStyle = '#5a3422'; c.lineWidth = 3; for (const [x, t] of [[150, 90], [300, 74], [880, 84]]) { c.beginPath(); c.moveTo(x - 10, 470); c.lineTo(x, 470 - t); c.lineTo(x + 10, 470); c.moveTo(x - 20, 484 - t); c.lineTo(x + 20, 484 - t); c.moveTo(x - 15, 498 - t); c.lineTo(x + 15, 498 - t); c.stroke(); }
    for (let k = 0; k < 5; k++) { const d = c.createLinearGradient(0, 440 + k * 36, 0, 520 + k * 36); d.addColorStop(0, '#eab878'); d.addColorStop(1, '#a8683a'); c.fillStyle = d; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 6) c.lineTo(x, 462 + k * 34 - Math.abs(Math.sin(x * .0045 + k * 1.9)) ** 1.6 * (30 + k * 9)); c.lineTo(w, h); c.fill(); if (k === 1) { const o = c.createRadialGradient(660, 480, 8, 660, 480, 130); o.addColorStop(0, '#d8ffe4'); o.addColorStop(.55, '#5fe0a0'); o.addColorStop(1, '#2f9c70'); c.fillStyle = o; c.beginPath(); c.arc(660, 492, 104, Math.PI, 0); c.fill(); c.strokeStyle = '#f4fff8cc'; c.lineWidth = 2.5; for (const a of [8, 52, 84]) { c.beginPath(); c.ellipse(660, 492, a, 104, 0, Math.PI, 0); c.stroke(); } for (const y of [34, 68, 92]) { const q2 = Math.sqrt(104 * 104 - y * y); c.beginPath(); c.moveTo(660 - q2, 492 - y); c.lineTo(660 + q2, 492 - y); c.stroke(); } } } }) }); c.color.setScalar(1.5); return shared(c); });
  g.add(at(new T.Mesh(new T.PlaneGeometry(19, 11.9), view), W[0] + 1, W[1] + .6, Z - 10), at(new T.Mesh(new T.PlaneGeometry(W[2], W[3]), glass('#f0dcc0', { opacity: .1 })), W[0], W[1], Z + .05));
  // sunbeams: one broad shaft from the window, thin blades from gaps in the sheets
  const beamMat = memo('sunbeam', () => shared(addNode((S, q) => S.vec3(1, .72, .42).mul(S.pow(S.clamp(S.float(1).sub(q.z.sub(Z).div(11)), 0, 1), 1.6)).mul(S.mx_noise_float(S.vec3(q.x.mul(.5), q.y.mul(.5).sub(S.time.mul(.05)), q.z.mul(.35))).mul(.35).add(.8)).mul(.042))));
  const shaft = quads => { const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(quads.flatMap(([p, q, d]) => { const f = v => v.map((a, i) => a + d[i]); return [...p, ...q, ...f(q), ...p, ...f(q), ...f(p)]; }), 3)); o.setAttribute('normal', new T.Float32BufferAttribute(new Array(quads.length * 18).fill(0), 3)); const m = new T.Mesh(o, beamMat); m.frustumCulled = false; g.add(m); };
  const [x, y, w, h] = W, a = [x - w / 2, y + h / 2, Z], b = [x + w / 2, y + h / 2, Z], c = [x + w / 2, y - h / 2, Z], d = [x - w / 2, y - h / 2, Z], fall = [-7.5, -6, 10]; shaft([[a, b, fall], [d, c, fall], [a, d, fall], [b, c, fall], [[x - .8, y + h / 2, Z], [x - .8, y - h / 2, Z], fall], ...[[-3.1, 9.6, 5.4], [-7.2, 5.3, 4.9], [-2.1, 4.9, .6], [9.4, 9.5, 5.5]].map(([q, t, u]) => [[q, t, Z], [q + .02, u, Z], [-4.5, -4.2, 9]])]);
  // live screen, plants in cut bottles, the drone and a spare body
  const screen = memo('cad', () => shared(new T.MeshStandardMaterial({ color: '#000', emissive: '#fff', emissiveIntensity: 1.7, roughness: .2, emissiveMap: canvasTex(640, 400, (c, w, h) => { const Q = rng(40); c.fillStyle = '#0c0a04'; c.fillRect(0, 0, w, h); c.strokeStyle = '#3a2808'; c.lineWidth = 1; for (let i = 0; i < w; i += 20) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, h); c.moveTo(0, i); c.lineTo(w, i); c.stroke(); } c.strokeStyle = '#ffb030'; c.lineWidth = 3; c.strokeRect(40, 50, 330, 300); for (let i = 0; i < 16; i++) { let x = 60 + Math.floor(Q() * 15) * 20, y = 70 + Math.floor(Q() * 13) * 20; c.strokeStyle = i % 3 ? '#c98420' : '#ff6a3a'; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 3; k++) { if (k % 2) x = 60 + Math.floor(Q() * 15) * 20; else y = 70 + Math.floor(Q() * 13) * 20; c.lineTo(x, y); } c.stroke(); } c.fillStyle = '#4a3208'; for (const [x, y, a, b] of [[90, 90, 90, 60], [230, 110, 100, 100], [110, 230, 70, 90], [250, 260, 90, 50]]) { c.fillRect(x, y, a, b); c.strokeStyle = '#ffe0a0'; c.strokeRect(x, y, a, b); } c.fillStyle = '#ffd890'; c.font = '700 26px monospace'; c.fillText('drone r7', 400, 80); c.font = '20px monospace'; ['motors 4', 'laser ok', 'arm ok', 'heat 61 C', 'lift 3.2', '', 'rule check', '0 faults'].forEach((s, i) => c.fillText(s, 400, 125 + i * 28)); }) })));
  g.add(at(new T.Mesh(new T.PlaneGeometry(1.5, .95), screen), -6, 3.6, -4.8, -.04)); const life = memo('life', () => shared(L.lifeMaterial({}))), pots = [[2.6, .75], [3.5, .6], [4.9, .8], [6.1, .65]];
  for (const [q, s] of pots) { const p = grp(turn([[.3, .5], [.31, .1], [.27, -.1], [.3, -.35], [.2, -.5], [.01, -.5]], glass('#c4ecf7', { opacity: .3 })), cyl(.27, .24, .55, mat('#3a2616', { roughness: 1 }), -.2)); p.scale.setScalar(s); g.add(at(p, q, 3.66 + s * .5, -6.05)); }
  g.add(L.place(memo('fern2', () => L.fern(2)), life, [{ x: 2.6, y: 3.9, z: -6.05, s: .42 }, { x: 4.9, y: 3.95, z: -6.05, r: 2, s: .48 }]), L.place(memo('reed4', () => L.bulbReed(4)), life, [{ x: 3.5, y: 3.85, z: -6.05, s: .42 }, { x: 6.1, y: 3.9, z: -6.05, r: 1, s: .46 }]));
  const dr = droneModel(); dr.scale.multiplyScalar(1.05); g.add(at(dr, 6, 2.55, -4.2, 0, .5)); const bot = vehicle('bot', 1, { stand: 5.1, nest: LIMBS }); if (bot) g.add(at(bot, -8.1, .12, -1.5, 0, .75), at(grp(cyl(.8, .9, .12, worn('#5d4438', { metalness: .5 }), .06), cyl(.06, .07, 4, metal('#6f6a62'), 2, 0, -.45), box(.9, .12, .2, worn('#8a4a2c'), 0, 3.6, -.38)), -8.1, 0, -1.5, 0, .75));
  // the sun itself, shaped by the walls; then lamp and fill. No falloff, so strength holds when the room is scaled up for big rockets
  const sun = new T.SpotLight('#ffd09a', 7, 0, .5, .3, 0); sun.position.set(13, 14, -19); sun.target.position.set(.5, 1.2, -.5); const lamp = new T.SpotLight('#ffdcae', 2.6, 0, .9, .8, 0); lamp.position.set(2.4, 8.9, 7); lamp.target.position.set(-.5, 2, -1);
  for (const o of [sun, lamp]) { o.castShadow = true; o.shadow.mapSize.set(2048, 2048); o.shadow.bias = -.0005; o.shadow.normalBias = .04; g.add(o, o.target); } const aim = (color, k, x, y, z) => { const o = new T.DirectionalLight(color, k); o.position.set(x, y, z); o.target.position.set(0, 2, 0); g.add(o, o.target); }; aim('#8fd8c8', .3, -8, 4, 6); g.add(new T.HemisphereLight('#ffe0b8', '#5a3c28', .7));
  const mp = [], mc = []; for (let i = 0; i < 240; i++) { mp.push((R() - .5) * 18, R() * 9, -6 + R() * 12); mc.push(1, .78, .5); } g.add(motes(mp, mc, .03, .5, .5));
  return { group: g, lamp, table, setScale: s => g.scale.setScalar(s), tick: t => { lampArm.rotation.z = Math.sin(t * .9) * .025; } };
}
function makeShed() {
  if (typeof Assets !== 'undefined' && Assets.has('shed')) return garage();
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
  const A = [l, wy + 1.6, Z], Bq = [r, wy + 1.6, Z], Cq = [r, wy - 1.6, Z], Dq = [l, wy - 1.6, Z], far = p => [p[0] - 8, p[1] - 5.2, p[2] + 9], sides = [[A, Bq], [Dq, Cq], [A, Dq], [Bq, Cq]], sh = new T.BufferGeometry(); sh.setAttribute('position', new T.Float32BufferAttribute(sides.flatMap(([p, q]) => [...p, ...q, ...far(q), ...p, ...far(q), ...far(p)]), 3)); sh.setAttribute('normal', new T.Float32BufferAttribute(new Array(72).fill(0), 3)); sh.setAttribute('k', new T.Float32BufferAttribute(sides.flatMap(() => [1, 1, 0, 1, 0, 0]), 1)); g.add(new T.Mesh(sh, addNode((S, q) => S.vec3(1, .55, .28).mul(S.pow(S.clamp(S.float(1).sub(q.z.sub(Z).div(9)), 0, 1), 2)).mul(.04))));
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
  const mp = [], mc = []; for (let i = 0; i < 260; i++) { mp.push((R() - .5) * 18, R() * 9, -6 + R() * 12); mc.push(1, .78, .5); } g.add(motes(mp, mc, .03, .5, .5));
  bake(g, [table, lampArm]);
  return { group: g, lamp, table, setScale: s => g.scale.setScalar(s), tick: t => { lampArm.rotation.z = Math.sin(t * .9) * .035; } };
}

// ---- Landmarks pass the ship as it reaches their height. s is size in camera distances. ----
const striped = (cols, spots) => canvasTex(1024, 512, (c, w, h) => { const R = rng(cols.length * 9 + 2); let y = 0, i = 0; while (y < h) { const k = 10 + R() * 42; c.fillStyle = cols[i++ % cols.length]; c.fillRect(0, y, w, k + 1); y += k; } for (let k = 0; k < 520; k++) { c.fillStyle = `rgba(${R() < .5 ? '255,244,220' : '90,50,30'},${R() * .16})`; c.beginPath(); c.ellipse(R() * w, R() * h, 20 + R() * 130, 1 + R() * 5, 0, 0, 7); c.fill(); } c.globalAlpha = .45; for (const [x, yy, rx, ry, f] of spots || []) for (let q = 3; q > 0; q--) { c.fillStyle = q === 3 ? '#fff0d8' : f; c.beginPath(); c.ellipse(x * 2, yy * 2, rx * (1 + q * .25), ry * (1 + q * .25), 0, 0, 7); c.fill(); } });
const cratered = (base, a, b) => canvasTex(1024, 512, (c, w, h) => { const R = rng(base.charCodeAt(1) * 7 + base.charCodeAt(3)); c.fillStyle = base; c.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) blot(c, R() * w, R() * h, 30 + R() * 110, i % 2 ? a : b); for (let i = 0; i < 420; i++) { const x = R() * w, y = R() * h, r = 2 + R() * R() * 26, st = 1 / Math.max(.35, Math.sin(y / h * Math.PI)); c.fillStyle = a + '88'; c.beginPath(); c.ellipse(x, y, r * st, r, 0, 0, 7); c.fill(); c.strokeStyle = b + 'aa'; c.lineWidth = 1 + r * .12; c.beginPath(); c.ellipse(x, y, r * st, r, 0, 2.4, 5.4); c.stroke(); } });
const planet = t => ball(.5, new T.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 3, roughness: 1, envMapIntensity: .15, fog: false }));
const dot = canvasTex(64, 64, c => { const r = c.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.3, '#fffc'); r.addColorStop(1, '#fff0'); c.fillStyle = r; c.fillRect(0, 0, 64, 64); });
const halo = (color, s) => { const o = new T.Sprite(Look.veil(new T.SpriteNodeMaterial({ map: dot, color, transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending }))); o.scale.setScalar(s); return o; };
// thin lit shell of air around a planet of radius r
const airShell = (r, color) => { const m = memo('air' + color, () => { const q = addNode((S, p, face) => { const k = S.clamp(face.mul(2.6), 0, 1); return S.vec3(...Look.lin(color)).mul(k.mul(k)).mul(1.1); }); q.side = T.BackSide; return shared(q); }); return new T.Mesh(new T.SphereGeometry(r * 1.06, 48, 32), m); };
// Many soft points in one draw call. pos and col are flat arrays; size in local units; drift lets them wander.
function motes(pos, col, size, drift = 0, strength = 1) {
  const S = TSL, m = Look.veil(new T.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })), i = S.float(S.instanceIndex), p = S.instancedBufferAttribute(new T.InstancedBufferAttribute(new Float32Array(pos), 3)), f = S.hash(i).mul(40);
  m.positionNode = drift ? p.add(S.vec3(S.sin(S.time.mul(.3).add(f)), S.sin(S.time.mul(.21).add(f.mul(1.7))), S.cos(S.time.mul(.26).add(f))).mul(drift)) : p; m.scaleNode = S.hash(i.add(33)).mul(size).add(size * .5);
  m.colorNode = S.instancedBufferAttribute(new T.InstancedBufferAttribute(new Float32Array(col), 3)).mul(strength); m.opacityNode = S.smoothstep(1, 0, S.length(S.uv().sub(.5)).mul(2)); const s = new T.Sprite(m); s.count = pos.length / 3; s.frustumCulled = false; return s;
}
function galaxy(c1, c2, arms = 2, n = 9000) {
  const pos = [], col = [], a = new T.Color(c1), b = new T.Color(c2), pink = new T.Color('#ff7aa0'), q = new T.Color(), R = rng(arms * 41 + n);
  for (let i = 0; i < n; i++) { const r = Math.pow(R(), .8) * .5, t = r * 13 + (i % arms) * Math.PI * 2 / arms, k = .02 + r * .11, g = () => (R() + R() - 1) * k; pos.push(Math.cos(t) * r + g(), g() * .3 + (r < .08 ? g() * 1.5 : 0), Math.sin(t) * r + g()); q.lerpColors(a, b, r * 2); if (i % 23 === 0) q.copy(pink); const f = .35 + R() * .9; col.push(q.r * f, q.g * f, q.b * f); }
  const wash = halo(c2, .9); wash.material.opacity = .25; return grp(motes(pos, col, .009, 0, 1.3), halo(c1, .35), halo(c1, .15), wash);
}
const puffTex = () => memo('puff', () => canvasTex(256, 256, c => { const R = rng(77); for (let i = 0; i < 70; i++) { const a = R() * 6.3, d = R() * 62, x = 128 + Math.cos(a) * d * 1.2, y = 140 + Math.sin(a) * d * .6, r = 20 + R() * 34, g = c.createRadialGradient(x, y - r * .3, 0, x, y, r), v = y < 135 ? '255,226,198' : '176,128,108'; g.addColorStop(0, `rgba(${v},.34)`); g.addColorStop(1, `rgba(${v},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); } }));
const cloud = k => grp(...[[0, 0, 1], [.42, -.05, .7], [-.4, -.04, .75]].map(([x, y, s], i) => { const o = new T.Sprite(Look.veil(new T.SpriteNodeMaterial({ map: puffTex(), transparent: true, depthWrite: false, opacity: .8 }))); o.position.set(x, y, i * .03); o.scale.set(s * 1.4, s * .8, 1); return o; }));
const satellite = plain => grp(box(.2, .2, .32, plain ? hull('#e9eae4', { rows: 2, cols: 3 }) : foil()), ...[-.46, .46].map(x => box(.6, .015, .26, solar(), x)), turn([[.01, 0], [.08, .01], [.14, .06]], mat('#f2f3ee', { side: T.DoubleSide }), .14), ball(.02, glow('#ff6a3a', 3), 0, .2));
const stoneMat = () => memo('stone', () => { Look.prepare(); const S = TSL, m = new T.MeshStandardNodeMaterial({ roughness: .95, fog: false, envMapIntensity: .3 }), [n1, n2] = Look.tex(), p = S.positionGeometry, n = S.normalGeometry, a = Look.tri(n2, p, n, .55), b = Look.tri(n1, p, n, 1.9); m.colorNode = S.attribute('color', 'vec3').mul(a.h.mul(1.3).add(.35)).mul(b.h.mul(.9).add(.55)); m.normalNode = S.normalize(S.normalView.sub(S.modelNormalMatrix.mul(a.n.mul(1.1).add(b.n.mul(.8))))); return shared(m); });
// A lumpy, cratered asteroid about 1 unit in radius
function rockModel(seed = 1) {
  const R = rng(seed * 7919), geo = new T.IcosahedronGeometry(1, 24), q = geo.attributes.position, v = new T.Vector3(), col = [], K = new T.Color(), ax = [1 + R() * .3, .7 + R() * .25, .75 + R() * .3], f = Array.from({ length: 9 }, () => [R() * 6, R() * 6, R() * 6, 1.3 + R() * 2]), pits = Array.from({ length: 26 }, () => [new T.Vector3(R() - .5, R() - .5, R() - .5).normalize(), .07 + R() * R() * .5]);
  for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i).normalize(); let h = 1, sh = 0; f.forEach(([a, b, c, k], j) => { k *= 1 + j * .55; h += Math.sin(v.x * k + a) * Math.sin(v.y * k + b) * Math.sin(v.z * k + c) * .2 / (1 + j * .6); }); for (const [p, r] of pits) { const d = v.distanceTo(p) / r; if (d < 1.3) { h += r * (d < 1 ? (d * d - 1) * .5 + .08 : .08 * (1.3 - d) / .3); sh -= d < 1 ? .1 * (1 - d) : -.05; } } q.setXYZ(i, v.x * h * ax[0], v.y * h * ax[1], v.z * h * ax[2]); K.setHSL(.07 + Math.sin(v.x * 3 + seed) * .015, .1, Math.max(.04, .15 + sh * 1.3 + (h - 1) * .25 + R() * .03)); col.push(K.r, K.g, K.b); }
  geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  // the sphere's corners are not shared between faces, so average normals by position for a smooth surface
  geo.computeVertexNormals(); const nn = geo.attributes.normal, sum = new Map(), key = i => `${q.getX(i).toFixed(4)},${q.getY(i).toFixed(4)},${q.getZ(i).toFixed(4)}`; for (let i = 0; i < q.count; i++) { const k = key(i), s = sum.get(k) || sum.set(k, new T.Vector3()).get(k); s.add(v.fromBufferAttribute(nn, i)); } for (const s of sum.values()) s.normalize(); for (let i = 0; i < q.count; i++) { const s = sum.get(key(i)); nn.setXYZ(i, s.x, s.y, s.z); }
  return grp(mesh(geo, stoneMat()));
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
  const v = vehicle('drone', 1); if (v) { v.userData.rotors = named(v, /^rotor/); return v; }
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
  const v = vehicle('buggy', 1); if (v) { v.userData.wheels = named(v, /^wheel/); return v; }
  const g = new T.Group(), wheels = [], links = [];
  g.add(box(.78, .24, 1.2, foil(), 0, .05), box(.84, .03, 1.28, hull('#d5dad8', { rows: 1, cols: 4 }), 0, .19), at(board(.5, .42, 4), 0, .215, .3), at(box(1.05, .03, .62, solar()), 0, .42, -.32, .12), beams([[.25, .2, -.3, .25, .4, -.3, .018], [-.25, .2, -.3, -.25, .4, -.3, .018]], metal('#888')),
    cyl(.05, .06, .08, metal('#59646a'), .24, .3, .5), cyl(.025, .03, .55, metal('#c7cdcf'), .5, .3, .5), box(.28, .15, .15, hull('#eceee9', { rows: 1, cols: 2 }), .3, .82, .52), ...[-.06, .06].map(x => at(cyl(.045, .045, .05, glow('#7fd6c2', 1.6)), .3 + x, .82, .61, Math.PI / 2)), cable([[.24, .24, .42], [.22, .5, .44], [.27, .78, .46]], .012, WIRE.red()), cable([[.1, .24, .3], [.2, .32, .42], [.28, .26, .5]], .012, WIRE.teal()), cable([[-.15, .24, .25], [-.3, .3, .1], [-.38, .1, -.1]], .014, WIRE.yel()),
    cyl(.006, .006, .7, metal('#ddd'), .6, -.34, -.5), ball(.025, glow('#ff6a2b', 3), -.34, .95, -.5), ...[-.28, .28].map(x => at(cyl(.055, .045, .05, glow('#ffe2b0', 2.5)), x, .04, .62, Math.PI / 2)), cyl(.09, .1, .08, metal('#59646a'), .24, -.25, .48), actuator([-.25, .28, .48], [-.3, .5, .72], .035), ball(.045, metal('#c99a3a'), -.3, .5, .72), actuator([-.3, .5, .72], [-.25, .22, .95], .028, '#39464b'), ...[-1, 1].map(s => at(box(.025, .14, .03, metal('#c9cfd0')), -.25 + s * .045, .14, .97, 0, 0, s * .2)), bolts([-.36, .36].flatMap(x => [-.5, 0, .55].map(z => [x, .21, z]))));
  for (const s of [-1, 1]) { for (const z of [-.55, 0, .55]) { const w = grp(at(cyl(.2, .2, .2, metal('#aab2b5')), 0, 0, 0, 0, 0, Math.PI / 2), copies(new T.BoxGeometry(1, 1, 1), mat('#23282a', { roughness: .95 }), Array.from({ length: 18 }, (_, i) => { const a = i / 18 * 6.283; return [0, Math.cos(a) * .215, Math.sin(a) * .215, .23, .045, .05, a]; })), at(cyl(.09, .09, .215, mat('#22282a')), 0, 0, 0, 0, 0, Math.PI / 2), at(cyl(.045, .045, .24, metal('#c99a3a')), 0, 0, 0, 0, 0, Math.PI / 2)); w.position.set(s * .58, -.26, z); wheels.push(w); g.add(w); } links.push([s * .42, .02, .1, s * .47, -.2, .55, .03], [s * .42, .02, .1, s * .45, -.08, -.28, .03], [s * .45, -.08, -.28, s * .47, -.24, -.55, .03], [s * .45, -.08, -.28, s * .47, -.24, 0, .03]); g.add(actuator([s * .41, .1, .25], [s * .46, -.14, .48], .02)); }
  g.add(beams(links, metal('#c7cdcf'), 8)); g.userData.wheels = wheels; wheels.forEach(w => bake(w)); return bake(g, wheels);
}
function landerModel() {
  const v = vehicle('lander', 1); if (v) { const c = nozzles(v, /^engine/, '#ffc45e')[0] || { x: 0, y: -.6, z: 0, r: .2 }; v.userData.jets = [{ x: c.x, y: -.62, z: 0, r: c.r * .8, color: '#ffc45e' }]; v.userData.legs = named(v, /^leg/); return v; }
  const g = new T.Group(), b = [], r = .62;
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, c = Math.cos(a), s = Math.sin(a); b.push([c * .62, -.3, s * .62, c * .98, -.78, s * .98, .028], [c * .45 - s * .2, -.25, s * .45 + c * .2, c * .86, -.56, s * .86, .02], [c * .45 + s * .2, -.25, s * .45 - c * .2, c * .86, -.56, s * .86, .02]); g.add(actuator([c * .5, .1, s * .5], [c * .98, -.78, s * .98], .045, '#c7cdcf'), cyl(.17, .2, .05, metal('#c7cdcf'), -.8, c * .98, s * .98), ball(.03, glow('#ff6a2b', 3), c * r, .22, s * r)); }
  g.add(mesh(new T.CylinderGeometry(r, r, .5, 8), foil(), 0, -.08), mesh(new T.CylinderGeometry(r * .55, r * .95, .34, 8), hull('#dfe3e0', { rows: 2, cols: 8, text: 'DOME-120' }), 0, .33), cyl(.16, .2, .1, metal('#59646a'), .54), turn([[.01, 0], [.14, .02], [.25, .1]], mat('#f2f3ee', { side: T.DoubleSide }), .62), ball(.1, glow('#7fd6c2', 1.2), 0, .34, .42), turn([[.1, -.3], [.13, -.4], [.28, -.62]], metal('#4b5358', { side: T.DoubleSide })), beams(b, metal('#c7cdcf')));
  g.userData.jets = [{ x: 0, y: -.62, z: 0, r: .24, color: '#ffc45e' }]; return bake(g);
}
// The heavy frame you dock into, 2 units tall, feet at y=0, its cradle empty. Each leg and arm is a pivot; userData.bend on it is the knee or elbow.
// wearer=false leaves the plain shape half built, as it stands in the shed.
const LIMBS = { torso: 'hips', head: 'torso', arm_l: 'torso', arm_r: 'torso', fore_l: 'arm_l', fore_r: 'arm_r', hand_l: 'fore_l', hand_r: 'fore_r', leg_l: 'hips', leg_r: 'hips', shin_l: 'leg_l', shin_r: 'leg_r', foot_l: 'shin_l', foot_r: 'shin_r' };
function exoModel(wearer = true) {
  const v = vehicle('exosuit', 1, { stand: 2, nest: LIMBS }); if (v) { const q = v.userData.parts; v.userData.legs = [q.leg_l, q.leg_r]; v.userData.arms = [q.arm_l, q.arm_r]; for (const e of ['l', 'r']) { q['leg_' + e].userData.bend = q['shin_' + e]; q['arm_' + e].userData.bend = q['fore_' + e]; } return v; }
  const g = new T.Group(), legs = [], arms = [], frame = metal('#39464b'), plate = hull('#d9622b', { rows: 2, cols: 3, dirt: 1.4 });
  // spine, pelvis, shoulder yoke, power pack with its board showing
  g.add(beams([[-.24, 1.02, -.04, .24, 1.02, -.04, .045], [0, 1.02, -.2, 0, 1.58, -.22, .04], [-.36, 1.55, -.16, .36, 1.55, -.16, .04], [-.14, 1.02, -.18, -.24, 1.02, -.02, .035], [.14, 1.02, -.18, .24, 1.02, -.02, .035]], frame, 10), ...[1.14, 1.26, 1.38, 1.5].map(y => box(.11, .07, .07, metal('#8b959a'), 0, y, -.23)), at(ring(.3, .025, plate), 0, 1.02, 0, Math.PI / 2), ...[-1, 1].map(s => box(.045, .42, .03, plate, s * .12, 1.36, .19)));
  if (wearer) g.add(box(.34, .44, .16, hull('#dfe3e0', { rows: 3, cols: 3 }), 0, 1.36, -.34), cyl(.06, .06, .36, metal('#c99a3a'), 1.36, .2, -.34), cyl(.06, .06, .36, metal('#c99a3a'), 1.36, -.2, -.34));
  g.add(at(board(.26, .32, 7), 0, 1.38, wearer ? -.43 : -.28, -Math.PI / 2));
  for (const s of [-1, 1]) {
    const leg = at(new T.Group(), s * .17, 1, 0), knee = at(new T.Group(), 0, -.45, 0), arm = at(new T.Group(), s * .34, 1.53, 0), elbow = at(new T.Group(), 0, -.35, 0);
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
  const v = vehicle(['swift', 'heron', 'albatross'][level - 1] || 'swift', 1); if (v) { v.userData.jets = nozzles(v, /^engine/, '#8fe0ff'); return v; }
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
// Enemies. 'raider' pursuit car and 'rig' war truck on land, 'scout' drone, 'interceptor' and 'warden' in space.
// userData: wheels and turrets (cars), rotors (scout), jets (interceptor, warden), nodes, core (warden).
function enemyModel(kind) {
  const v = vehicle({ raider: 'raider', rig: 'warrig', scout: 'scout', interceptor: 'interceptor' }[kind], 1);
  if (v) { const u = v.userData; if (kind === 'interceptor') { u.jets = nozzles(v, /^engine/, '#ff5a3a'); if (!u.jets.length) u.jets = [-.2, .2].map(x => ({ x, y: 0, z: -.9, r: .1, color: '#ff5a3a' })); } else if (kind === 'scout') u.rotors = named(v, /^rotor/); else { u.wheels = named(v, /^wheel/); u.turrets = named(v, /^turret/); } return v; }
  if (kind === 'raider' || kind === 'rig') { const r = roverModel(), spikes = []; for (const s of [-1, 1]) for (let i = 0; i < 5; i++) spikes.push([s * .6, .1, -.6 + i * .3, .05, .3, .05, 0, 0, -s * 1.4]); r.add(copies(new T.ConeGeometry(1, 1, 8), worn('#6b4a38', { metalness: .5 }), spikes)); r.userData.turrets = []; return r; }
  const g = new T.Group(), bone = hull('#dcd8ce', { rows: 4, cols: 7, metalness: .25, rough: .35, dirt: .5 }), black = hull('#1b2022', { rows: 3, cols: 5, metalness: .7, rough: .35, dirt: .3 }), eye = glow('#ff2a1a', 3), mark = (r, x, y, z, rx = 0, ry = 0) => g.add(at(firstsMark(r), x, y, z, rx, ry));
  if (kind === 'scout') {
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

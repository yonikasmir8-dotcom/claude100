// Turns part ids into three.js shapes, and builds the sky, ground and passing landmarks.
const T = THREE;
const mat = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .55, metalness: .05, ...o });
const metal = (color, o) => mat(color, { metalness: .2, roughness: .35, ...o });
const glow = (color, k = 1.5) => mat(color, { emissive: color, emissiveIntensity: k });
const glass = color => mat(color, { transparent: true, opacity: .42, roughness: .08, side: T.DoubleSide, depthWrite: false });
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; return o; };
const cyl = (r1, r2, h, m, y = 0, x = 0, z = 0) => mesh(new T.CylinderGeometry(r1, r2, h, 32), m, x, y, z);
const ball = (r, m, x = 0, y = 0, z = 0) => mesh(new T.SphereGeometry(r, 28, 20), m, x, y, z);
const ring = (r, t, m, y = 0) => { const o = mesh(new T.TorusGeometry(r, t, 12, 48), m, 0, y); o.rotation.x = Math.PI / 2; return o; };
const spin = (pts, m, y = 0) => mesh(new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), 40), m, 0, y);
const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };

// Every shape sits with its centre at y=0 and is p.l tall.
const bell = (p, color, inner) => [spin([[p.r * .35, p.l * .5], [p.r * .3, p.l * .22], [p.r * .55, -p.l * .1], [p.r * .95, -p.l * .5]], metal(color, { side: T.DoubleSide })), cyl(p.r * .5, p.r * .5, p.l * .3, metal(inner), p.l * .35), ring(p.r * .62, p.r * .06, metal(inner), -p.l * .14)];
const bands = (p, color, band) => [cyl(p.r, p.r, p.l, color), ...[-.42, .42].map(y => cyl(p.r * 1.02, p.r * 1.02, p.l * .05, band, p.l * y))];
const bottle = (p, inside, label, lid) => [
  spin([[.01, .5], [.7, .5], [.95, .44], [1, .34], [.94, .1], [1, 0], [.94, -.1], [1, -.2], [.72, -.36], [.3, -.44], [.28, -.5]].map(([r, y]) => [r * p.r, y * p.l]), glass('#a9dcf5')),
  spin([[.01, .18], [.88, .18], [.88, .08], [.88, -.1], [.92, -.2], [.66, -.35], [.24, -.44], [.01, -.5]].map(([r, y]) => [r * p.r, y * p.l]), inside),
  mesh(new T.CylinderGeometry(p.r * 1.01, p.r * 1.01, p.l * .2, 32, 1, true), label, 0, p.l * .3), cyl(p.r * .32, p.r * .32, p.l * .05, lid, -p.l * .47)];
const nose = (p, color, tip) => [spin([[p.r, -.5], [p.r * .97, -.25], [p.r * .78, .08], [p.r * .45, .34], [p.r * .16, .47], [.01, .5]].map(([r, y]) => [r, y * p.l]), color), ball(p.r * .17, tip, 0, p.l * .46)];
const around = (n, r, make) => Array.from({ length: n }, (_, i) => { const g = new T.Group(), o = make(i); o.position.x += r; g.add(o); g.rotation.y = i / n * Math.PI * 2; return g; });

const checker = () => { const t = canvasTex(64, 64, (c) => { c.fillStyle = '#f4f4f0'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#1c2530'; c.fillRect(0, 0, 32, 32); c.fillRect(32, 32, 32, 32); }); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(3, 1.5); return mat('#fff', { map: t }); };
const SHAPES = {
  cap: p => [cyl(p.r * .95, p.r, p.l, mat('#d92b2b')), ...around(18, p.r * .98, () => mesh(new T.BoxGeometry(.03, p.l * .9, .04), mat('#b81f1f')))],
  bottle: p => bottle(p, mat('#3f9fe0', { transparent: true, opacity: .75 }), mat('#d92b2b', { side: T.DoubleSide }), mat('#fff')),
  nozzle: p => [cyl(p.r * .9, p.r * .9, p.l * .5, mat('#f2c230'), p.l * .25), cyl(p.r * .5, p.r * .75, p.l * .5, mat('#333'), -p.l * .25)],
  mint: p => [cyl(p.r, p.r * .8, p.l * .6, mat('#7a3b1f'), p.l * .2), ...[0, 1, 2].map(i => cyl(p.r * .6, p.r * .6, .07, mat('#f4fff8'), -.02 - i * .09))],
  foam: p => nose(p, mat('#ff8a3c', { roughness: 1 }), mat('#ffb27a')),
  tube: p => [cyl(p.r, p.r, p.l, mat('#c99a63', { roughness: 1 })), ...[-.3, 0, .3].map(y => cyl(p.r * 1.01, p.r * 1.01, .1, mat('#e9e3d2'), y * p.l))],
  powder: p => [cyl(p.r, p.r, p.l * .6, mat('#d92b2b'), p.l * .2), cyl(p.r * .4, p.r * .8, p.l * .4, mat('#3a3a3a'), -p.l * .3)],
  alu: p => bands(p, metal('#cfd6dc'), metal('#3f7fc0')),
  sugar: p => bell(p, '#b9bec4', '#f3e6c8'),
  cone: p => [...nose(p, mat('#f2f4f5'), metal('#333')), cyl(p.r * 1.01, p.r * 1.01, .18, mat('#f2c230'), -p.l * .4)],
  steel: p => bands(p, checker(), metal('#2b3642')),
  alcohol: p => bell(p, '#5f6b76', '#c0472c'),
  kero: p => bell(p, '#3d4247', '#b07a3a'),
  orange: p => bands(p, mat('#d9722b', { roughness: .95 }), mat('#f1ece4')),
  capsule: p => [cyl(p.r * .42, p.r, p.l * .8, mat('#eef1f3'), -p.l * .02), cyl(p.r * 1.02, p.r * .9, p.l * .12, mat('#4a3428'), -p.l * .44), cyl(p.r * .3, p.r * .4, p.l * .14, mat('#d92b2b'), p.l * .43), ...around(6, p.r * .74, () => ball(p.r * .13, mat('#173a55', { roughness: .1 })))],
  hydro: p => bell(p, '#c9ced4', '#5aa0d8'),
  mega: p => bands(p, metal('#dfe4e8', { roughness: .2 }), metal('#8d979f')),
  probe: p => { const dish = spin([[.01, 0], [p.r * .5, .1], [p.r * .95, .42]], mat('#fff', { side: T.DoubleSide }), p.l * .1); const panels = around(2, p.r * 1.5, () => mesh(new T.BoxGeometry(p.r * 1.3, .05, p.r * .6), metal('#234a9c'), 0, -p.l * .15)); return [cyl(p.r * .6, p.r * .6, p.l * .5, metal('#d8a93a'), -p.l * .25), dish, cyl(.03, .03, p.l * .4, metal('#eee'), p.l * .3), ball(.08, glow('#ff4b3a'), 0, p.l * .5), ...panels]; },
  nuclear: p => [...bell(p, '#4b4f55', '#f2c230'), ball(p.r * .3, glow('#ff6a8a'), 0, p.l * .2)],
  ion: p => [cyl(p.r, p.r, p.l * .7, metal('#9aa3ab'), p.l * .15), cyl(p.r * .8, p.r * .8, .06, glow('#4f9dff', 2), -p.l * .22), ring(p.r * .88, .07, metal('#e8b04a'), -p.l * .25)],
  pulse: p => [cyl(p.r * .4, p.r * .5, p.l * .5, metal('#777f87'), p.l * .25), ...around(6, p.r * .7, () => cyl(.07, .07, p.l * .7, metal('#d4dade'))), cyl(p.r * .9, p.r * 1.15, p.l * .15, metal('#55504a'), -p.l * .42)],
  deut: p => [cyl(p.r * .25, p.r * .25, p.l, metal('#aab2ba')), ...[-.25, .25].flatMap(y => around(4, p.r * .55, () => ball(p.r * .48, mat('#f5f7f8', { roughness: .25 }), 0, y * p.l)))],
  fusion: p => [cyl(p.r * .5, p.r * .5, p.l * .3, metal('#39424d'), p.l * .35), ...[.15, -.1, -.35].map((y, i) => ring(p.r * (.55 + i * .2), .11, metal('#e07a3a'), y * p.l)), ball(p.r * .38, glow('#8ff5ff', 2), 0, 0)],
  cryo: p => [cyl(p.r, p.r, p.l * .6, mat('#eef3f6'), -p.l * .2), mesh(new T.SphereGeometry(p.r, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat('#eef3f6'), 0, p.l * .1), ...around(5, p.r * .96, () => { const o = mesh(new T.CapsuleGeometry(.2, .6, 4, 12), glow('#5fe0ff', .9), 0, -p.l * .15); return o; })],
  anti: p => [...bell(p, '#5b3b78', '#e9e2f0'), ...[.3, .05].map(y => ring(p.r * .75, .09, glow('#ff6fe6'), y * p.l))],
  exotic: p => [...bottle(p, glow('#9a6bff', .9), metal('#39305c', { side: T.DoubleSide }), metal('#222')), ...[-.15, .05].map(y => ring(p.r * 1.06, .07, metal('#e8b04a'), y * p.l))],
  warp: p => [cyl(p.r * .3, p.r * .3, p.l, metal('#8b93a8')), ring(p.r * 1.5, .16, glow('#5f7dff'), 0), ring(p.r * 1.5, .22, metal('#3a4260'), .2), ...around(4, p.r * .8, () => mesh(new T.BoxGeometry(p.r * 1.3, .14, .2), metal('#3a4260')))],
  hyper: p => [cyl(p.r * .6, p.r * .9, p.l * .7, metal('#26323a'), p.l * .15), ...around(3, p.r * .95, () => mesh(new T.CapsuleGeometry(.3, p.l * .6, 6, 16), glow('#2fe6c4', 1.1)))],
  crystal: p => [mesh(new T.OctahedronGeometry(p.r * .95).scale(1, 1.15, 1), mat('#ff9ad5', { emissive: '#c03a8c', emissiveIntensity: .5, roughness: .05, flatShading: true }), 0, .1), ring(p.r * .9, .1, metal('#e8b04a'), -p.l * .38)],
  worm: p => [ball(p.r * .5, mat('#05060a', { roughness: 0 })), ...[0, 1, 2].map(i => { const o = ring(p.r * 1.05, .1, glow(['#ffffff', '#ffd23d', '#7fd6ff'][i], 1)); o.rotation.set(Math.PI / 2 + (i - 1) * .7, i * .5, 0); return o; }), cyl(.25, .25, p.l * .5, metal('#aaa'), p.l * .25)],
};
const FIN = { cardfins: () => mat('#c99a63', { roughness: 1, side: T.DoubleSide }), steelfins: () => metal('#d92b2b', { metalness: .3, side: T.DoubleSide }) };
function finSet(id, r, h) {
  const s = new T.Shape(); s.moveTo(0, h * .45); s.lineTo(r * .9 + .2, -h * .1); s.lineTo(r * .9 + .2, -h * .5); s.lineTo(0, -h * .35);
  const g = new T.ExtrudeGeometry(s, { depth: .05, bevelEnabled: false }), m = FIN[id]();
  return around(4, r * .95, () => mesh(g, m));
}
const boosterSet = (p, r) => around(2, r + p.r, () => {
  const g = new T.Group(), c = mat(p.id === 'srb' ? '#f4f4f0' : '#2f6fc4');
  g.add(cyl(p.r, p.r, p.l * .8, c), cyl(.01, p.r, p.l * .14, mat('#d92b2b'), p.l * .47), cyl(p.r * .6, p.r * .9, p.l * .1, metal('#333'), -p.l * .45));
  return g;
});
function shape(id) {
  const p = P[id], g = new T.Group();
  g.add(...(p.kind === 'fins' ? finSet(id, .5, 1.6) : p.kind === 'boost' ? boosterSet(p, p.r * .4) : SHAPES[id](p)));
  return g;
}

// Builds the rocket top to bottom. Each stage is its own group so it can fall away. Base of rocket is y=0.
function buildRocket(stack) {
  const root = new T.Group(), rows = []; let y = 0, prev = null;
  const stages = []; let cur = null, body = null;
  const place = (o, i, into) => { o.userData.i = i; into.add(o); };
  const nose = new T.Group(); root.add(nose);
  for (let i = 0; i < stack.length; i++) {
    const p = P[stack[i]];
    if (p.kind === 'pod') { const o = shape(p.id); o.position.y = y - p.l / 2; place(o, i, nose); y -= p.l; prev = p; continue; }
    if (!cur || (p.kind === 'tank' && cur.engines.length)) { stages.push(cur = { g: new T.Group(), engines: [], boosters: [], top: y }); root.add(cur.g); body = null; }
    if (p.kind === 'fins' || p.kind === 'boost') { rows.push({ p, i, s: cur }); continue; }
    if (p.kind === 'engine') {
      if (cur.engines.length) { cur.engines.push({ p, i }); continue; }
      cur.engines.push({ p, i }); cur.ey = y; y -= p.l; // cluster members share one row; the tallest sets its height below
      let j = i; while (P[stack[++j]]?.kind !== 'tank' && j < stack.length) if (P[stack[j]].kind === 'engine') y = Math.min(y, cur.ey - P[stack[j]].l);
      cur.bottom = y; prev = p; continue;
    }
    if (prev && Math.abs(prev.r - p.r) > .08) { const h = .3; cur.g.add(cyl(prev.r * .9, p.r * .95, h, mat('#e8ecef'), y - h / 2)); y -= h; }
    const o = shape(p.id); o.position.y = y - p.l / 2; place(o, i, cur.g);
    body = { r: p.r, y: y - p.l / 2, l: p.l }; cur.body = body; y -= p.l; prev = p;
  }
  for (const s of stages) {
    const n = s.engines.length; s.jets = [];
    s.engines.forEach(({ p, i }, k) => {
      const o = shape(p.id), R = n > 1 ? Math.max(p.r * .55 / Math.sin(Math.PI / n), (s.body?.r || .5) * .5) : 0, a = k / n * Math.PI * 2, sc = n > 2 ? .8 : 1;
      o.scale.setScalar(sc); o.position.set(Math.cos(a) * R, s.ey - p.l * sc / 2, Math.sin(a) * R); place(o, i, s.g);
      if (p.jet) s.jets.push({ x: o.position.x, y: s.ey - p.l * sc, z: o.position.z, r: p.r * sc, color: p.jet });
    });
  }
  const seen = new Map();
  for (const { p, i, s } of rows) {
    const b = s.body || { r: .5, y: s.top, l: 1 }, k = `${stages.indexOf(s)}${p.kind}`, n = seen.get(k) || 0; seen.set(k, n + 1);
    const o = new T.Group(); o.rotation.y = n * .8 + (p.kind === 'boost' ? .25 : .5);
    if (p.kind === 'fins') o.add(...finSet(p.id, b.r, Math.min(b.l, 2)));
    else { o.add(...boosterSet(p, b.r)); s.boosters.push(o); o.userData.jets = [0, Math.PI].map(a => ({ x: Math.cos(a + o.rotation.y) * (b.r + p.r), z: -Math.sin(a + o.rotation.y) * (b.r + p.r), y: b.y - p.l / 2, r: p.r, color: p.jet })); }
    o.position.y = b.y; place(o, i, s.g);
  }
  // boosters can hang lower than the engine, so measure the real base
  const box = new T.Box3().setFromObject(root), H = -box.min.y;
  for (const c of root.children) c.position.y = H;
  return { root, nose, stages: stages.reverse(), H, top: H };
}

const FLAME = new T.ConeGeometry(1, 1, 20, 1, true).rotateX(Math.PI).translate(0, -.5, 0);
function flame(j) {
  const g = new T.Group(); g.position.set(j.x, j.y, j.z);
  for (const [k, o, c] of [[.95, .55, j.color], [.5, .95, '#fff']]) { const m = new T.Mesh(FLAME, new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: T.DoubleSide })); m.scale.set(j.r * k, j.r * 7 * k, j.r * k); g.add(m); }
  g.visible = false; return g;
}

// Sky, stars and Earth are one shader: Earth's disc is traced from the real height, so the horizon curves correctly.
const sky = new T.Mesh(new T.SphereGeometry(5000, 48, 32), new T.ShaderMaterial({
  side: T.BackSide, depthWrite: false, depthTest: false,
  uniforms: { air: { value: 1 }, sinA: { value: 1 }, land: { value: 0 }, down: { value: new T.Vector3(0, -1, 0) }, deep: { value: 0 }, blue: { value: 0 } },
  vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `
precision highp float; varying vec3 d; uniform float air,sinA,land,deep,blue; uniform vec3 down;
float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float ns(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fb(vec3 p){ return ns(p)*.5+ns(p*2.1)*.27+ns(p*4.3)*.15+ns(p*8.7)*.08; }
void main(){
 vec3 v=normalize(d); float up=v.y;
 vec3 space=vec3(.018,.03,.075); vec3 col=space;
 vec3 c=v*90.; float s=h3(floor(c)); vec3 o=fract(c)-.5;
 col+=step(.985,s)*smoothstep(.42,.05,length(o))*(.4+.6*fract(s*991.));
 float n=fb(v*2.3+4.); col+=deep*(vec3(.30,.10,.34)*smoothstep(.42,.8,n)+vec3(.05,.24,.34)*smoothstep(.45,.85,fb(v*2.9+19.)));
 col+=blue*vec3(.05,.12,.3)*(.5+.5*up);
 vec3 day=mix(vec3(.80,.93,.98),vec3(.20,.56,.86),pow(clamp(up,0.,1.),.55));
 col=mix(col,day,air);
 float mu=dot(v,down), cosA=sqrt(max(0.,1.-sinA*sinA)), sn=sqrt(max(0.,1.-mu*mu));
 if(sinA>.0015){
  if(mu>0. && sn<sinA){
   float H=1./sinA, t=H*mu-sqrt(max(0.,1.-H*H*sn*sn)); vec3 p=v*t-down*H;
   float e=fb(p*3.+7.); vec3 g=mix(vec3(.07,.27,.55),mix(vec3(.25,.52,.25),vec3(.72,.62,.38),smoothstep(.55,.7,ns(p*6.))),smoothstep(.49,.52,e));
   g=mix(g,vec3(1.),smoothstep(.5,.72,fb(p*5.+vec3(30.,2.,8.)))*.85);
   float rim=pow(sn/sinA,8.); g=mix(g,vec3(.45,.75,1.),rim*.65);
   g*=.35+.75*smoothstep(-.3,.6,dot(p,normalize(vec3(.5,.6,.6))));
   vec3 field=mix(vec3(.43,.66,.31),vec3(.72,.88,.90),pow(clamp(1.-mu,0.,1.),7.));
   col=mix(field,g,land);
  } else {
   float a=acos(clamp(mu,-1.,1.))-asin(min(sinA,1.)); col+=land*vec3(.25,.55,1.)*exp(-a*(14.+30.*cosA))*.9;
  }
 }
 gl_FragColor=vec4(col,1.);
}` }));
sky.renderOrder = -10; sky.frustumCulled = false;

function makeGround() {
  const g = new T.Group();
  const tex = canvasTex(1024, 1024, (c, w) => {
    const r = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, '#7cb653'); r.addColorStop(.6, '#74ad50ee'); r.addColorStop(1, '#74ad5000'); c.fillStyle = r; c.fillRect(0, 0, w, w);
    c.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 260; i++) { c.fillStyle = ['#6aa34730', '#93c56430', '#5c943e28'][i % 3]; c.beginPath(); c.ellipse(Math.random() * w, Math.random() * w, 10 + Math.random() * 50, 6 + Math.random() * 20, Math.random() * 3, 0, 7); c.fill(); }
  });
  const f = mesh(new T.CircleGeometry(900, 64), new T.MeshStandardMaterial({ map: tex, transparent: true, roughness: 1, depthWrite: false }), 0, -.02); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; f.castShadow = false; f.renderOrder = -5; g.add(f);
  const pad = cyl(5, 5.4, .3, mat('#c9cfd3', { roughness: .95 }), -.15); pad.receiveShadow = true; g.add(pad);
  const line = ring(4.2, .07, mat('#f2c230'), .01); line.castShadow = false; g.add(line);
  const trunk = mat('#7a5234'), leaf = [mat('#3f8a3c', { flatShading: true }), mat('#58a544', { flatShading: true })], top = new T.IcosahedronGeometry(1, 1);
  for (let i = 0; i < 70; i++) {
    const a = i * 2.4, r = 24 + (i * 37 % 150), k = 1.6 + (i * 7 % 10) / 6, t = new T.Group();
    t.add(cyl(.2, .3, 2, trunk, 1)); const l = mesh(top, leaf[i % 2], 0, 3, 0); l.scale.set(1.3, 1.6, 1.3); const l2 = mesh(top, leaf[i % 2], .6, 2.3, .3); t.add(l, l2);
    t.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); t.scale.setScalar(k); if (Math.abs(a % 6.283 - 1.2) > .5 || r > 60) g.add(t);
  }
  const shed = new T.Group(), wall = mat('#d92b2b'), roof = mesh(new T.CylinderGeometry(4.6, 4.6, 9, 3, 1).rotateX(-Math.PI / 2), mat('#47545f'), 0, 6.1);
  roof.scale.y = .5;
  shed.add(mesh(new T.BoxGeometry(7, 5, 8), wall, 0, 2.5), roof, mesh(new T.BoxGeometry(3.4, 3.6, .2), mat('#fff4e2'), 0, 1.8, 4.05), mesh(new T.BoxGeometry(.2, 3.6, .3), wall, 0, 1.8, 4.1));
  shed.position.set(-15, 0, -17); shed.rotation.y = .6; g.add(shed);
  for (let i = 0; i < 12; i++) { const a = -2.9 + i * .24, h = mesh(new T.SphereGeometry(1, 24, 12), mat(i % 2 ? '#8dc08a' : '#a3cf9c', { roughness: 1 }), Math.cos(a) * 420, -12, Math.sin(a) * 420); h.scale.set(90, 30 + i * 17 % 26, 40); h.castShadow = false; g.add(h); }
  return g;
}

// Landmarks pass the ship as it reaches their height. s is size in camera distances.
const striped = (cols, spots) => canvasTex(512, 256, (c, w, h) => { let y = 0, i = 0; while (y < h) { const k = 8 + (i * 29 % 23); c.fillStyle = cols[i++ % cols.length]; c.fillRect(0, y, w, k); y += k; } for (const [x, yy, rx, ry, f] of spots || []) { c.fillStyle = f; c.beginPath(); c.ellipse(x, yy, rx, ry, 0, 0, 7); c.fill(); } });
const cratered = (base, a, b) => canvasTex(512, 256, (c, w, h) => { c.fillStyle = base; c.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { const x = i * 197 % w, y = i * 89 % h, r = 4 + i * 13 % 24; c.fillStyle = (i % 2 ? a : b) + '77'; c.beginPath(); c.ellipse(x, y, r * 1.2, r, 0, 0, 7); c.fill(); } });
const planet = t => ball(.5, new T.MeshStandardMaterial({ map: t, roughness: 1 }));
const dot = canvasTex(64, 64, c => { const r = c.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.3, '#fffc'); r.addColorStop(1, '#fff0'); c.fillStyle = r; c.fillRect(0, 0, 64, 64); });
const halo = (color, s) => { const o = new T.Sprite(new T.SpriteMaterial({ map: dot, color, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); o.scale.setScalar(s); return o; };
function galaxy(c1, c2, arms = 2, n = 5000) {
  const pos = [], col = [], a = new T.Color(c1), b = new T.Color(c2), q = new T.Color();
  for (let i = 0; i < n; i++) { const r = Math.pow(Math.random(), .8) * .5, t = r * 13 + (i % arms) * Math.PI * 2 / arms, k = .02 + r * .11, g = () => (Math.random() + Math.random() - 1) * k; pos.push(Math.cos(t) * r + g(), g() * .35, Math.sin(t) * r + g()); q.lerpColors(a, b, r * 2); col.push(q.r, q.g, q.b); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  const o = new T.Group(); o.add(new T.Points(g, new T.PointsMaterial({ size: 2.6, sizeAttenuation: false, map: dot, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending })), halo(c1, .35)); return o;
}
const grp = (...o) => { const g = new T.Group(); g.add(...o); return g; };
const cloud = () => grp(...[[0, 0, .3], [.3, -.04, .22], [-.3, -.05, .2], [.12, .12, .2], [-.14, .1, .18]].map(([x, y, r]) => { const b = ball(r, mat('#fff', { roughness: 1, emissive: '#b8cfdd', emissiveIntensity: .35 }), x, y); b.scale.y = .7; return b; }));
const satellite = c => grp(mesh(new T.BoxGeometry(.18, .18, .3), metal(c)), ...[-.42, .42].map(x => mesh(new T.BoxGeometry(.55, .02, .24), metal('#2a50a8'), x)));
const LANDMARKS = () => [
  ...[[900, -1.1], [1400, 1.2], [1900, -.7], [2300, 1.5], [3000, -1.5], [4200, .9], [6000, -1.2]].map(([at, x], i) => ({ at, x, z: -1.2 + i % 3 * .25, s: .9, o: cloud() })),
  { at: 450, x: .95, z: -.9, s: .5, o: grp(ball(.4, mat('#f2c230'), 0, .25), cyl(.41, .41, .12, mat('#d92b2b'), .25), mesh(new T.BoxGeometry(.18, .14, .18), mat('#7a5234'), 0, -.42)) },
  { at: 11e3, x: .9, z: -1, s: .8, o: grp((() => { const b = mesh(new T.CapsuleGeometry(.07, .8, 6, 16), mat('#fff')); b.rotation.z = Math.PI / 2; return b; })(), mesh(new T.BoxGeometry(.18, .02, .9), mat('#dfe6ea')), mesh(new T.BoxGeometry(.12, .22, .02), mat('#d92b2b'), .42, .12)) },
  { at: 3e4, x: -.9, z: -.8, s: .5, o: grp(ball(.35, mat('#f6f6f6'), 0, .2), cyl(.01, .01, .5, mat('#999'), -.3), mesh(new T.BoxGeometry(.1, .1, .1), mat('#d92b2b'), 0, -.55)) },
  { at: 4.08e5, x: 1, z: -1, s: 1, o: grp(cyl(.06, .06, .5, mat('#eee')), ...[-.45, -.3, .3, .45].map(x => mesh(new T.BoxGeometry(.11, .6, .01), metal('#c58a3a'), x)), mesh(new T.BoxGeometry(1, .03, .03), metal('#ccc'))) },
  { at: 2.02e7, x: -1, z: -.8, s: .6, o: satellite('#d8a93a') },
  { at: 3.844e8, x: 1.1, z: -1.4, s: 1.5, o: planet(cratered('#c9c8c4', '#9c9a96', '#e2e1dc')) },
  { at: 7.8e10, x: -1.2, z: -1.5, s: 1.5, o: planet(cratered('#c9623a', '#a0452a', '#e08a58')) },
  { at: 6.29e11, x: 1.6, z: -2, s: 2.8, o: planet(striped(['#d9b48a', '#f0dcc0', '#b9805a', '#e8c9a2'], [[330, 165, 40, 18, '#b5482f']])) },
  { at: 1.28e12, x: -1.5, z: -2, s: 2, o: (() => { const r = new T.Mesh(new T.RingGeometry(.65, 1.1, 80), new T.MeshBasicMaterial({ color: '#d8c49a', side: T.DoubleSide, transparent: true, opacity: .8 })); r.rotation.x = 1.25; return grp(planet(striped(['#ead6a4', '#d9bf86', '#f3e6c4'])), r); })() },
  { at: 5.76e12, x: 1, z: -1.2, s: .8, o: planet(cratered('#d8b896', '#8d6a52', '#f4e6d4')) },
  { at: 2.5e13, x: -.8, z: -.7, s: .6, o: satellite('#eee') },
  { at: 3e14, x: .9, z: -1, s: .6, o: mesh(new T.IcosahedronGeometry(.4, 1), mat('#a9c4d4', { flatShading: true })) },
  { at: 4.25 * LY, x: -1.2, z: -1.6, s: 1.3, o: grp(ball(.4, new T.MeshBasicMaterial({ color: '#ff8a5a' })), halo('#ff5a2a', 2)) },
  { at: 430 * LY, x: 1.2, z: -1.6, s: 1, o: grp(ball(.3, new T.MeshBasicMaterial({ color: '#cfe4ff' })), halo('#5f9dff', 2.4)) },
  { at: 26e3 * LY, x: 1, z: -2, s: 3, tilt: 1, o: galaxy('#ffe0a8', '#7fa8ff', 4) },
  { at: 2.5e6 * LY, x: -1.2, z: -2, s: 2.6, tilt: .7, o: galaxy('#fff0d0', '#c08cff', 2) },
  { at: 5.4e7 * LY, x: 1.3, z: -2, s: 2, tilt: 1.2, o: galaxy('#ffd0b0', '#59e0d0', 3) },
  { at: 1e9 * LY, x: -1.2, z: -2, s: 2, tilt: .4, o: galaxy('#ffffff', '#ff7fae', 2) },
  { at: 4.65e10 * LY, x: 0, z: -2.5, s: 4, tilt: 1.57, o: (() => { const g = galaxy('#ffffff', '#ffd23d', 9); g.add(halo('#ffd88a', 3)); return g; })() },
].map(l => { l.o.traverse(m => { m.castShadow = false; }); if (l.tilt) l.o.rotation.x = l.tilt; return l; });

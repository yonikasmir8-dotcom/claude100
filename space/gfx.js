// Rendering. Everything is generated in code: no models, no textures to download.
// Three scenes share one renderer: a living globe, the galaxy, and a fleet battle. Labels are drawn on a 2D canvas on top.
const GFX = (() => {
  const T = THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), R = 10, UP = V(0, 1, 0);
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(pointer:coarse)').matches;
  let gl, cam, ov, cx, W2 = 1, H2 = 1, dpr = 1, mode = null, last = 0, time = 0, high = true, ratio = 1, slow = 0, inset = { b: 0, r: 0, t: 0 }, on = {}, sel = {}, shake = 0;
  const col = h => new T.Color(h), seeded = s => () => (s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0, (s ^ s >>> 14) >>> 0) / 4294967296;

  // ---- Noise ----
  const NOISE = `
  float h3(vec3 p){p=fract(p*.3183099+vec3(.1,.17,.13));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
  float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n3(p);p=p*2.03+7.1;a*=.5;}return s;}`;
  const hash = (x, y, z) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647 ^ 69069) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  function noise(x, y, z) {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
    const L = (a, b, t) => a + (b - a) * t;
    return L(L(L(hash(i, j, k), hash(i + 1, j, k), u), L(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v), L(L(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), L(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v), w);
  }
  const fbm = (x, y, z) => { let a = .5, s = 0; for (let i = 0; i < 4; i++) { s += a * noise(x, y, z); x = x * 2.03 + 5; y = y * 2.03 + 3; z = z * 2.03 + 9; a *= .5; } return s; };

  // ---- Kits: small models merged from primitives. Part: [shape, x, y, z, w, h, d, colour, {rx, ry, rz, glow, tint}] ----
  const SHAPE = { box: new T.BoxGeometry(1, 1, 1), cyl: new T.CylinderGeometry(.5, .5, 1, 10), cone: new T.ConeGeometry(.5, 1, 8), pyr: new T.ConeGeometry(.7071, 1, 4).rotateY(Math.PI / 4), sph: new T.SphereGeometry(.5, 12, 8), taper: new T.CylinderGeometry(.28, .5, 1, 8), torus: new T.TorusGeometry(.5, .06, 6, 28), oct: new T.OctahedronGeometry(.5), wedge: new T.CylinderGeometry(.5, .5, 1, 3) };
  for (const k in SHAPE) SHAPE[k] = SHAPE[k].index ? SHAPE[k].toNonIndexed() : SHAPE[k];
  function kit(parts, smooth) {
    const P = [], N = [], C = [], G = [], M = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), n3 = new T.Matrix3(), v = V(), c = new T.Color();
    for (const [s, x, y, z, w, h, d, colour, o = {}] of parts) {
      const g = SHAPE[s]; e.set(o.rx || 0, o.ry || 0, o.rz || 0); M.compose(V(x, y, z), q.setFromEuler(e), V(w, h, d)); n3.getNormalMatrix(M); c.set(colour);
      const ps = g.attributes.position, ns = g.attributes.normal;
      for (let i = 0; i < ps.count; i++) { v.fromBufferAttribute(ps, i).applyMatrix4(M); P.push(v.x, v.y, v.z); v.fromBufferAttribute(ns, i).applyMatrix3(n3).normalize(); N.push(v.x, v.y, v.z); C.push(c.r, c.g, c.b); G.push(o.glow || 0, o.tint ? 1 : 0); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setAttribute('fxa', new T.Float32BufferAttribute(G, 2));
    return g;
  }
  const uni = { uT: { value: 0 }, uSun: { value: V(1, .3, .6).normalize() }, uNight: { value: 1 }, uFade: { value: 1 } };
  // One lit material for every kit: windows glow (at night, on a globe) and marked parts take the owner's colour.
  const kitMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: .25 });
  kitMat.onBeforeCompile = s => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 fxa;varying float vGlow;uniform vec3 uSun;uniform float uNight;')
      .replace('#include <color_vertex>', `vColor=color;
      #ifdef USE_INSTANCING_COLOR
      vColor=mix(color,instanceColor,fxa.y);
      #endif
      vec4 wq=vec4(position,1.);
      #ifdef USE_INSTANCING
      wq=instanceMatrix*wq;
      #endif
      wq=modelMatrix*wq;
      vGlow=fxa.x*mix(1.,smoothstep(.35,-.25,dot(normalize(wq.xyz),uSun))*.95+.05,uNight);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vColor*vGlow*2.6;');
  };
  // An instanced mesh that is refilled each time and grows when needed.
  class Pool {
    constructor(scene, geo, mat, cap = 64, shadow = true) { Object.assign(this, { scene, geo, mat, shadow, n: 0 }); this.make(cap); }
    make(cap) { const old = this.m; this.cap = cap; const m = this.m = new T.InstancedMesh(this.geo, this.mat, cap); m.frustumCulled = false; m.castShadow = m.receiveShadow = this.shadow; m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.setColorAt(0, col('#fff')); if (old) { m.instanceMatrix.array.set(old.instanceMatrix.array); m.instanceColor.array.set(old.instanceColor.array); this.scene.remove(old); old.dispose(); } this.scene.add(m); }
    begin() { this.n = 0; }
    add(mat, c) { if (this.n >= this.cap) this.make(this.cap * 2); mat.toArray(this.m.instanceMatrix.array, this.n * 16); if (c) c.toArray(this.m.instanceColor.array, this.n * 3); this.n++; }
    end() { this.m.count = this.n; this.m.visible = this.n > 0; this.m.instanceMatrix.needsUpdate = this.m.instanceColor.needsUpdate = true; }
  }

  // ---- Particles: one additive point cloud per scene ----
  const ptMat = () => new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uS: { value: 1 } }, vertexShader: 'attribute vec4 c;attribute float s;varying vec4 v;uniform float uS;void main(){v=c;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(400.,s*uS/-m.z);}', fragmentShader: 'varying vec4 v;void main(){float d=length(gl_PointCoord-.5)*2.;float a=pow(max(0.,1.-d),1.8);gl_FragColor=vec4(v.rgb*a*v.a,1.);}' });
  class Sparks {
    constructor(scene, cap = 3000) {
      this.cap = cap; this.i = 0; this.live = []; const g = this.g = new T.BufferGeometry(); this.p = new Float32Array(cap * 3); this.c = new Float32Array(cap * 4); this.s = new Float32Array(cap); this.d = Array(cap);
      g.setAttribute('position', new T.BufferAttribute(this.p, 3)); g.setAttribute('c', new T.BufferAttribute(this.c, 4)); g.setAttribute('s', new T.BufferAttribute(this.s, 1)); this.m = new T.Points(g, ptMat()); this.m.frustumCulled = false; this.m.renderOrder = 9; scene.add(this.m);
    }
    add(p, v, c, size, life, drag = 1, grow = 0) { const i = this.i = (this.i + 1) % this.cap; this.d[i] = { v: v.clone(), t: 0, life, drag, grow, size, a: 1 }; p.toArray(this.p, i * 3); this.c.set([c.r, c.g, c.b, 1], i * 4); }
    burst(p, n, speed, c, size, life, bias) { for (let i = 0; i < n; i++) { const v = V(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize().multiplyScalar(speed * (.3 + Math.random())); if (bias) v.addScaledVector(bias, speed * .6); this.add(p, v, c, size * (.5 + Math.random()), life * (.5 + Math.random() * .7), .2); } }
    tick(dt) { for (let i = 0; i < this.cap; i++) { const d = this.d[i]; if (!d) continue; d.t += dt; if (d.t > d.life) { this.d[i] = null; this.s[i] = 0; continue; } const k = d.t / d.life, q = d.drag ** dt; d.v.multiplyScalar(q); this.p[i * 3] += d.v.x * dt; this.p[i * 3 + 1] += d.v.y * dt; this.p[i * 3 + 2] += d.v.z * dt; this.c[i * 4 + 3] = (1 - k) ** 1.5; this.s[i] = d.size * (1 + d.grow * k); } for (const k in this.g.attributes) this.g.attributes[k].needsUpdate = true; this.m.material.uniforms.uS.value = H2 * dpr * ratio; }
  }

  // ---- Sky: a nebula painted once into a texture ----
  const starScale = { value: 900 };
  function nebula(a, b, c, seed) {
    const w = touch ? 1024 : 2048, rt = new T.WebGLRenderTarget(w, w / 2, { type: T.HalfFloatType, wrapS: T.RepeatWrapping, generateMipmaps: false });
    const m = new T.ShaderMaterial({ uniforms: { a: { value: col(a) }, b: { value: col(b) }, c: { value: col(c) }, s: { value: seed } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 u;uniform vec3 a,b,c;uniform float s;${NOISE}
      void main(){float t=u.x*6.28318,p=(u.y-.5)*3.14159;vec3 d=vec3(cos(p)*cos(t),sin(p),cos(p)*sin(t));
      vec3 w=d*2.2+s;float q=fbm(w+fbm(w*1.7)*1.6);float r=fbm(w*2.3+q*2.+4.);float band=exp(-pow((d.y+.25*d.x)*2.4,2.));
      vec3 k=a*.5+b*pow(smoothstep(.38,.85,q),1.6)*(.25+band)*1.5+c*pow(smoothstep(.45,.9,r),2.)*(.2+band)*1.8;k*=1.-.65*smoothstep(.5,.75,fbm(w*3.1+9.))*band;
      gl_FragColor=vec4(k,1.);}` });
    const s = new T.Scene(); s.add(new T.Mesh(new T.PlaneGeometry(2, 2), m)); gl.setRenderTarget(rt); gl.render(s, new T.Camera()); gl.setRenderTarget(null);
    const sky = new T.Mesh(new T.SphereGeometry(900, 48, 24), new T.MeshBasicMaterial({ map: rt.texture, side: T.BackSide, depthWrite: false, fog: false })); sky.renderOrder = -10;
    const r = seeded(seed), P = [], C = [], z = []; for (let i = 0; i < 5200; i++) { const y = r() * 2 - 1, t = r() * 6.283, l = Math.sqrt(1 - y * y), mag = r() ** 9, q = col('#ffd2b0').lerp(col('#bcd6ff'), r()).multiplyScalar(.35 + mag * 3); P.push(Math.cos(t) * l * 880, y * 880, Math.sin(t) * l * 880); C.push(q.r, q.g, q.b, 1); z.push(2.4 + mag * 6); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('c', new T.Float32BufferAttribute(C, 4)); g.setAttribute('s', new T.Float32BufferAttribute(z, 1)); const st = new T.Points(g, ptMat()); st.material.uniforms.uS = starScale; st.frustumCulled = false; st.renderOrder = -9; sky.add(st); return sky;
  }
  const glare = (() => { let t; return () => { if (t) return t; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = g.createRadialGradient(128, 128, 0, 128, 128, 128); r.addColorStop(0, '#fff'); r.addColorStop(.08, '#fff'); r.addColorStop(.16, 'rgba(255,255,255,.35)'); r.addColorStop(.4, 'rgba(255,255,255,.08)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); return t = new T.CanvasTexture(c); }; })();
  const flare = (c, s) => { const m = new T.Sprite(new T.SpriteMaterial({ map: glare(), color: col(c), blending: T.AdditiveBlending, depthWrite: false, transparent: true })); m.scale.set(s, s, 1); return m; };

  // ---- Post: bloom and film tone ----
  let post;
  function makePost() {
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), scene = new T.Scene(), c = new T.Camera(); scene.add(quad); quad.frustumCulled = false;
    const vs = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', mat = (u, fs) => new T.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: 'varying vec2 u;' + fs, depthTest: false, depthWrite: false });
    const opt = { type: T.HalfFloatType, generateMipmaps: false };
    const main = new T.WebGLRenderTarget(4, 4, { ...opt, samples: touch ? 2 : 4 }), L = [0, 1, 2].map(() => [new T.WebGLRenderTarget(4, 4, opt), new T.WebGLRenderTarget(4, 4, opt)]);
    const bright = mat({ t: { value: null } }, 'uniform sampler2D t;void main(){vec3 c=min(texture2D(t,u).rgb,vec3(12.));float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.85,1.7,l),1.);}');
    const blur = mat({ t: { value: null }, d: { value: new T.Vector2() } }, 'uniform sampler2D t;uniform vec2 d;void main(){vec3 s=texture2D(t,u).rgb*.227;s+=(texture2D(t,u+d*1.385).rgb+texture2D(t,u-d*1.385).rgb)*.316;s+=(texture2D(t,u+d*3.231).rgb+texture2D(t,u-d*3.231).rgb)*.0703;gl_FragColor=vec4(s,1.);}');
    const comp = mat({ t: { value: null }, a: { value: null }, b: { value: null }, c: { value: null }, k: { value: 1 }, f: { value: 0 } }, `uniform sampler2D t,a,b,c;uniform float k,f;
      vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      void main(){vec3 x=texture2D(t,u).rgb+(texture2D(a,u).rgb*.5+texture2D(b,u).rgb*.55+texture2D(c,u).rgb*.6)*k;x=aces(x*.95)+f;vec2 v=u-.5;x*=1.-dot(v,v)*.55;x=mix(x*12.92,1.055*pow(max(x,0.),vec3(1./2.4))-.055,step(.0031308,x));x+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/200.;gl_FragColor=vec4(x,1.);}`);
    const pass = (m, to) => { quad.material = m; gl.setRenderTarget(to); gl.render(scene, c); };
    post = {
      size(w, h) { main.setSize(w, h); L.forEach((p, i) => p.forEach(r => r.setSize(Math.max(2, w >> i + 2), Math.max(2, h >> i + 2)))); },
      render(sc, flash) {
        gl.setRenderTarget(main); gl.render(sc, cam);
        if (high) { bright.uniforms.t.value = main.texture; pass(bright, L[0][0]); L.forEach(([x, y], i) => { const src = i ? L[i - 1][0] : x; blur.uniforms.t.value = src.texture; blur.uniforms.d.value.set(1 / x.width, 0); pass(blur, y); blur.uniforms.t.value = y.texture; blur.uniforms.d.value.set(0, 1 / x.height); pass(blur, x); }); }
        const q = comp.uniforms; q.t.value = main.texture; q.a.value = L[0][0].texture; q.b.value = L[1][0].texture; q.c.value = L[2][0].texture; q.k.value = high ? 1 : 0; q.f.value = flash; pass(comp, null);
      },
    };
  }

  // ---- Models ----
  const STONE = '#b9ad9c', WOOD = '#7a5638', THATCH = '#b8954f', ROOF = '#a4503a', STEEL = '#8d98a6', DARK = '#3c424d', GLASS = '#ffd9a0', CYAN = '#8feaff', WHITE = '#e9e6e2', G = { glow: 1 }, TT = { tint: 1 };
  const windows = (w, h, d, rows, c = GLASS) => Array.from({ length: rows }, (_, i) => ['box', 0, (i + .7) * h / (rows + .4), 0, w * 1.03, h / rows * .35, d * 1.03, c, G]);
  const HOUSES = [ // four eras, three forms each; one unit is about a street block
    [[['cyl', 0, .22, 0, .7, .44, .7, '#c7a26e'], ['cone', 0, .66, 0, 1, .55, 1, THATCH]], [['box', 0, .25, 0, .9, .5, .6, '#c9b08a'], ['box', 0, .28, .31, .16, .3, .02, GLASS, G]], [['box', 0, .4, 0, .6, .8, .6, '#cdb591'], ['pyr', 0, .95, 0, .75, .35, .75, ROOF]]],
    [[['box', 0, .32, 0, .7, .64, .9, '#d8cbb4'], ['wedge', 0, .74, 0, .72, .95, .5, ROOF, { rx: Math.PI / 2 }], ['box', .36, .34, 0, .02, .14, .5, GLASS, G]], [['box', 0, .55, 0, .55, 1.1, .55, STONE], ['cone', 0, 1.4, 0, .8, .65, .8, '#5c6f86'], ['box', 0, .8, 0, .57, .12, .2, GLASS, G]], [['box', 0, .3, 0, 1.1, .6, .6, '#cbb89a'], ['wedge', 0, .7, 0, .6, 1.12, .5, '#7d4433', { rz: Math.PI / 2, ry: 0 }]]],
    [[['box', 0, .8, 0, .7, 1.6, .7, '#a9b0ba'], ...windows(.7, 1.6, .7, 5)], [['box', 0, 1.5, 0, .55, 3, .55, '#7f8b9b'], ...windows(.55, 3, .55, 9), ['cyl', 0, 3.3, 0, .05, .7, .05, STEEL]], [['box', 0, .4, 0, 1.1, .8, .8, '#b6a794'], ...windows(1.1, .8, .8, 2)]],
    [[['taper', 0, 1.8, 0, .8, 3.6, .8, '#c4cfdb'], ['torus', 0, 1.4, 0, .9, .9, .9, CYAN, { rx: Math.PI / 2, glow: 1 }], ['torus', 0, 2.4, 0, .75, .75, .75, CYAN, { rx: Math.PI / 2, glow: 1 }]], [['sph', 0, .3, 0, 1.3, 1, 1.3, '#dfe7ee'], ['torus', 0, .3, 0, 1.36, 1.36, 1.36, GLASS, { rx: Math.PI / 2, glow: 1 }]], [['box', -.2, 1.2, 0, .3, 2.4, .7, '#aab8c8'], ['box', .2, 1.7, 0, .3, 3.4, .7, '#c9d4df'], ['box', 0, 1.6, 0, .08, 3, .74, CYAN, G]]],
  ];
  const HALL = {
    market: e => [['box', 0, .15, 0, 2.2, .3, 1.6, STONE], ...[-.7, 0, .7].map(x => e < 2 ? ['pyr', x, .75, 0, .7, .5, 1.3, '#d8a13f', TT] : ['cyl', x, 1, 0, .55, 1.7, .55, '#d9c69a']), ['box', 0, .42, .82, 2, .2, .02, GLASS, G]],
    shop: e => [['box', 0, .45, 0, 2, .9, 1.4, e < 2 ? WOOD : '#8c6a5a'], ['wedge', -.5, .98, 0, .55, 1.4, .8, DARK, { rx: Math.PI / 2 }], ['wedge', .4, .98, 0, .55, 1.4, .8, DARK, { rx: Math.PI / 2 }], ['cyl', .8, 1.4, -.4, .26, 2, .26, e < 2 ? STONE : '#9b5543'], ['cyl', .8, 2.42, -.4, .2, .06, .2, '#ff8a3c', G], ['box', 0, .4, .71, 1.6, .22, .02, '#ffb05c', G]],
    school: e => e < 2 ? [['box', 0, .1, 0, 2.2, .2, 1.5, WHITE], ...[-.8, -.4, 0, .4, .8].flatMap(x => [-.55, .55].map(z => ['cyl', x, .65, z, .16, .9, .16, WHITE])), ['wedge', 0, 1.3, 0, 1, 2.2, 1.1, '#d9cdbb', { rz: Math.PI / 2 }]] : [['cyl', 0, .4, 0, 1.6, .8, 1.6, WHITE], ['sph', 0, .85, 0, 1.5, 1.3, 1.5, '#cfd8e2'], ['box', 0, 1.2, .35, .2, .9, .7, DARK], ['torus', 0, .5, 0, 1.68, 1.68, 1.68, CYAN, { rx: Math.PI / 2, glow: 1 }]],
    temple: e => [['box', 0, .15, 0, 1.6, .3, 1.6, STONE], ['taper', 0, 1.3, 0, .7, 2.2, .7, WHITE], ['pyr', 0, 2.75, 0, .42, .8, .42, '#d8a13f', TT], ['oct', 0, 3.4, 0, .3, .5, .3, '#e6c8ff', G]],
    fort: e => e < 3 ? [...[[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([x, z]) => [['cyl', x, .8, z, .6, 1.6, .6, e < 1 ? WOOD : STONE], ['cone', x, 1.85, z, .75, .5, .75, '#777', TT]]), ['box', 0, .45, -1, 2, .9, .22, STONE], ['box', 0, .45, 1, 2, .9, .22, STONE], ['box', -1, .45, 0, .22, .9, 2, STONE], ['box', 1, .45, 0, .22, .9, 2, STONE], ['box', 0, .8, 0, .9, 1.6, .9, STONE]] : [['cyl', 0, .2, 0, 2.4, .4, 2.4, STEEL], ['taper', 0, .9, 0, .5, 1.2, .5, WHITE], ['torus', 0, .45, 0, 2.5, 2.5, 2.5, CYAN, { rx: Math.PI / 2, glow: 1 }]],
    silo: () => [['cyl', 0, .15, 0, 2, .3, 2, DARK], ['cyl', 0, 1, 0, .5, 1.6, .5, WHITE], ['cone', 0, 2.05, 0, .5, .6, .5, '#c33', TT], ['torus', 0, .32, 0, 1.5, 1.5, 1.5, '#ff5a3c', { rx: Math.PI / 2, glow: 1 }]],
    yard: () => [['cyl', 0, .1, 0, 2.6, .2, 2.6, '#6d7682'], ['cyl', 0, 1.5, 0, .55, 2.5, .55, WHITE], ['cone', 0, 3.1, 0, .55, .8, .55, '#c33', TT], ['cyl', .42, .9, 0, .26, 1.4, .26, WHITE], ['cyl', -.42, .9, 0, .26, 1.4, .26, WHITE], ['box', 0, 1.6, -.75, .3, 3.2, .3, STEEL], ['torus', 0, .22, 0, 2.3, 2.3, 2.3, GLASS, { rx: Math.PI / 2, glow: 1 }]],
    battery: () => [['cyl', 0, .15, 0, 1.6, .3, 1.6, DARK], ['sph', 0, .55, 0, .9, .8, .9, STEEL], ['cyl', .1, 1.2, 0, .16, 1.5, .16, WHITE, { rz: -.35 }], ['cyl', .4, 1.95, 0, .2, .1, .2, '#ff5a3c', { rz: -.35, glow: 1 }]],
    field: () => [-.8, -.4, 0, .4, .8].map((x, i) => ['box', x, .04, 0, .3, .08, 1.9, ['#c9a83f', '#88a63c', '#d9bd55', '#79983a', '#c9a83f'][i]]).concat([['box', 1.3, .3, -.5, .5, .6, .5, '#9c4a36'], ['pyr', 1.3, .75, -.5, .62, .35, .62, WOOD]]),
    rig: () => [['cyl', 0, .06, 0, 1.9, .12, 1.9, '#5d5148'], ['taper', 0, .9, 0, .8, 1.7, .8, WOOD], ['box', .5, .3, .4, .5, .5, .5, STEEL], ['box', .1, 1.7, 0, 1, .12, .14, DARK, { rz: .3 }], ['box', .5, .32, .66, .3, .14, .02, GLASS, G]],
    pier: () => [['box', 0, .1, 0, .3, .08, 1.8, WOOD], ['box', .6, .12, .3, .3, .2, .9, '#8a5a3a'], ['cyl', .6, .6, .3, .04, .9, .04, WOOD], ['box', .6, .62, .3, .02, .5, .5, WHITE, TT], ['box', -.7, .12, -.4, .26, .18, .8, '#8a5a3a'], ['box', -.7, .55, -.4, .02, .45, .45, WHITE, TT]],
    camp: () => [['cone', 0, .4, 0, 1, .8, 1, '#a98b62'], ['cone', .9, .3, .5, .7, .6, .7, '#96774f'], ['cone', -.7, .3, .7, .7, .6, .7, '#b59668'], ['sph', .2, .12, .9, .22, .22, .22, '#ff8a3c', G]],
  };
  const MARVEL = [
    [...Array(7)].flatMap((_, i) => { const a = i / 7 * 6.283; return [['box', Math.cos(a) * 1.5, .7, Math.sin(a) * 1.5, .35, 1.4, .3, STONE, { ry: -a }], ['box', Math.cos(a + .45) * 1.5, 1.45, Math.sin(a + .45) * 1.5, .3, .2, 1.35, STONE, { ry: -a - .45 }]]; }),
    [['pyr', 0, 1.3, 0, 3.6, 2.6, 3.6, '#dcbf85'], ['pyr', 0, 2.42, 0, .54, .4, .54, '#ffe08a', G]],
    [['box', 0, .2, 0, 3.4, .4, 2.4, WHITE], ['box', 0, .9, 0, 2.4, 1.1, 1.5, '#d9cdbb'], ...[-1.3, -.8, -.27, .27, .8, 1.3].map(x => ['cyl', x, .95, 1, .18, 1.2, .18, WHITE]), ['sph', 0, 1.6, 0, 1.4, 1.2, 1.4, '#7d9fae'], ['oct', 0, 2.5, 0, .2, .4, .2, GLASS, G]],
    [['box', 0, .8, 0, 1.2, 1.6, 3, STONE], ['wedge', 0, 1.8, 0, 1.2, 3, .9, '#5c6f86', { rx: Math.PI / 2 }], ['box', -.45, 1.6, 1.5, .55, 3.2, .55, STONE], ['box', .45, 1.6, 1.5, .55, 3.2, .55, STONE], ['cone', -.45, 3.8, 1.5, .7, 1.4, .7, '#5c6f86'], ['cone', .45, 3.8, 1.5, .7, 1.4, .7, '#5c6f86'], ['cyl', 0, 1.6, 1.64, .7, .04, .7, '#ff9de0', { rx: Math.PI / 2, glow: 1 }]],
    [['cyl', 0, .7, 0, 2, 1.4, 2, WHITE], ['sph', 0, 1.4, 0, 2, 1.9, 2, '#8fa7a0'], ['cyl', .5, 2.1, .5, .34, 1.8, .34, '#caa45a', { rx: .7, rz: -.7 }], ['torus', 0, 1.35, 0, 2.05, 2.05, 2.05, GLASS, { rx: Math.PI / 2, glow: 1 }]],
    [...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => ['box', x * .55, 1.1, z * .55, .22, 2.4, .22, '#6e4a3c', { rx: -z * .3, rz: x * .3 }]), ['box', 0, 1.1, 0, 1.5, .16, 1.5, '#6e4a3c'], ['taper', 0, 3.6, 0, .55, 3.2, .55, '#6e4a3c'], ['sph', 0, 5.3, 0, .24, .24, .24, GLASS, G]],
    [['box', 0, .9, 0, 3.6, 1.8, .5, '#b9bec4'], ['box', 0, .5, .35, 3.4, .9, .5, '#a5abb2', { rx: .4 }], ...[-1, 0, 1].map(x => ['box', x, .8, .56, .3, .9, .1, CYAN, G])],
    [['cyl', 0, .3, 0, 2, .6, 2, STEEL], ['cyl', 0, 9, 0, .12, 18, .12, WHITE], ['cyl', 0, 6, 0, .16, 24, .02, CYAN, G], ['sph', 0, 18, 0, 1.4, .7, 1.4, WHITE], ['torus', 0, 18, 0, 2.2, 2.2, 2.2, CYAN, { rx: Math.PI / 2, glow: 1 }]],
  ];
  const man = (body, x = 0, z = 0, hat = body) => [['taper', x, .28, z, .24, .4, .2, body, TT], ['sph', x, .57, z, .17, .18, .17, '#d9a27a'], ['cone', x, .67, z, .2, .12, .2, hat], ['box', x - .05, .06, z, .07, .18, .08, DARK], ['box', x + .05, .06, z, .07, .18, .08, DARK]];
  const horse = c => [['box', 0, .36, 0, .2, .24, .58, c], ['box', 0, .56, .3, .12, .32, .16, c, { rx: .5 }], ['box', 0, .7, .42, .1, .12, .24, c], ...[[-.07, -.2], [.07, -.2], [-.07, .2], [.07, .2]].map(([x, z]) => ['box', x, .12, z, .05, .26, .05, c])];
  const TROOP = [
    [[...man('#888', 0, 0, '#b08a4a'), ['cyl', .17, .5, .05, .025, 1, .025, WOOD], ['cone', .17, 1.03, .05, .07, .12, .07, STEEL], ['cyl', -.14, .33, .1, .26, .03, .26, '#c9a04a', { rx: Math.PI / 2 }]],
      [...man('#888', 0, 0, '#2b2b33'), ['box', 0, .72, 0, .3, .04, .14, '#2b2b33'], ['cyl', .13, .45, .12, .03, .7, .03, WOOD, { rx: .3 }]],
      [...man('#888', 0, 0, '#4e5a44'), ['sph', 0, .62, 0, .22, .14, .22, '#4e5a44'], ['box', .1, .36, .16, .05, .06, .42, DARK]],
      [...man('#888', 0, 0, WHITE), ['box', 0, .38, -.12, .26, .3, .12, STEEL], ['box', 0, .58, .08, .14, .05, .04, CYAN, G], ['box', .15, .36, .16, .07, .07, .5, WHITE], ['box', .15, .36, .43, .04, .04, .05, CYAN, G]]],
    [[...horse('#8a5a3a'), ...man('#888').map(p => { p = [...p]; p[2] += .42; p[4] *= 1; return p; }), ['cyl', .16, .8, .2, .025, 1.1, .025, WOOD, { rx: 1.1 }]],
      [...horse('#4a3a34'), ...man('#888', 0, 0, STEEL).map(p => { p = [...p]; p[2] += .42; return p; }), ['box', .16, .95, .1, .03, .5, .05, STEEL, { rx: .5 }], ['box', 0, .38, 0, .23, .14, .4, '#888', TT]],
      [['box', 0, .2, 0, .62, .2, .95, '#5a6249'], ['box', -.27, .14, 0, .16, .24, 1.05, DARK], ['box', .27, .14, 0, .16, .24, 1.05, DARK], ['box', 0, .4, -.05, .4, .2, .46, '#666', TT], ['cyl', 0, .42, .5, .07, .75, .07, DARK, { rx: Math.PI / 2 }]],
      [['box', 0, .95, 0, .5, .36, .7, WHITE], ['box', 0, 1.16, .05, .34, .12, .4, '#777', TT], ['box', 0, .98, .36, .32, .07, .02, '#ff6a4a', G], ...[[-.3, -.25], [.3, -.25], [-.3, .25], [.3, .25]].flatMap(([x, z]) => [['box', x, .62, z, .1, .5, .12, STEEL, { rz: x > 0 ? .3 : -.3 }], ['box', x * 1.35, .22, z, .09, .5, .1, STEEL, { rz: x > 0 ? -.15 : .15 }]]), ['cyl', .2, .95, .55, .07, .6, .07, DARK, { rx: Math.PI / 2 }]]],
    [[['box', 0, .2, 0, .4, .1, .7, WOOD], ['cyl', -.22, .18, .22, .3, .05, .3, WOOD, { rz: Math.PI / 2 }], ['cyl', .22, .18, .22, .3, .05, .3, WOOD, { rz: Math.PI / 2 }], ['box', 0, .55, .05, .06, .9, .06, WOOD, { rx: -.6 }], ['sph', 0, .9, -.25, .18, .18, .18, STONE], ['box', 0, .32, -.3, .3, .1, .1, '#888', TT]],
      [['cyl', 0, .34, .1, .18, .85, .18, '#8a6a34', { rx: 1.3 }], ['cyl', -.2, .22, 0, .42, .06, .42, WOOD, { rz: Math.PI / 2 }], ['cyl', .2, .22, 0, .42, .06, .42, WOOD, { rz: Math.PI / 2 }], ['box', 0, .16, -.35, .12, .1, .5, WOOD], ['box', 0, .3, -.1, .3, .08, .1, '#888', TT]],
      [['box', 0, .18, 0, .5, .18, .8, '#5a6249'], ['cyl', 0, .55, .3, .12, 1.2, .12, DARK, { rx: 1 }], ['box', 0, .36, -.1, .44, .26, .3, '#666', TT], ['cyl', -.27, .16, 0, .32, .08, .32, DARK, { rz: Math.PI / 2 }], ['cyl', .27, .16, 0, .32, .08, .32, DARK, { rz: Math.PI / 2 }]],
      [['cyl', 0, .22, 0, .85, .14, .85, WHITE], ['torus', 0, .16, 0, .85, .85, .85, CYAN, { rx: Math.PI / 2, glow: 1 }], ['box', 0, .4, 0, .4, .26, .5, '#777', TT], ['box', -.1, .5, .5, .06, .1, 1, STEEL], ['box', .1, .5, .5, .06, .1, 1, STEEL], ['sph', 0, .5, 1, .13, .13, .13, '#c9a0ff', G]]],
  ];
  // Warships, nose towards -z, one unit is the ship's radius.
  const hull = '#c3c9d2', dk = '#5b636f';
  function greeble(seed, n, w, h, l, y = 0) { const r = seeded(seed), o = []; for (let i = 0; i < n; i++) { const z = (r() - .5) * l * 2, s = 1 - Math.abs(z / l) * .35, x = (r() - .5) * w * 2 * s; o.push(['box', x, y + h * (r() < .5 ? 1 : -1), z, .03 + r() * .16, .02 + r() * .1, .04 + r() * .22, r() < .5 ? hull : dk]); if (r() < .4) o.push(['box', x, y + h * .4 * (r() - .5), z, w * 2.02 * s, .012, .04 + r() * .12, GLASS, { glow: .8 }]); } return o; }
  const engine = (x, y, z, s) => [['cyl', x, y, z, s, .16, s, dk, { rx: Math.PI / 2 }], ['cyl', x, y, z + .09, s * .76, .02, s * .76, '#9fe4ff', { rx: Math.PI / 2, glow: 1.6 }]];
  const FLEETKIT = [
    [['cone', 0, 0, -.25, .3, 1.5, .24, hull, { rx: -Math.PI / 2 }], ['box', 0, 0, .3, 1.5, .05, .5, hull], ['box', -.72, 0, .1, .07, .12, 1, '#888', TT], ['box', .72, 0, .1, .07, .12, 1, '#888', TT], ['sph', 0, .1, -.2, .16, .14, .4, '#26394a'], ...engine(0, 0, .55, .26)],
    [['box', 0, 0, 0, .42, .3, 1.7, hull], ['cone', 0, 0, -1.1, .5, .6, .36, hull, { rx: -Math.PI / 2 }], ['box', 0, .2, .35, .24, .26, .6, dk], ['box', 0, .18, -.3, .44, .04, .5, '#888', TT], ['box', -.4, 0, .4, .42, .08, .7, hull], ['box', .4, 0, .4, .42, .08, .7, hull], ['box', 0, .34, .2, .22, .04, .02, GLASS, G], ...engine(-.14, 0, .88, .22), ...engine(.14, 0, .88, .22), ...greeble(3, 10, .2, .16, .8)],
    [['box', 0, 0, .1, .5, .34, 1.9, hull], ['box', 0, 0, -1, .3, .22, .6, hull], ['box', 0, .02, -.2, .54, .06, 1.2, '#888', TT], ['box', 0, .3, .5, .26, .34, .5, hull], ['box', 0, .5, .4, .36, .08, .2, dk], ['box', 0, .42, .24, .24, .05, .02, GLASS, G], ['cyl', 0, 0, -1.35, .08, .3, .08, CYAN, { rx: Math.PI / 2, glow: 1 }], ['box', -.45, -.05, .55, .32, .16, .9, dk], ['box', .45, -.05, .55, .32, .16, .9, dk], ...engine(-.45, -.05, 1.03, .24), ...engine(.45, -.05, 1.03, .24), ...engine(0, 0, 1.08, .34), ...greeble(7, 26, .26, .18, .95)],
    [['box', 0, 0, 0, .95, .2, 2, hull], ['box', 0, .11, -.1, .7, .03, 1.7, dk], ...[-.6, -.2, .2, .6].map(z => ['box', 0, .13, z, .6, .01, .05, '#ffd27a', G]), ['box', .55, .3, .3, .2, .4, .5, hull], ['box', .55, .42, .1, .16, .06, .1, GLASS, G], ['box', -.52, .02, 0, .08, .26, 1.7, '#888', TT], ['box', .52, .02, 0, .08, .26, 1.7, '#888', TT], ['box', 0, -.03, -1.01, .7, .1, .02, CYAN, G], ...engine(-.3, 0, 1.03, .26), ...engine(0, 0, 1.03, .26), ...engine(.3, 0, 1.03, .26), ...greeble(11, 24, .46, -.12, .95)],
    [['box', 0, 0, .15, .7, .42, 1.7, hull], ['cone', 0, 0, -1.05, .85, .9, .5, hull, { rx: -Math.PI / 2 }], ['box', 0, .24, 0, .5, .1, 1.3, '#888', TT], ['box', 0, .45, .5, .4, .4, .5, hull], ['box', 0, .7, .45, .6, .08, .24, dk], ['box', 0, .6, .24, .32, .06, .02, GLASS, G], ...[-.4, .05].flatMap(z => [['cyl', 0, .33, z, .26, .12, .26, dk], ['box', -.06, .37, z - .2, .05, .05, .4, dk], ['box', .06, .37, z - .2, .05, .05, .4, dk]]), ['box', -.52, 0, .5, .34, .24, 1, hull], ['box', .52, 0, .5, .34, .24, 1, hull], ...[-.52, -.17, .17, .52].flatMap(x => engine(x, 0, 1.03, .28)), ...greeble(17, 46, .37, .22, .9)],
    [['cyl', 0, 0, 0, .9, 1.9, .5, hull, { rx: Math.PI / 2 }], ['taper', 0, 0, -1.2, .9, .7, .5, dk, { rx: -Math.PI / 2 }], ['torus', 0, 0, -.55, 1.7, 1.7, 1.7, '#888', TT], ['torus', 0, 0, -.55, 1.55, 1.55, 1.55, '#c9a0ff', G], ['box', 0, 0, -.55, 1.6, .08, .12, dk], ['box', 0, 0, -.55, .08, 1.6, .12, dk], ['sph', 0, 0, -1.5, .3, .3, .3, '#e2c8ff', { glow: 1.5 }], ['box', 0, .5, .4, .3, .7, .5, hull], ['box', 0, .9, .3, .5, .08, .3, '#888', TT], ['box', 0, -.4, .4, .2, .5, .7, dk], ...[-.3, 0, .3].flatMap(x => [.14, -.14].flatMap(y => engine(x, y, 1, .24))), ...greeble(23, 80, .42, .26, .9)],
    [['cyl', 0, 0, 0, .6, 1.4, .6, hull], ['torus', 0, 0, 0, 1.9, 1.9, 1.9, '#888', { rx: Math.PI / 2, tint: 1 }], ['box', 0, 0, 0, 1.8, .1, .14, dk], ['box', 0, 0, 0, .14, .1, 1.8, dk], ['sph', 0, .8, 0, .5, .4, .5, dk], ['oct', 0, 1.1, 0, .16, .3, .16, '#ff6a4a', G], ['torus', 0, 0, 0, .66, .66, .66, GLASS, { rx: Math.PI / 2, glow: 1 }]],
  ];
  const lazy = f => { const m = {}; return k => m[k] ??= f(k); };
  const shipGeo = lazy(k => kit(FLEETKIT[k]));

  // ---- Globe scene ----
  const PL = (() => {
    const scene = new T.Scene(), sun = new T.DirectionalLight('#fff1dc', 2.55), hemi = new T.HemisphereLight('#9fb8ff', '#40303a', .7), group = new T.Group(); scene.add(sun, sun.target, hemi, group);
    sun.castShadow = true; sun.shadow.mapSize.set(touch ? 1024 : 2048, touch ? 1024 : 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
    const pools = {}, pool = (k, geo, cap) => pools[k] ??= new Pool(scene, geo(), kitMat, cap), orient = new T.Matrix4(), tmp = new T.Matrix4(), S3 = V();
    let p = -1, sys, S, heights, ground, sea, borders, washes, sparks, sig = '', view = { q: new T.Quaternion(), d: 26, vx: 0, vy: 0 }, sunny, star, dyson, ring, seen = new Map(), armyPos = new Map(), fxDone = new Set(), missiles = new Map(), hexes, cursor, orbit = new Map(), rock;
    const heightOf = [-.42, .05, .5, .1, .16, .12, .1, .16];
    function weigh(x, y, z) { // blends the nearest territories: height and which terrain is strongest
      const n = fbm(x * 2.4 + 3, y * 2.4, z * 2.4) - .47, m = fbm(x * 2.4, y * 2.4 + 8, z * 2.4) - .47, o = fbm(x * 2.4, y * 2.4, z * 2.4 + 17) - .47, a = x + n * .34, b = y + m * .34, c = z + o * .34, k = sys.f * sys.f * 5.2;
      let tot = 0, h = 0, best = -9, bi = 0, next = -9, ni = 0, rocky = 0;
      for (let i = 0; i < S.pts.length; i++) { const q = S.pts[i], d = a * q[0] + b * q[1] + c * q[2]; if (d > .5) { const w = Math.exp((d - 1) * k * 2), t = sys.tiles[i].t; tot += w; h += w * heightOf[t]; if (t === 2) rocky += w; if (d > best) { next = best; ni = bi; best = d; bi = i; } else if (d > next) { next = d; ni = i; } } }
      h /= tot; rocky /= tot; const f = fbm(x * 9, y * 9, z * 9), rid = 1 - Math.abs(fbm(x * 7 + 5, y * 7, z * 7) * 2 - .94) * 2.2;
      return { h: h + (f - .47) * .22 + rocky * rocky * Math.max(0, rid) * .95, i: bi, ni, mix: .5 * Math.max(0, 1 - (best - next) * sys.f * 9), rocky };
    }
    const heightAt = (x, y, z) => Math.max(.015, weigh(x, y, z).h);
    function icoMesh(n) { // welded, finely divided sphere
      const base = sphere(1), F = []; base.nb.forEach((l, a) => l.forEach((b, k) => { const c = l[(k + 1) % l.length]; if (a < b && a < c) F.push([a, b, c]); }));
      const map = new Map(), P = [], I = [], at = (x, y, z) => { const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l; const k = Math.round((x + 1) * 2e4) * 40001 * 40001 + Math.round((y + 1) * 2e4) * 40001 + Math.round((z + 1) * 2e4); let i = map.get(k); if (i === undefined) { i = P.length / 3; map.set(k, i); P.push(x, y, z); } return i; };
      for (let [a, b, c] of F) {
        a = base.pts[a]; b = base.pts[b]; c = base.pts[c]; const out = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), o2 = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), o3 = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
        if (out * a[0] + o2 * a[1] + o3 * a[2] < 0) [b, c] = [c, b];
        const g = (i, j) => at(...[0, 1, 2].map(d => a[d] * (n - i - j) + b[d] * i + c[d] * j));
        for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) { I.push(g(i, j), g(i + 1, j), g(i, j + 1)); if (i + j < n - 1) I.push(g(i + 1, j), g(i + 1, j + 1), g(i, j + 1)); }
      }
      return { P, I };
    }
    const surf = d => V(...d).multiplyScalar(R * 1 + heightAt(...d));
    const noiseMat = (m, body, extra = '') => { m.onBeforeCompile = s => { Object.assign(s.uniforms, uni); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP;uniform float uT;uniform vec3 uSun;${NOISE}${extra}`).replace('#include <color_fragment>', '#include <color_fragment>\n' + body); }; return m; };
    const haze = (r, side, front) => new T.Mesh(new T.SphereGeometry(r, 64, 48), new T.ShaderMaterial({ transparent: true, depthWrite: false, side, blending: T.AdditiveBlending, uniforms: { ...uni, c: { value: col('#7fc4ff') } }, vertexShader: 'varying vec3 n,w;void main(){n=normalize(position);w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: `varying vec3 n,w;uniform vec3 c,uSun;void main(){vec3 v=normalize(cameraPosition-w);float f=dot(n,v);float s=smoothstep(-.35,.55,dot(n,uSun));${front ? 'float a=pow(1.-clamp(f,0.,1.),3.2)*.75;' : 'float a=pow(clamp(-f*2.6,0.,1.),2.6)*1.5;'}vec3 k=mix(vec3(1.,.42,.2),c,smoothstep(0.,.5,s));gl_FragColor=vec4(k*a*(s*.95+.03),1.);}` }));
    const airIn = haze(R * 1.022, T.FrontSide, true), airOut = haze(R * 1.13, T.BackSide, false);
    const clouds = new T.Mesh(new T.SphereGeometry(R * 1.075, 72, 48), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...uni, cv: { value: 1 } }, vertexShader: 'varying vec3 n;void main(){n=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 n;uniform float uT,uFade,cv;uniform vec3 uSun;${NOISE}void main(){vec3 p=n*2.6+vec3(uT*.006,0.,uT*.004);float q=fbm(p+fbm(p*1.6)*1.3);float a=smoothstep(.5,.74,q)*uFade*cv;if(a<.01)discard;float s=smoothstep(-.2,.5,dot(n,uSun));float e=smoothstep(.5,.9,fbm(p+uSun*.06+fbm(p*1.6)*1.3));gl_FragColor=vec4(mix(vec3(.05,.06,.1),mix(vec3(1.,.93,.86),vec3(.62,.66,.78),e),s)*1.05,a*.86);}` })); clouds.renderOrder = 3;
    scene.add(airOut, airIn, clouds);

    function setup() {
      scene.add(nebula('#120a1e', '#5a2342', '#1f5f78', 3)); star = flare('#ffe6c4', 210); sunny = new T.Mesh(new T.SphereGeometry(9, 32, 16), new T.MeshBasicMaterial({ color: col('#ffe9c9').multiplyScalar(6) })); scene.add(star, sunny); sparks = new Sparks(scene, 2600);
      const hx = kit([['cyl', 0, 0, 0, 1, .04, 1, '#c9a86a'], ['cyl', 0, .03, 0, .8, .02, .8, '#ffcf87', G]]); dyson = new T.InstancedMesh(hx, kitMat, 1500); dyson.frustumCulled = false; dyson.count = 0; scene.add(dyson);
      const seg = kit([['box', 0, 0, 0, 1.2, .12, .5, hull], ['box', 0, .1, 0, 1, .1, .2, '#888', TT], ['box', 0, -.07, 0, .9, .02, .36, GLASS, G]]); ring = new T.InstancedMesh(seg, kitMat, 72); ring.count = 0; ring.frustumCulled = false; scene.add(ring); ring.setColorAt(0, col('#fff')); dyson.setColorAt(0, col('#fff'));
      cursor = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false, vertexColors: true, blending: T.AdditiveBlending })); cursor.renderOrder = 6; scene.add(cursor);
    }
    function build(np) {
      p = np; sys = world.sys[p]; S = sphere(sys.f); sig = ''; armyPos.clear(); orbit.clear();
      for (const m of [ground, sea, hexes]) if (m) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); }
      const B = BIOMES[sys.b], n = sys.f > 2 ? (touch ? 62 : 84) : (touch ? 44 : 60), { P, I } = icoMesh(n), C = new Float32Array(P.length), cs = B.c.map(col), snow = col(sys.b === 3 ? '#6b4a44' : '#f1f4f8'), sand = col(sys.b === 3 ? '#3a2422' : '#d8c08c'), rockc = col('#7c7068'), c = new T.Color(); heights = null;
      for (let i = 0; i < P.length; i += 3) {
        const x = P[i], y = P[i + 1], z = P[i + 2], w = weigh(x, y, z), t = sys.tiles[w.i].t; c.copy(cs[t]); if (t && sys.tiles[w.ni].t) c.lerp(cs[sys.tiles[w.ni].t], w.mix);
        if (t === 0) c.copy(sand).multiplyScalar(.55 + Math.max(-.4, w.h) * .8); else if (w.h < .05) c.lerp(sand, .75);
        if (w.rocky > .35) c.lerp(rockc, Math.min(1, (w.rocky - .35) * 1.6)); if (w.h > .92 - (Math.abs(y) > .75 ? .5 : 0)) c.lerp(snow, Math.min(1, (w.h - .92 + (Math.abs(y) > .75 ? .5 : 0)) * 4));
        if (Math.abs(y) > .86 && sys.b !== 3 && sys.b !== 1) c.lerp(snow, Math.min(1, (Math.abs(y) - .86) * 12));
        const k = .86 + fbm(x * 20, y * 20, z * 20) * .3; C[i] = c.r * k; C[i + 1] = c.g * k; C[i + 2] = c.b * k; const r = R + w.h; P[i] = x * r; P[i + 1] = y * r; P[i + 2] = z * r;
      }
      let g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
      ground = new T.Mesh(g, noiseMat(new T.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), 'float gn=fbm(vP*3.2),gd=fbm(vP*13.);diffuseColor.rgb*=.62+.5*gn+.4*gd;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.12,1.03,.82),smoothstep(.4,.7,fbm(vP*1.1)));')); ground.receiveShadow = ground.castShadow = true;
      const lava = sys.b === 3, mat = new T.MeshPhysicalMaterial({ color: col(B.c[0]), roughness: lava ? .9 : .14, metalness: 0, transparent: true, opacity: lava ? 1 : .86, clearcoat: lava ? 0 : .6, clearcoatRoughness: .2 });
      noiseMat(mat, lava ? 'float lv=fbm(vP*1.6+uT*.03);diffuseColor.rgb*=.4;' : 'float sw=fbm(vP*2.+uT*.02);diffuseColor.rgb*=.75+.5*sw;', lava ? '' : ''); const o = mat.onBeforeCompile;
      mat.onBeforeCompile = s => { o(s); s.fragmentShader = lava ? s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vec3(3.,.55,.08)*smoothstep(.42,.72,lv);') : s.fragmentShader.replace('#include <normal_fragment_maps>', 'vec3 wv=vP*5.;float wt=uT*.35;vec3 wn=vec3(n3(wv+wt),n3(wv.yzx+wt+9.),n3(wv.zxy-wt+4.))-.5;wn+=.6*(vec3(n3(wv*3.1-wt),n3(wv.yzx*3.1+wt+2.),n3(wv.zxy*3.1+wt))-.5);normal=normalize(normal+wn*.16);'); };
      sea = new T.Mesh(new T.SphereGeometry(R, 128, 96), mat); sea.receiveShadow = true; sea.renderOrder = 1;
      const lines = []; S.corners.forEach((l, i) => l.forEach((a, k) => { if (S.nb[i][k] < i) return; const b = l[(k + 1) % l.length]; for (let q = 0; q < 4; q++) for (const u of [q / 4, (q + 1) / 4]) { const v = V(...a).lerp(V(...b), u).normalize(); lines.push(...v.multiplyScalar(R + heightAt(v.x, v.y, v.z) + .03).toArray()); } }));
      g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(lines, 3)); hexes = new T.LineSegments(g, new T.LineBasicMaterial({ color: '#fff', transparent: true, opacity: .13, depthWrite: false })); hexes.renderOrder = 4;
      scene.add(ground, sea, hexes); airIn.material.uniforms.c.value.set(B.sky); airOut.material.uniforms.c.value.set(B.sky); clouds.material.uniforms.cv.value = [1, .35, .9, .8, 1, 1, .15][sys.b];
      orbitRock(); refresh();
    }
    function orbitRock() { if (rock) { scene.remove(rock); rock.geometry.dispose(); } const r = seeded(p * 77 + 5); const { P, I } = icoMesh(16), s = 1.3 + r() * 1.5; for (let i = 0; i < P.length; i += 3) { const k = s * (1 + (fbm(P[i] * 3 + p, P[i + 1] * 3, P[i + 2] * 3) - .5) * .22); P[i] *= k; P[i + 1] *= k; P[i + 2] *= k; } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); rock = new T.Mesh(g, noiseMat(new T.MeshStandardMaterial({ color: ['#a9a3a0', '#b58d72', '#8fa3b0'][p % 3], roughness: 1 }), 'diffuseColor.rgb*=.5+fbm(vP*4.);')); const a = r() * 6.28; rock.position.set(Math.cos(a) * 34, 6 + r() * 9, Math.sin(a) * 34); scene.add(rock); }
    // Places a kit on the ground at direction d, turned by ang, scaled by s.
    function stand(d, r, ang, s, m = tmp) { const u = V(d.x, d.y, d.z).normalize(), e = V().crossVectors(Math.abs(u.y) > .95 ? V(1, 0, 0) : UP, u).normalize(), n = V().crossVectors(u, e), f = e.clone().multiplyScalar(Math.cos(ang)).addScaledVector(n, Math.sin(ang)), g = V().crossVectors(f, u); orient.makeBasis(f, u, g); m.copy(orient).scale(S3.setScalar(s)); if (s.x) m.copy(orient).scale(s); m.setPosition(u.multiplyScalar(r)); return m; }
    const spot = (i, r, k) => { // k-th golden-angle spot within a territory
      const c = V(...S.pts[i]), q = S.corners[i][0], e = V(...q).sub(c), size = e.length(), n = V().crossVectors(c, e).normalize().multiplyScalar(size), a = k * 2.39996 + r * 6.28, l = Math.sqrt((k + .6) / 26) * .74; return c.addScaledVector(e, Math.cos(a) * l).addScaledVector(n, Math.sin(a) * l).normalize();
    };
    function refresh() {
      for (const k in pools) if (k[0] !== '!') pools[k].begin();
      const u = 3.6 / sys.f * .26 * (sys.f < 3 ? .8 : 1), bv = [], bc = [], c = new T.Color();
      sys.tiles.forEach((t, i) => {
        const r = seeded(i * 7919 + p * 104729 + 11), civ = world.civs[t.o], tint = civ ? c.set(FACTIONS[civ.f].c).clone() : col('#998877'), e = civ ? era(civ.age) : 0, put = (k, geo, d, s, a, h = 0) => { const y = heightAt(d.x, d.y, d.z); if (h !== null && y < .03 && t.t) return; pool(k, geo).add(stand(d, R + y + (h || 0), a, s), tint); };
        if (t.b || t.o === NATIVE) {
          const base = spot(i, r(), 0), key = t.b === 'work' ? (t.t === 0 ? 'pier' : TERR[t.t].y.fo ? 'field' : 'rig') : t.b || 'camp', n = key === 'field' ? 3 : key === 'pier' || key === 'rig' ? 2 : 1, ee = ['market', 'shop', 'school', 'temple', 'fort'].includes(key) ? e : 0;
          for (let k = 0; k < n; k++) put(key + ee, () => kit(HALL[key](ee)), n > 1 ? spot(i, .13, 7 + k * 5) : base, u * (n > 1 ? .85 : 1.35), r() * 6.28, null);
        }
        if (t.o >= 0) { const n = [0, 5, 12, 22][t.l] + (civ.home === p && civ.cap === i ? 7 : 0); for (let k = 0; k < n; k++) { const v = r() * 3 | 0, s = u * (.62 + r() * .3) * (e > 1 ? Math.max(.55, 1.25 - k / n) : 1); if (t.t || k < 4) put(`h${e}${v}`, () => kit(HOUSES[e][v]), spot(i, .37, k + 1), s, r() * 6.28, t.t ? 0 : null); } }
        const wood = t.t === 6 ? 34 - t.l * 7 : t.t === 1 ? 6 - t.l : 0;
        if (wood > 0 && sys.b !== 3 && sys.b !== 6) for (let k = 0; k < wood; k++) put(sys.b === 5 ? 'palm' : 'tree', () => kit(sys.b === 5 ? [['cyl', 0, .4, 0, .1, .8, .1, WOOD], ['sph', 0, .95, 0, .95, .45, .95, '#2f7a36'], ['sph', .2, 1.12, .1, .55, .35, .55, '#48973e']] : [['cyl', 0, .15, 0, .12, .3, .12, WOOD], ['cone', 0, .55, 0, .62, .7, .62, '#2f5f37'], ['cone', 0, .95, 0, .44, .6, .44, '#3c7443']]), spot(i, .8, k), u * (.6 + r() * .5), r() * 6);
        if (t.t === 4) for (let k = 0; k < 9; k++) put('gem', () => kit([['oct', 0, .5, 0, .4, 1.5, .4, '#9feaf5', { glow: .45, rz: .15 }], ['oct', .25, .3, .1, .26, .9, .26, '#c4b3ff', { glow: .45, rz: -.3 }]]), spot(i, .55, k + 2), u * (.6 + r()), r() * 6);
        if (t.t === 5) for (let k = 0; k < 6; k++) put('ruin', () => kit([['cyl', 0, .4, 0, .2, .8, .2, '#cbbd9f'], ['cyl', .5, .22, .2, .2, .44, .2, '#cbbd9f'], ['box', .2, .05, .1, 1.1, .1, .7, '#b3a68b'], ['cyl', -.4, .1, .3, .2, .7, .2, '#cbbd9f', { rz: 1.4 }]]), spot(i, .2, k * 2 + 2), u * (.7 + r() * .5), r() * 6);
        if (t.o < 0) return;
        const c0 = V(...S.pts[i]); // glowing border where the neighbour has another owner, fading inwards
        S.nb[i].forEach((j, k) => {
          if (sys.tiles[j].o === t.o) return; const a = V(...S.corners[i][k]), b = V(...S.corners[i][(k + 1) % S.corners[i].length]);
          for (let q = 0; q < 4; q++) { const e0 = a.clone().lerp(b, q / 4), e1 = a.clone().lerp(b, (q + 1) / 4), quad = (f0, f1, a0, a1, lift) => { const v = [[e0, f0, a0], [e1, f0, a0], [e1, f1, a1], [e0, f0, a0], [e1, f1, a1], [e0, f1, a1]]; for (const [x, f, al] of v) { const d = x.clone().lerp(c0, f).normalize(); bv.push(...d.multiplyScalar(R + heightAt(d.x, d.y, d.z) + lift).toArray()); bc.push(tint.r * 1.25, tint.g * 1.25, tint.b * 1.25, al); } }; quad(.012, .045, .95, .95, .05); quad(.045, .3, .3, 0, .045); }
        });
      });
      for (const c of world.civs) if (c.home === p && !c.dead) c.won.forEach((w, k) => { if (w < 8) { const d = spot(c.cap, .13, 17 + k * 2); pool('w' + w, () => kit(MARVEL[w])).add(stand(d, R + heightAt(d.x, d.y, d.z), k, u * 1.25), col(FACTIONS[c.f].c)); } });
      for (const k in pools) if (k[0] !== '!') pools[k].end();
      if (borders) { scene.remove(borders); borders.geometry.dispose(); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(bv, 3)); g.setAttribute('color', new T.Float32BufferAttribute(bc, 4)); borders = new T.Mesh(g, borderMat); borders.renderOrder = 5; scene.add(borders);
    }
    const borderMat = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide });
    let curKey = '';
    function setCursor() {
      const list = []; if (sel.tile !== undefined && sel.tile !== null) list.push([sel.tile, 1, '#ffffff']); if (sel.hover >= 0 && sel.hover !== sel.tile) list.push([sel.hover, .4, '#ffffff']);
      const k = p + JSON.stringify(list); if (k === curKey) return; curKey = k; const v = [], c = [];
      for (const [i, al, h] of list) { const c0 = V(...S.pts[i]), cc = col(h); S.corners[i].forEach((a, k, l) => { const b = l[(k + 1) % l.length]; for (let q = 0; q < 4; q++) { const e0 = V(...a).lerp(V(...b), q / 4), e1 = V(...a).lerp(V(...b), (q + 1) / 4); for (const [x, f, o] of [[e0, .05, .9], [e1, .05, .9], [e1, .09, .9], [e0, .05, .9], [e1, .09, .9], [e0, .09, .9], [e0, .09, .22], [e1, .09, .22], [e1, .4, 0], [e0, .09, .22], [e1, .4, 0], [e0, .4, 0]]) { const d = x.clone().lerp(c0, f).normalize(); v.push(...d.multiplyScalar(R + heightAt(d.x, d.y, d.z) + .07).toArray()); c.push(cc.r, cc.g, cc.b, o * al); } } }); }
      cursor.geometry.dispose(); const g = cursor.geometry = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 4));
    }
    const signature = () => { let s = ''; for (const t of sys.tiles) s += t.o + (t.b || '') + t.l + (t.o >= 0 ? era(world.civs[t.o].age) : '') + ','; for (const c of world.civs) if (c.home === p) s += c.cap + '.' + c.won.length + ';'; return s; };
    const heightMemo = new Map(), tileTop = i => { const k = p * 1000 + i; let h = heightMemo.get(k); if (h === undefined) { const d = S.pts[i]; heightMemo.set(k, h = heightAt(...d)); } return h; };
    // Where an army stands: beside the town, on the side facing its road.
    const camp = i => { const c = V(...S.pts[i]), q = V(...S.corners[i][2 % S.corners[i].length]); return c.lerp(q, .52).normalize(); };
    function armies(dt) {
      const u = 3.6 / sys.f * .235, live = new Set(); for (const k in pools) if (k[0] === '!') pools[k].begin();
      for (const a of world.armies) {
        if (a.p !== p) continue; live.add(a.id); const goal = camp(a.at); if (a.path.length && a.g) goal.lerp(camp(a.path[0]), a.g).normalize();
        let s = armyPos.get(a.id); if (!s) armyPos.set(a.id, s = { d: goal.clone(), a: 0, y: tileTop(a.at) }); const was = s.d.clone(); s.d.lerp(goal, 1 - Math.exp(-dt * 6)).normalize();
        const mv = s.d.clone().sub(was); s.moving = mv.length() > 1e-5; const w = heightAtFast(s, a); s.y += (w - s.y) * Math.min(1, dt * 8);
        if (s.moving) { const up = s.d, e = V().crossVectors(Math.abs(up.y) > .95 ? V(1, 0, 0) : UP, up).normalize(), n = V().crossVectors(up, e); s.a = Math.atan2(mv.dot(n), mv.dot(e)) + Math.PI / 2; }
        const civ = world.civs[a.o], tier = era(civ.age), tint = col(FACTIONS[civ.f].c), figs = []; a.u.forEach((n, k) => { const m = Math.min(k ? 3 : 6, Math.ceil(n)); for (let i = 0; i < m; i++) figs.push(k); });
        const up = s.d, e = V().crossVectors(Math.abs(up.y) > .95 ? V(1, 0, 0) : UP, up).normalize(), n = V().crossVectors(up, e), fx = e.clone().multiplyScalar(Math.cos(s.a)).addScaledVector(n, Math.sin(s.a)), fz = V().crossVectors(fx, up);
        figs.forEach((k, i) => { const cols = 4, gx = (i % cols - 1.5) * .055, gz = (Math.floor(i / cols) - .5) * .065, d = up.clone().addScaledVector(fx, gx * 3 / sys.f).addScaledVector(fz, gz * 3 / sys.f), hop = s.moving ? Math.abs(Math.sin(time * 9 + i * 1.7)) * .03 : 0; pool(`!${k}${tier}`, () => kit(TROOP[k][tier]), 128).add(stand(d, R + s.y + hop, s.a, u * (k ? 1 : .95)), tint); });
        s.pos = up.clone().multiplyScalar(R + s.y + .35); if (a.f && Math.random() < dt * 9) { const q = s.pos.clone().add(V(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(.7)); sparks.burst(q, tier ? 5 : 3, tier ? .9 : .5, col(tier > 2 ? '#9fdcff' : tier ? '#ffb45c' : '#e8d8b0'), tier ? .22 : .12, .45, up); if (tier && Math.random() < .3) on.sound?.('shot'); }
      }
      for (const k of armyPos.keys()) if (!live.has(k)) armyPos.delete(k);
      const fl = world.fleets.filter(f => f.at === p && !f.g); fl.forEach((f, fi) => { const c = f.o < 0 ? col('#a08d8d') : col(FACTIONS[world.civs[f.o].f].c); let n = 0; f.s.forEach((x, k) => { for (let i = 0; i < Math.min(6, Math.ceil(x)); i++, n++) { const a = time * .05 + fi * 1.4 + n * .13, r = R * 1.42 + (n % 3) * .55 + fi * .5, y = Math.sin(fi * 2 + n) * 1.3 + fi % 2 * 2; tmp.makeRotationY(-a + Math.PI); tmp.scale(S3.setScalar([.13, .22, .32, .42, .55, .95][k])); tmp.setPosition(Math.cos(a) * r, y, Math.sin(a) * r); pool('!s' + k, () => shipGeo(k)).add(tmp, c); } }); if (f.f && Math.random() < dt * 8) { const a = time * .05 + fi * 1.4; sparks.burst(V(Math.cos(a) * R * 1.45, 1, Math.sin(a) * R * 1.45), 8, 2, col('#ffb070'), .6, .5); } });
      const top = Math.max(-1, ...world.civs.filter(c => c.home === p && !c.dead).map(c => c.age)); if (top >= 7) for (let i = 0; i < 26; i++) { const a = time * (.09 + i % 5 * .02) + i * 2.4, t = i * .7; const v = V(Math.cos(a), 0, Math.sin(a)).applyAxisAngle(V(1, 0, 0), t).multiplyScalar(R * 1.17 + i % 3 * .3); tmp.makeRotationY(a); tmp.scale(S3.setScalar(.09)); tmp.setPosition(v); pool('!sat', () => kit([['box', 0, 0, 0, .5, .5, .8, STEEL], ['box', 1.1, 0, 0, 1.4, .04, .6, '#35538a'], ['box', -1.1, 0, 0, 1.4, .04, .6, '#35538a'], ['sph', 0, .3, 0, .2, .2, .2, '#ff6a4a', G]])).add(tmp); }
      for (const k in pools) if (k[0] === '!') pools[k].end();
    }
    const heightAtFast = (s, a) => { if (!s.moving && s.h !== undefined) return s.h; if ((s.n = (s.n || 0) + 1) % 4 && s.h !== undefined) return s.h; return s.h = heightAt(s.d.x, s.d.y, s.d.z); };
    function works() { // the ring and the swarm grow stage by stage
      const st = k => Math.max(0, ...world.civs.filter(c => c.home === p && !c.dead).map(c => c.won.includes(k) ? 1 : c.wo && c.wo.k === k ? c.wo.st / WONDERS[k].st : 0)), r = st(8), d = st(9), o = world.civs.find(c => c.home === p && (c.won.includes(8) || (c.wo && c.wo.k === 8)));
      ring.count = Math.round(72 * r); for (let i = 0; i < ring.count; i++) { const a = i / 72 * 6.2832; tmp.makeRotationY(-a + Math.PI / 2); tmp.scale(S3.setScalar(1)); tmp.setPosition(Math.cos(a) * R * 1.3, 0, Math.sin(a) * R * 1.3); ring.setMatrixAt(i, tmp); ring.setColorAt(i, col(o ? FACTIONS[o.f].c : '#fff')); } ring.instanceMatrix.needsUpdate = ring.instanceColor.needsUpdate = true; ring.rotation.set(.35, time * .02, .1);
      if (dyson.done !== d) { dyson.done = d; const q = seeded(5); dyson.count = Math.round(1500 * d); for (let i = 0; i < dyson.count; i++) { const a = q() * 6.283, y = (q() * 2 - 1) * .85, l = Math.sqrt(1 - y * y), v = V(Math.cos(a) * l, y, Math.sin(a) * l), w = v.clone().multiplyScalar(17 + q() * 3); tmp.lookAt(v, V(), UP); tmp.multiply(new T.Matrix4().makeRotationX(Math.PI / 2)); tmp.scale(S3.setScalar(.9 + q() * .7)); tmp.setPosition(w); dyson.setMatrixAt(i, tmp); } dyson.instanceMatrix.needsUpdate = true; }
      dyson.position.copy(sunny.position); dyson.rotation.y = time * .03;
    }
    function effects() {
      for (const f of world.fx) {
        if (fxDone.has(f.id)) continue; fxDone.add(f.id); if (fxDone.size > 400) fxDone.delete(fxDone.values().next().value);
        if (f.p !== p || f.i === undefined) continue; const d = V(...S.pts[f.i]), q = d.clone().multiplyScalar(R + tileTop(f.i) + .2), c = f.o >= 0 ? col(FACTIONS[world.civs[f.o].f].c) : col('#fff');
        if (f.k === 'nuke') { flash = calm ? .1 : .8; shake = 1.2; for (let i = 0; i < 260; i++) { const h = i / 260, a = Math.random() * 6.28, cap = h > .45, e = V(...S.corners[f.i][0]).sub(d).normalize(), n = V().crossVectors(d, e), l = cap ? Math.random() * .75 : Math.random() * .2, v = d.clone().multiplyScalar(cap ? 1.1 + Math.random() * .5 : h * 2.2).addScaledVector(e, Math.cos(a) * l).addScaledVector(n, Math.sin(a) * l); sparks.add(q, v.multiplyScalar(1.4), col(i % 3 ? '#ff7a2c' : '#ffe2a8').multiplyScalar(1.4), .8 + Math.random(), 2.4 + Math.random() * 1.6, .32, 1.6); } on.sound?.('nuke'); }
        else if (f.k === 'flip') { sparks.burst(q, 46, 1.5, c, .3, 1.1, d); }
        else if (f.k === 'done') sparks.burst(q, 16, .8, col('#ffdf9a'), .2, .8, d); else if (f.k === 'dead') sparks.burst(q, 34, 1.2, col('#ff8a4a'), .4, 1, d);
        else if (f.k === 'land') for (let i = 0; i < 30; i++) sparks.add(q.clone().addScaledVector(d, i * .15), d.clone().multiplyScalar(-1.5), col('#9fdcff'), .3, 1); else if (f.k === 'wonder' || f.k === 'age') { for (let i = 0; i < 3; i++) sparks.burst(q.clone().addScaledVector(d, i * .7), 90, 2.6, i % 2 ? col('#ffe08a') : c, .4, 2, d); }
      }
      for (const s of world.strikes || []) if (s.p === p && s.from >= 0) { const a = V(...S.pts[s.from]), b = V(...S.pts[s.i]), k = 1 - s.eta / 4, d = a.lerp(b, k).normalize(); sparks.add(d.multiplyScalar(R + .3 + Math.sin(k * Math.PI) * 3.2), V(), col('#ffd08a').multiplyScalar(2), .5, .9, 1, 1); }
      if (world.dice && world.dice.t !== PL.dice) { PL.dice = world.dice.t; sys.tiles.forEach((t, i) => { if (t.o >= 0 && t.k === world.dice.v && t.o === me) sparks.burst(V(...S.pts[i]).multiplyScalar(R + tileTop(i) + .3), 22, 1, col('#ffd75e'), .25, 1.2, V(...S.pts[i])); }); }
    }
    let flash = 0, me = 0, smoke = 0;
    const F = V(), N = V(), E = V(), axes = () => { F.set(0, 0, 1).applyQuaternion(view.q); N.set(0, 1, 0).applyQuaternion(view.q); E.set(1, 0, 0).applyQuaternion(view.q); };
    const turn = (dx, dy) => { const q = new T.Quaternion(); view.q.multiply(q.setFromAxisAngle(V(0, 1, 0), -dx)).multiply(q.setFromAxisAngle(V(1, 0, 0), -dy)).normalize(); };
    return {
      scene, view, setup, get p() { return p; },
      show(np, who) { me = who; if (np !== p) { build(np); fxDone = new Set(world.fx.map(f => f.id)); } },
      look(i, d) { const v = V(...S.pts[i]), q = new T.Quaternion(); axes(); let n = N.clone().addScaledVector(v, -N.dot(v)); if (n.length() < .1) n = UP.clone().addScaledVector(v, -UP.dot(v)); n.normalize(); const e = V().crossVectors(n, v); view.to = q.setFromRotationMatrix(new T.Matrix4().makeBasis(e, n, v)).clone(); if (d) view.dTo = d; },
      snap() { if (view.to) { view.q.copy(view.to); view.to = null; } if (view.dTo) { view.d = view.dTo; view.dTo = 0; } },
      drag(dx, dy, live) { const k = (view.d + 1.5) / H2 / R * .95; turn(dx * k, dy * k); view.to = null; if (live) { view.vx = dx * k; view.vy = dy * k; } },
      twist(a) { view.q.multiply(new T.Quaternion().setFromAxisAngle(V(0, 0, 1), a)); }, zoom(k) { view.dTo = 0; view.d *= k; if (view.d > 44) { view.d = 44; on.out?.(); } view.d = Math.max(3.4, view.d); },
      tick(dt) {
        if (view.to) { view.q.slerp(view.to, 1 - Math.exp(-dt * 5)); if (view.q.angleTo(view.to) < .002) view.to = null; } if (view.dTo) { view.d += (view.dTo - view.d) * (1 - Math.exp(-dt * 4)); if (Math.abs(view.d - view.dTo) < .05) view.dTo = 0; }
        if (!dragging) { turn(view.vx * dt * 60, view.vy * dt * 60); const k = .02 ** dt; view.vx *= k; view.vy *= k; } if (view.spin) turn(view.spin * dt, 0);
        axes(); const close = 1 - Math.min(1, Math.max(0, (view.d - 4) / 20)), t = .2 + close * .72, tgt = F.clone().multiplyScalar(R + .2);
        cam.position.copy(tgt).addScaledVector(F, Math.cos(t) * view.d).addScaledVector(N, -Math.sin(t) * view.d); cam.up.copy(N).multiplyScalar(Math.cos(t)).addScaledVector(F, Math.sin(t)); cam.lookAt(tgt); cam.fov = 45; cam.near = .1; cam.far = 1400;
        const a = .75 + Math.sin(time * .012) * .25, want = F.clone().multiplyScalar(Math.cos(a)).addScaledVector(E, -Math.sin(a) * .8).addScaledVector(N, Math.sin(a) * .6).normalize(); // the sun trails the camera: played land is in daylight, the far limb in night
        if (!view.lit) { view.lit = true; uni.uSun.value.copy(want); } else uni.uSun.value.lerp(want, 1 - Math.exp(-dt * .5)).normalize(); uni.uNight.value = 1; uni.uFade.value = Math.min(1, Math.max(0, (view.d - 7) / 12)) * .85; clouds.visible = uni.uFade.value > .01;
        const s = uni.uSun.value, wide = Math.min(13, view.d * .75 + 2); sun.target.position.copy(view.d > 20 ? V() : F.clone().multiplyScalar(R * .92)); sun.position.copy(sun.target.position).addScaledVector(s, 30); const c = sun.shadow.camera; if (c.right !== wide) { c.left = c.bottom = -wide; c.right = c.top = wide; c.near = 5; c.far = 60; c.updateProjectionMatrix(); } sun.castShadow = high;
        sunny.position.copy(s).multiplyScalar(330); star.position.copy(sunny.position); const g = signature(); if (g !== sig) { sig = g; refresh(); }
        setCursor(); armies(dt); works(); effects(); hexes.material.opacity = sel.grid === false ? 0 : .06 + close * .1;
        if ((smoke += dt) > .12) { smoke = 0; const l = sys.tiles.map((t, i) => i).filter(i => sys.tiles[i].b === 'shop'); if (l.length) for (let k = 0; k < 3; k++) { const i = pick(l), d = spot(i, 0, 0); sparks.add(d.clone().multiplyScalar(R + tileTop(i) + .5), d.clone().multiplyScalar(.35), col('#6b5a50').multiplyScalar(.35), .35, 2, .7, 2); } }
        sparks.tick(dt); flash *= .06 ** dt; if (flash < .01) flash = 0;
      },
      get flash() { return flash; },
      pick(x, y) {
        let best = null; for (const a of world.armies) { const s = armyPos.get(a.id); if (!s || !s.pos || s.pos.clone().normalize().dot(cam.position.clone().normalize()) < R / cam.position.length() * .9) continue; const q = screen(s.pos), d = Math.hypot(q.x - x, q.y - 14 - y); if (d < 26 && (!best || d < best.d)) best = { d, army: a.id }; }
        const o = cam.position, dir = ray(x, y), b = o.dot(dir), c = o.lengthSq() - (R + .12) ** 2, h = b * b - c; const r = { army: best && best.army };
        if (h > 0) { const v = o.clone().addScaledVector(dir, -b - Math.sqrt(h)).normalize(); let m = -1; S.pts.forEach((q, i) => { const d = q[0] * v.x + q[1] * v.y + q[2] * v.z; if (d > m) { m = d; r.tile = i; } }); }
        return r;
      },
      within(b) { const x0 = Math.min(b.a.x, b.b.x), x1 = Math.max(b.a.x, b.b.x), y0 = Math.min(b.a.y, b.b.y), y1 = Math.max(b.a.y, b.b.y), eye = cam.position.clone().normalize(), lim = R / cam.position.length(); return [...armyPos].filter(([, s]) => { if (!s.pos || s.d.dot(eye) < lim) return false; const q = screen(s.pos); return q.x > x0 && q.x < x1 && q.y > y0 && q.y < y1; }).map(([id]) => id); },
      labels() {
        const eye = cam.position.clone().normalize(), lim = R / cam.position.length(), vis = d => d.dot(eye) > lim + .04, near = view.d < 17;
        const paths = world.armies.filter(a => a.p === p && a.path.length && (a.o === me)); cx.setLineDash([4, 5]); cx.lineWidth = 2.5; for (const a of paths) { const s = armyPos.get(a.id); if (!s) continue; cx.strokeStyle = FACTIONS[world.civs[a.o].f].c; cx.beginPath(); let go = false; for (const d of [s.d, ...a.path.map(camp)]) { if (!vis(d)) { go = false; continue; } const q = screen(d.clone().multiplyScalar(R + .2)); go ? cx.lineTo(q.x, q.y) : cx.moveTo(q.x, q.y); go = true; } cx.stroke(); } cx.setLineDash([]);
        sys.tiles.forEach((t, i) => {
          const d = V(...S.pts[i]); if (!vis(d)) return; const h = R + tileTop(i);
          if (t.j) { const q = screen(d.clone().multiplyScalar(h + .3)); dial(q.x, q.y, 13, t.j.p / t.j.d, FACTIONS[world.civs[t.j.o].f].c); }
          else if (near && (t.o === me || sel.tile === i)) { const q = screen(d.clone().multiplyScalar(h + .12)); cx.globalAlpha = .85; pill(q.x, q.y + 9, String(t.k), t.k === 6 || t.k === 8 ? '#ffd257' : '#fff1ea', '#1b0819aa', 12); cx.globalAlpha = 1; }
          if (t.cp > 0 || (t.o >= 0 && world.armies.some(a => a.p === p && a.at === i && a.f && a.o !== t.o))) { const q = screen(d.clone().multiplyScalar(h + .2)), m = garrison(world, t) || 1; bar(q.x, q.y - 4, 36, t.g / m, '#ff6550'); }
        });
        for (const c of world.civs) if (c.home === p && !c.dead) { const d = V(...S.pts[c.cap]); if (vis(d)) { const q = screen(d.multiplyScalar(R + tileTop(c.cap) + .9)); pill(q.x, q.y, FACTIONS[c.f].cap, '#1b0819', FACTIONS[c.f].c, 13, true); } }
        for (const a of world.armies) { const s = armyPos.get(a.id); if (!s || !s.pos || a.p !== p || !vis(s.d)) continue; const q = screen(s.pos), on = sel.armies && sel.armies.includes(a.id); if (on) { cx.strokeStyle = '#fff'; cx.lineWidth = 2; cx.beginPath(); cx.arc(q.x, q.y + 6, 20 + Math.sin(time * 5) * 2, 0, 7); cx.stroke(); } banner(q.x, q.y - 15, Math.ceil(sum(a.u)), FACTIONS[world.civs[a.o].f].c, a.f, on); }
      },
    };
  })();

  // ---- Galaxy scene ----
  const GX = (() => {
    const scene = new T.Scene(), view = { x: 0, z: 0, yaw: .4, pitch: .95, d: 95, vx: 0, vy: 0 }; let pools, land, lanes, sig = '', stars, disk, sparks, me = 0, seenW = null;
    const STARC = ['#ffd9a0', '#fff4e0', '#ff9c6b', '#a9cfff', '#ffe37a'], at = s => V(s.x, s.h * .6, s.y);
    function setup() {
      scene.add(nebula('#0b0716', '#4c1d4a', '#174a6b', 11), new T.HemisphereLight('#cfe0ff', '#503040', 1.6)); const l = new T.DirectionalLight('#fff', 2); l.position.set(20, 60, 30); scene.add(l);
      const n = touch ? 14000 : 26000, P = [], C = [], S = []; for (let i = 0; i < n; i++) { const core = i < n * .2, r = core ? Math.abs(gauss()) * 9 : 6 + 112 * Math.pow(Math.random(), .8), arm = (Math.random() * 4 | 0) * Math.PI / 2, a = arm + r * .028 + gauss() * (core ? 3 : .3), h = gauss() * (core ? 3.5 : 1.8 * Math.exp(-r / 90)); P.push(r * Math.cos(a), h - 1.5, r * Math.sin(a)); const c = col(core ? '#ffcf9a' : pick(['#a9c4ff', '#ffb4b8', '#ffe2c4', '#ffe2c4', '#c9d8ff'])), k = (core ? .4 : .22) + Math.random() ** 6 * 1.2; C.push(c.r * k, c.g * k, c.b * k, 1); const dust = i % 11 === 0; S.push(dust ? 8 + Math.random() * 12 : .2 + Math.random() ** 4 * .7); if (dust) { const d = col(core ? '#c98a52' : pick(['#7a3a62', '#3c4f8a', '#8a4a44'])), j = C.length - 4; C[j] = d.r * .1; C[j + 1] = d.g * .1; C[j + 2] = d.b * .1; } }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('c', new T.Float32BufferAttribute(C, 4)); g.setAttribute('s', new T.Float32BufferAttribute(S, 1)); disk = new T.Points(g, ptMat()); disk.frustumCulled = false; scene.add(disk); const f = flare('#ffcf9a', 34); f.position.y = -1; scene.add(f);
      sparks = new Sparks(scene, 700); pools = { ring: new Pool(scene, new T.TorusGeometry(1, .07, 8, 40).rotateX(Math.PI / 2), new T.MeshBasicMaterial({ toneMapped: false }), 128, false), ship: [0, 1, 2, 3, 4, 5].map(k => new Pool(scene, shipGeo(k), kitMat, 32, false)), dys: new Pool(scene, new T.IcosahedronGeometry(1, 1), new T.MeshBasicMaterial({ wireframe: true }), 8, false) };
    }
    const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.4;
    function rebuild() {
      for (const m of [land, lanes, stars]) if (m) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); }
      const P = [], C = [], S = [], LP = [], LC = []; world.sys.forEach((s, i) => {
        const v = at(s), k = s.seen === false ? .3 : 1, c = col(STARC[s.star]); P.push(v.x, v.y, v.z); C.push(c.r * 1.6 * k, c.g * 1.6 * k, c.b * 1.6 * k, 1); S.push(4 + s.f * .8); P.push(v.x, v.y, v.z); C.push(2.4 * k, 2.3 * k, 2.2 * k, 1); S.push(1.5);
        for (const j of s.links) if (j > i) { const w = at(world.sys[j]), same = s.o >= 0 && s.o === world.sys[j].o, l = same ? col(FACTIONS[world.civs[s.o].f].c).multiplyScalar(.9) : col('#8d7a9c').multiplyScalar(.4); LP.push(...v.toArray(), ...w.toArray()); LC.push(l.r, l.g, l.b, l.r, l.g, l.b); }
      });
      let g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('c', new T.Float32BufferAttribute(C, 4)); g.setAttribute('s', new T.Float32BufferAttribute(S, 1)); stars = new T.Points(g, ptMat()); stars.frustumCulled = false; stars.renderOrder = 3;
      g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(LP, 3)); g.setAttribute('color', new T.Float32BufferAttribute(LC, 3)); lanes = new T.LineSegments(g, new T.LineBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
      // Territory: every held star spreads a disc of its owner's colour.
      g = new T.CircleGeometry(1, 40).rotateX(-Math.PI / 2); const held = world.sys.filter(s => s.o >= 0); land = new T.InstancedMesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 u;varying vec3 c;void main(){u=uv*2.-1.;c=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;varying vec3 c;void main(){float r=length(u);float a=smoothstep(1.,.3,r)*.05+smoothstep(.05,0.,abs(r-.92))*.1;gl_FragColor=vec4(c,a);}' }), Math.max(1, held.length)); land.count = held.length; land.frustumCulled = false; const m = new T.Matrix4(); land.setColorAt(0, col('#fff')); held.forEach((s, i) => { const v = at(s); m.makeScale(10, 1, 10); m.setPosition(v.x, v.y - .6 - i * .004, v.z); land.setMatrixAt(i, m); land.setColorAt(i, col(FACTIONS[world.civs[s.o].f].c)); }); land.renderOrder = 1; scene.add(land, lanes, stars);
    }
    const place = f => { const v = at(world.sys[f.at]); if (f.path.length && f.g) v.lerp(at(world.sys[f.path[0]]), f.g); return v; }, spots = new Map();
    return {
      scene, view, setup, show(_, who) { me = who; if (seenW !== world) { seenW = world; sig = ''; spots.clear(); } }, look(i, d) { const s = world.sys[i]; view.to = [s.x, s.y]; if (d) view.dTo = d; }, snap() { if (view.to) { [view.x, view.z] = view.to; view.to = null; } if (view.dTo) { view.d = view.dTo; view.dTo = 0; } },
      drag(dx, dy, live) { const k = view.d / H2 * .95, c = Math.cos(view.yaw), s = Math.sin(view.yaw), mx = -dx * k, my = -dy * k / Math.max(.5, Math.sin(view.pitch)); view.x = Math.max(-110, Math.min(110, view.x + mx * c + my * s)); view.z = Math.max(-110, Math.min(110, view.z - mx * s + my * c)); view.to = null; if (live) { view.vx = dx; view.vy = dy; } },
      twist(a) { view.yaw -= a; }, zoom(k) { view.dTo = 0; view.d = Math.min(210, view.d * k); if (view.d < 11) { view.d = 11; let b = 0, m = 1e9; world.sys.forEach((s, i) => { const d = Math.hypot(s.x - view.x, s.y - view.z); if (d < m) { m = d; b = i; } }); if (m < 9) on.enter?.(b); } },
      tick(dt) {
        const k = 1 - Math.exp(-dt * 5); if (view.to) { view.x += (view.to[0] - view.x) * k; view.z += (view.to[1] - view.z) * k; if (Math.hypot(view.x - view.to[0], view.z - view.to[1]) < .05) view.to = null; } if (view.dTo) { view.d += (view.dTo - view.d) * k; if (Math.abs(view.d - view.dTo) < .1) view.dTo = 0; }
        if (!dragging && Math.hypot(view.vx, view.vy) > .05) { this.drag(view.vx * dt * 60, view.vy * dt * 60); const q = .015 ** dt; view.vx *= q; view.vy *= q; }
        const p = Math.min(1.2, view.pitch - Math.max(0, 40 - view.d) * .012); cam.position.set(view.x + Math.sin(view.yaw) * Math.cos(p) * view.d, Math.sin(p) * view.d, view.z + Math.cos(view.yaw) * Math.cos(p) * view.d); cam.up.copy(UP); cam.lookAt(view.x, 0, view.z); cam.fov = 45; cam.near = .3; cam.far = 1400; uni.uNight.value = 0;
        const g = world.sys.map(s => s.o).join() + world.civs[me]?.seen.length; if (g !== sig) { sig = g; rebuild(); } disk.material.uniforms.uS.value = stars.material.uniforms.uS.value = H2 * dpr * ratio;
        const m = new T.Matrix4(), s3 = V(), q = new T.Quaternion(); pools.ring.begin(); pools.dys.begin(); pools.ship.forEach(x => x.begin());
        world.sys.forEach((s, i) => { const v = at(s); if (s.o >= 0) { const c = world.civs[s.o], r = world.civs.some(d => d.home === i && !d.dead) ? 2.1 : 1.4; m.makeScale(r, r, r); m.setPosition(v); pools.ring.add(m, col(FACTIONS[c.f].c).multiplyScalar(1.25)); } if (i === sel.sys) { const r = 2.9 + Math.sin(time * 4) * .15; m.makeScale(r, 1, r); m.setPosition(v); pools.ring.add(m, col('#fff').multiplyScalar(1.6)); } });
        for (const c of world.civs) { const n = c.won.includes(9) ? 1 : c.wo && c.wo.k === 9 ? c.wo.st / 8 : 0; if (n && !c.dead) { m.makeRotationY(time * .3); m.scale(s3.setScalar(.5 + n * .5)); m.setPosition(at(world.sys[c.home])); pools.dys.add(m, col('#ffcf87').multiplyScalar(1.5 * n)); } }
        const stack = {}; for (const f of world.fleets) { let v = place(f), dir = V(1, 0, .3); if (f.path.length) dir = at(world.sys[f.path[0]]).sub(at(world.sys[f.at])).normalize(); if (!f.g) { const n = stack[f.at] = (stack[f.at] || 0) + 1, a = time * .25 + n * 2.1; v.add(V(Math.cos(a) * 2.6, .7, Math.sin(a) * 2.6)); if (!f.path.length) dir = V(-Math.sin(a), 0, Math.cos(a)); } let s = spots.get(f.id); if (!s) spots.set(f.id, s = v.clone()); s.lerp(v, 1 - Math.exp(-dt * 7)); if (f.o < 0 && s.distanceTo(cam.position) > 90) continue; const c = f.o < 0 ? col('#8d8088') : col(FACTIONS[world.civs[f.o].f].c); let n = 0; q.setFromRotationMatrix(new T.Matrix4().lookAt(V(), dir, UP)); f.s.forEach((x, k) => { for (let i = 0; i < Math.min(3, Math.ceil(x / 4)); i++, n++) { const o = V((n % 3 - 1) * .7, (n % 2) * .25, Math.floor(n / 3) * .8).applyQuaternion(q); m.compose(s.clone().add(o), q, s3.setScalar([.16, .25, .34, .42, .52, .85][k])); pools.ship[k].add(m, c); } }); if (f.f && Math.random() < dt * 14) sparks.burst(s.clone().add(V(Math.random() - .5, Math.random() - .5, Math.random() - .5)), 7, 2.4, col(Math.random() < .5 ? '#ffb070' : '#9fdcff'), .9, .5); else if (f.g && Math.random() < dt * 20) sparks.add(s.clone().addScaledVector(dir, -.6), dir.clone().multiplyScalar(-.6), c, .5, .9); }
        if (spots.size > world.fleets.length + 30) for (const k of spots.keys()) if (!world.fleets.some(f => f.id === k)) spots.delete(k);
        pools.ring.end(); pools.dys.end(); pools.ship.forEach(x => x.end()); sparks.tick(dt);
      },
      flash: 0,
      pick(x, y) { const r = {}; let b = 34; for (const f of world.fleets) { const s = spots.get(f.id); if (!s || f.o !== me) continue; const q = screen(s), d = Math.hypot(q.x - x, q.y - 12 - y); if (d < 22 && d < b && !q.behind) { b = d; r.fleet = f.id; } } b = 40; world.sys.forEach((s, i) => { const q = screen(at(s)), d = Math.hypot(q.x - x, q.y - y); if (d < b && !q.behind) { b = d; r.sys = i; } }); return r; },
      labels() {
        const c = world.civs[me], sees = i => !c || c.seen.includes(i) || c.who === null; cx.setLineDash([5, 6]); cx.lineWidth = 2; for (const f of world.fleets) if (f.o === me && f.path.length) { const s = spots.get(f.id); if (!s) continue; cx.strokeStyle = FACTIONS[c.f].c; cx.beginPath(); let q = screen(s); cx.moveTo(q.x, q.y); for (const p of f.path) { q = screen(at(world.sys[p])); cx.lineTo(q.x, q.y); } cx.stroke(); } cx.setLineDash([]);
        world.sys.forEach((s, i) => { const v = at(s), q = screen(v); if (q.behind || q.x < -50 || q.x > W2 + 50) return; const far = cam.position.distanceTo(v), home = world.civs.find(d => d.home === i && !d.dead); if (far > 95 && !home && i !== sel.sys && !(s.o === me)) return; text(q.x, q.y + 26 * Math.min(1.2, 60 / far) + 6, sees(i) ? s.n : '?', far > 120 ? 11 : 13, s.o >= 0 ? FACTIONS[world.civs[s.o].f].c : '#cdb9c6'); });
        const seen = new Map(); for (const f of world.fleets) { if (!sees(f.at) && f.o !== me) continue; const s = spots.get(f.id); if (!s) continue; const q = screen(s); if (q.behind || (f.o < 0 && s.distanceTo(cam.position) > 80)) continue; const on = f.id === sel.fleet; if (on) { cx.strokeStyle = '#fff'; cx.lineWidth = 2; cx.beginPath(); cx.arc(q.x, q.y, 17 + Math.sin(time * 5) * 2, 0, 7); cx.stroke(); } banner(q.x, q.y - 18, Math.round(fleetValue(f.s)), f.o < 0 ? '#b9a7b0' : FACTIONS[world.civs[f.o].f].c, f.f, on); }
      },
    };
  })();

  // ---- Battle scene ----
  const BT = (() => {
    const scene = new T.Scene(), view = { yaw: 0, pitch: .62, d: 130, x: 0, z: 0 }; let B = null, ships, bolts, sparks, rocks, pl, air, marks, rings = [], ringMesh, trail = 0, cols;
    const spos = (x, y, h) => V(x - B.W / 2, h, y - B.H / 2);
    function setup() {
      scene.add(nebula('#160a1c', '#7a2a3c', '#235d82', 23)); const s = new T.DirectionalLight('#ffe9d0', 3.4); s.position.set(-60, 70, 40); const b = new T.DirectionalLight('#6f8fff', 1.1); b.position.set(50, -20, -60); scene.add(s, b, new T.HemisphereLight('#9fb4ff', '#40202c', .7)); const f = flare('#ffe2bd', 330); f.position.set(-480, 330, -380); scene.add(f);
      ships = [0, 1].map(() => SHIPS.map((S, k) => new Pool(scene, shipGeo(k), kitMat, k ? 32 : 200, false))); bolts = new Pool(scene, new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ blending: T.AdditiveBlending, transparent: true, depthWrite: false }), 400, false); sparks = new Sparks(scene, 4000); ringMesh = new Pool(scene, new T.RingGeometry(.86, 1, 48).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ blending: T.AdditiveBlending, transparent: true, depthWrite: false, side: T.DoubleSide }), 40, false); marks = new Pool(scene, new T.SphereGeometry(1, 20, 14), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'varying vec3 n,w,c;void main(){vec4 q=modelMatrix*instanceMatrix*vec4(position,1.);w=q.xyz;n=normalize(position);c=instanceColor;gl_Position=projectionMatrix*viewMatrix*q;}', fragmentShader: 'varying vec3 n,w,c;void main(){float f=1.-abs(dot(n,normalize(cameraPosition-w)));gl_FragColor=vec4(c*pow(f,2.)*.7,1.);}' }), 200, false);
      const rg = new T.IcosahedronGeometry(1, 1), a = rg.attributes.position; for (let i = 0; i < a.count; i++) { const v = V().fromBufferAttribute(a, i), k = .7 + noise(v.x * 2 + 9, v.y * 2, v.z * 2) * .7; a.setXYZ(i, v.x * k, v.y * k, v.z * k); } rg.computeVertexNormals(); rocks = new T.InstancedMesh(rg, new T.MeshStandardMaterial({ color: '#8b7a72', roughness: 1, flatShading: true }), 260); rocks.frustumCulled = false; scene.add(rocks);
    }
    return {
      scene, view, setup, flash: 0,
      show(b) {
        B = b; cols = b.sides.map(s => col(s.c)); view.d = Math.max(120, B.W * 1.25); view.yaw = 0; view.x = view.z = 0; rings = []; if (pl) { scene.remove(pl, air); pl.geometry.dispose(); }
        const bm = BIOMES[b.biome], r = 260; pl = new T.Mesh(new T.SphereGeometry(r, 96, 64), new T.ShaderMaterial({ uniforms: { a: { value: col(bm.c[1]) }, b: { value: col(bm.c[2]) }, o: { value: col(bm.c[0]) }, l: { value: V(-.62, .62, .36).normalize() }, s: { value: b.biome * 3.7 + 1 } }, vertexShader: 'varying vec3 n;void main(){n=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 n;uniform vec3 a,b,o,l;uniform float s;${NOISE}void main(){float h=fbm(n*3.+s+fbm(n*5.+s)*.7);vec3 c=mix(o*.6,mix(a,b,smoothstep(.55,.75,h)),smoothstep(.46,.5,h));float cl=smoothstep(.52,.75,fbm(n*4.5+s*2.+fbm(n*7.)));c=mix(c,vec3(.95),cl*.7);float d=dot(n,l);c*=max(d,0.)*1.5+.012;c+=vec3(1.,.7,.35)*step(.72,h3(floor(n*260.)))*smoothstep(.05,-.25,d)*smoothstep(.5,.62,h)*(1.-cl)*.55;gl_FragColor=vec4(c,1.);}` })); pl.position.set(150, -215, -330);
        air = new T.Mesh(new T.SphereGeometry(r * 1.05, 96, 64), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.BackSide, blending: T.AdditiveBlending, uniforms: { c: { value: col(bm.sky) } }, vertexShader: 'varying vec3 n,w;void main(){n=normalize(position);vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}', fragmentShader: 'varying vec3 n,w;uniform vec3 c;void main(){float f=clamp(-dot(n,normalize(cameraPosition-w))*3.4,0.,1.);gl_FragColor=vec4(c*pow(f,2.4)*smoothstep(-.3,.6,dot(n,normalize(vec3(-.62,.62,.36))))*1.4,1.);}' })); air.position.copy(pl.position); scene.add(pl, air);
        const q = seeded(b.biome + 9), m = new T.Matrix4(); for (let i = 0; i < 260; i++) { const a = q() * 6.28, d = B.W * (.75 + q() * .9), s = .6 + q() ** 3 * 9; m.makeRotationFromEuler(new T.Euler(q() * 6, q() * 6, q() * 6)); m.scale(V(s, s * (.6 + q() * .5), s)); m.setPosition(Math.cos(a) * d, -14 - q() * 34, Math.sin(a) * d); rocks.setMatrixAt(i, m); } rocks.instanceMatrix.needsUpdate = true;
      },
      look() {}, snap() {}, drag(dx, dy) { view.yaw -= dx * .005; view.pitch = Math.max(.16, Math.min(1.35, view.pitch + dy * .004)); }, twist(a) { view.yaw += a; }, zoom(k) { view.d = Math.max(35, Math.min(B.W * 2.2, view.d * k)); },
      tick(dt) {
        if (!B) return; const wide = W2 / H2 < .8 ? 1.35 : 1, d = view.d * wide; let mx = 0, mz = 0, n = 0; for (const u of B.units) { mx += u.x; mz += u.y; n++; } if (n) { view.x += (mx / n - B.W / 2 - view.x) * dt; view.z += (mz / n - B.H / 2 - view.z) * dt; }
        cam.position.set(view.x + Math.sin(view.yaw) * Math.cos(view.pitch) * d, Math.sin(view.pitch) * d, view.z + Math.cos(view.yaw) * Math.cos(view.pitch) * d); cam.up.copy(UP); cam.lookAt(view.x, 0, view.z); cam.fov = 42; cam.near = 1; cam.far = 1600; uni.uNight.value = 0;
        const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), s3 = V(); ships.flat().forEach(p => p.begin()); marks.begin(); const foc = new Set(B.orders[0].map(o => o && o.tg).filter(Boolean)); trail += dt; const puff = trail > .045; if (puff) trail = 0;
        for (const u of B.units) { const S = SHIPS[u.k]; if (u.va === undefined) { u.vx = u.x; u.vy = u.y; u.va = u.a; u.bank = 0; } const k = 1 - Math.exp(-dt * 14); u.vx += (u.x - u.vx) * k; u.vy += (u.y - u.vy) * k; const da = Math.atan2(Math.sin(u.a - u.va), Math.cos(u.a - u.va)); u.va += da * k; u.bank += (Math.max(-1.1, Math.min(1.1, -da * 6)) - u.bank) * Math.min(1, dt * 5); const h = u.h + Math.sin(time * .8 + u.id) * .5; m.compose(spos(u.vx, u.vy, h), q.setFromEuler(e.set(0, -u.va, u.k < 2 ? u.bank : 0, 'YXZ')), s3.setScalar(S.r)); ships[u.side][u.k].add(m, cols[u.side]); if (puff && u.k < 6 && (u.k || Math.random() < .55)) sparks.add(spos(u.vx - Math.sin(u.va) * S.r, u.vy + Math.cos(u.va) * S.r, h), V(), u.side ? col('#ff9a6a') : col('#7fd4ff'), S.r * (u.k ? .8 : 1.1), u.k ? .35 : .5); if (B.ab[u.side].shield || foc.has(u)) { m.makeScale(S.r * 1.6, S.r * 1.15, S.r * 1.6); m.setPosition(spos(u.vx, u.vy, h)); marks.add(m, foc.has(u) ? col('#fff') : cols[u.side]); } if (u.k > 1 && u.hp < u.max * .5 && Math.random() < dt * 8) sparks.burst(spos(u.vx + (Math.random() - .5) * S.r, u.vy + (Math.random() - .5) * S.r, h), 2, 3, col('#ff8a3c'), S.r * .7, .7); }
        ships.flat().forEach(p => p.end()); marks.end(); bolts.begin();
        for (const f of B.fx) {
          f.t = (f.t || 0) + dt; if (f.boom) { if (!f.seen) { f.seen = 1; const p = spos(f.x, f.y, f.h), r = f.boom; sparks.burst(p, Math.min(90, 8 + r * 7), 4 + r * 1.8, col('#ffb45c').multiplyScalar(1.3), 1.4 + r * .8, .5 + r * .11); sparks.burst(p, 4 + r, 1 + r * .5, col('#fff4d8').multiplyScalar(1.6), 3 + r * 2.4, .3 + r * .04); if (r > 4) { rings.push({ p, t: 0, r: r * 5, c: col('#ffd9a8') }); shake = Math.max(shake, r / 7); on.sound?.('boom', r); } else if (Math.random() < .2) on.sound?.('pop'); } continue; }
          const beam = f.k >= 2 && f.k !== 3, life = f.k === 5 ? .7 : beam ? .3 : .22, a = spos(f.x, f.y, f.h), b = spos(f.x2, f.y2, f.h2), k = f.t / life; if (!f.seen) { f.seen = 1; if (Math.random() < (beam ? .25 : .05)) on.sound?.(f.k === 5 ? 'lance' : beam ? 'beam' : 'shot'); if (beam) sparks.burst(b, f.k === 5 ? 40 : 4, f.k === 5 ? 14 : 6, col('#ffd9a8'), f.k === 5 ? 5 : 1.6, .35); } if (k > 1) { f.gone = 1; continue; }
          const p0 = beam ? a : a.clone().lerp(b, Math.max(0, k - .3)), p1 = beam ? b : a.clone().lerp(b, k), l = p0.distanceTo(p1), wd = [.16, .2, .5, .2, .7, 2.6, .5][f.k] * (beam ? 1 - k : 1); m.lookAt(p0, p1, UP); m.scale(V(wd, wd, l)); m.setPosition(p0.add(p1).multiplyScalar(.5)); bolts.add(m, (f.k === 5 ? col('#d9b8ff') : cols[f.side].clone().lerp(col('#fff'), .25)).multiplyScalar(beam ? 3 * (1 - k) + .5 : 3));
        }
        B.fx = B.fx.filter(f => !(f.boom ? f.seen : f.gone)); bolts.end(); ringMesh.begin(); rings = rings.filter(r => (r.t += dt) < .9); for (const r of rings) { const k = r.t / .9, s = r.r * (1 - (1 - k) ** 2); m.makeScale(s, 1, s); m.setPosition(r.p); ringMesh.add(m, r.c.clone().multiplyScalar(1.6 * (1 - k) ** 2)); } ringMesh.end(); sparks.tick(dt); pl.rotation.y += dt * .004;
      },
      pick(x, y) { const o = cam.position, d = ray(x, y), k = -o.y / d.y; let r = {}; if (k > 0) { const v = o.clone().addScaledVector(d, k); r = { x: Math.max(4, Math.min(B.W - 4, v.x + B.W / 2)), y: Math.max(4, Math.min(B.H - 4, v.z + B.H / 2)) }; } let b = 1e9; for (const u of B.units) if (u.side === 1) { const q = screen(spos(u.x, u.y, u.h)), rr = SHIPS[u.k].r * H2 / view.d * 1.2, e = Math.hypot(q.x - x, q.y - y) - rr; if (e < 16 && e < b) { b = e; r.unit = u; } } return r; },
      labels() { if (!B) return; for (const u of B.units) if (u.k && u.hp < u.max && u.vx !== undefined) { const q = screen(spos(u.vx, u.vy, u.h + SHIPS[u.k].r * .7)); if (!q.behind) bar(q.x, q.y - 6, 12 + SHIPS[u.k].r * 3, u.hp / u.max, B.sides[u.side].c); } if (sel.mark && (sel.mark.t -= .03) > 0) { const q = screen(spos(sel.mark.x, sel.mark.y, 0)); cx.strokeStyle = '#fff'; cx.globalAlpha = sel.mark.t; cx.lineWidth = 2; cx.beginPath(); cx.ellipse(q.x, q.y, 14 + sel.mark.t * 18, 8 + sel.mark.t * 10, 0, 0, 7); cx.stroke(); cx.globalAlpha = 1; } },
    };
  })();

  // ---- 2D overlay ----
  const FONT = '"Saira Semi Condensed","Arial Narrow",sans-serif';
  const screen = v => { const q = v.clone().project(cam); return { x: (q.x + 1) / 2 * W2, y: (1 - q.y) / 2 * H2, behind: q.z > 1 }; };
  const ray = (x, y) => V(x / W2 * 2 - 1, 1 - y / H2 * 2, .5).unproject(cam).sub(cam.position).normalize();
  function text(x, y, t, s, c) { cx.font = `600 ${s}px ${FONT}`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.lineWidth = 3; cx.strokeStyle = '#1b0819cc'; cx.strokeText(t, x, y); cx.fillStyle = c; cx.fillText(t, x, y); }
  function pill(x, y, t, c, bg, s, stem) { cx.font = `600 ${s}px ${FONT}`; const w = cx.measureText(t).width + s, h = s + 6; cx.fillStyle = bg; cx.beginPath(); cx.roundRect(x - w / 2, y - h / 2, w, h, h / 2); if (stem) { cx.moveTo(x - 4, y + h / 2); cx.lineTo(x, y + h / 2 + 5); cx.lineTo(x + 4, y + h / 2); } cx.fill(); cx.fillStyle = c; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(t, x, y + .5); }
  function banner(x, y, n, c, war, on) { cx.font = `700 13px ${FONT}`; const t = String(n), w = Math.max(20, cx.measureText(t).width + 10); cx.fillStyle = on ? '#fff' : '#1b0819'; cx.fillRect(x - w / 2 - 1.5, y - 10.5, w + 3, 18); cx.fillStyle = c; cx.beginPath(); cx.moveTo(x - w / 2, y - 9); cx.lineTo(x + w / 2, y - 9); cx.lineTo(x + w / 2, y + 6); cx.lineTo(x, y + 11); cx.lineTo(x - w / 2, y + 6); cx.fill(); cx.fillStyle = '#1b0819'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(t, x, y - .5); if (war && Math.sin(time * 9) > 0) { cx.strokeStyle = '#ff5c48'; cx.lineWidth = 2; cx.strokeRect(x - w / 2 - 3, y - 12, w + 6, 21); } }
  function bar(x, y, w, k, c) { cx.fillStyle = '#1b0819cc'; cx.fillRect(x - w / 2 - 1, y - 1, w + 2, 6); cx.fillStyle = c; cx.fillRect(x - w / 2, y, w * Math.max(0, Math.min(1, k)), 4); }
  function dial(x, y, r, k, c) { cx.lineWidth = 4; cx.strokeStyle = '#1b0819bb'; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.stroke(); cx.strokeStyle = c; cx.beginPath(); cx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); cx.stroke(); }

  // ---- Input: one finger drags, two pinch and twist, a tap selects ----
  let world = null, dragging = false; const ptr = new Map(); let moved = 0, pinch = null, box = null;
  function input(el) {
    el.style.touchAction = 'none'; const xy = e => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); ptr.set(e.pointerId, xy(e)); if (ptr.size === 1) { moved = 0; dragging = true; if (mode?.view) mode.view.vx = mode.view.vy = 0; if (e.shiftKey && e.button === 0) box = { a: xy(e), b: xy(e) }; } pinch = null; });
    el.addEventListener('pointermove', e => {
      if (!mode) return; const p = xy(e), o = ptr.get(e.pointerId); if (!o) { if (e.pointerType === 'mouse') on.hover?.(mode.pick(p.x, p.y)); return; }
      const dx = p.x - o.x, dy = p.y - o.y; ptr.set(e.pointerId, p); moved += Math.abs(dx) + Math.abs(dy); if (box) { box.b = p; return; }
      if (ptr.size === 1) { if (moved > 7) e.buttons & 4 || (e.buttons & 2 && e.ctrlKey) ? mode.twist(dx * .005) : mode.drag(dx, dy, true); }
      else { const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y), an = Math.atan2(a.y - b.y, a.x - b.x); if (pinch) { mode.zoom(pinch.d / d); let t = an - pinch.a; if (t > Math.PI) t -= 2 * Math.PI; if (t < -Math.PI) t += 2 * Math.PI; mode.twist(t); } pinch = { d, a: an }; moved = 99; }
    });
    const up = e => { const p = ptr.get(e.pointerId); if (!p) return; ptr.delete(e.pointerId); if (!ptr.size) dragging = false; pinch = null; if (box) { const b = box; box = null; if (moved > 7) return on.box?.(b, screen); } if (e.type === 'pointerup' && moved <= 7 && mode) on.tap?.(mode.pick(p.x, p.y), { order: e.button === 2, add: e.shiftKey, pointer: e.pointerType }); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('wheel', e => { e.preventDefault(); mode?.zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * .0022)); }, { passive: false });
  }
  const keys = new Set(); addEventListener('keydown', e => { if (!e.target.closest('input,select,textarea,dialog[open]')) keys.add(e.key.toLowerCase()); }); addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());

  function resize() {
    const c = gl.domElement, r = c.parentElement.getBoundingClientRect(); W2 = Math.max(1, r.width); H2 = Math.max(1, r.height); dpr = Math.min(devicePixelRatio || 1, touch ? 1.75 : 2); gl.setPixelRatio(dpr * ratio); gl.setSize(W2, H2, false); post.size(Math.round(W2 * dpr * ratio), Math.round(H2 * dpr * ratio)); ov.width = W2 * dpr; ov.height = H2 * dpr;
  }
  function frame(now) {
    requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; if (document.hidden) return; const dt = Math.min(.06, raw);
    on.frame?.(Math.min(.25, raw)); if (!mode || !world) return; time += dt; uni.uT.value = time;
    // Slow device: draw fewer pixels, then drop shadows and bloom.
    if (raw < .2) { slow += ((raw > .03 ? 1 : 0) - slow) * .02; if (slow > .7 && ratio > .55) { ratio = Math.max(.55, ratio * .85); slow = .2; resize(); } else if (slow > .75 && high) { high = false; slow = 0; } }
    const k = 9 * dt * 60; if (keys.has('arrowleft') || keys.has('a')) mode.drag(k, 0); if (keys.has('arrowright') || keys.has('d')) mode.drag(-k, 0); if (keys.has('arrowup') || keys.has('w')) mode.drag(0, k); if (keys.has('arrowdown') || keys.has('s')) mode.drag(0, -k); if (keys.has('q')) mode.twist(-dt); if (keys.has('e')) mode.twist(dt);
    starScale.value = H2 * dpr * ratio; mode.tick(dt); shake *= .02 ** dt; if (shake > .01 && !calm) cam.position.add(V(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(shake * (mode === PL ? .12 : 1.6)));
    cam.aspect = W2 / H2; cam.setViewOffset(W2, H2, inset.r / 2, (inset.b - inset.t) / 2, W2, H2); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); post.render(mode.scene, mode.flash);
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W2, H2); if (!GFX.bare) mode.labels(); if (box) { cx.strokeStyle = '#fff'; cx.fillStyle = '#ffffff22'; cx.lineWidth = 1.5; const x = Math.min(box.a.x, box.b.x), y = Math.min(box.a.y, box.b.y); cx.fillRect(x, y, Math.abs(box.a.x - box.b.x), Math.abs(box.a.y - box.b.y)); cx.strokeRect(x, y, Math.abs(box.a.x - box.b.x), Math.abs(box.a.y - box.b.y)); }
  }
  // A ship or soldier rendered once for a button.
  const shots = {};
  function thumb(kind, k, tier, c) {
    const key = kind + k + tier + c; if (shots[key]) return shots[key]; const n = 144, rt = new T.WebGLRenderTarget(n, n, { samples: 4 }), s = new T.Scene(), g = kind === 's' ? shipGeo(k) : kit(TROOP[k][tier]), m = new T.InstancedMesh(g, kitMat, 1), l = new T.DirectionalLight('#fff', 4); m.setMatrixAt(0, new T.Matrix4()); m.setColorAt(0, col(c)); m.frustumCulled = false; l.position.set(-2, 4, 3); s.add(m, l, new T.HemisphereLight('#fff', '#806070', 2));
    const q = new T.PerspectiveCamera(30, 1, .1, 50), a = kind === 's' ? [-2.6, 2.3, -3.4] : [1.7, 1.5, 2.6]; q.position.set(...a); q.lookAt(0, kind === 's' ? 0 : k === 1 ? .5 : .36, 0); if (kind === 'u') q.position.multiplyScalar(k ? .95 : .62); const old = uni.uNight.value; uni.uNight.value = 0; gl.setRenderTarget(rt); gl.setClearColor(0, 0); gl.clear(); gl.render(s, q); const px = new Uint8Array(n * n * 4); gl.readRenderTargetPixels(rt, 0, 0, n, n, px); gl.setRenderTarget(null); uni.uNight.value = old; rt.dispose();
    const cv = document.createElement('canvas'); cv.width = cv.height = n; const im = new ImageData(n, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4, j = ((n - 1 - y) * n + x) * 4; for (let d = 0; d < 3; d++) im.data[i + d] = 255 * (px[j + d] / 255) ** (1 / 2.2); im.data[i + 3] = px[j + 3]; } cv.getContext('2d').putImageData(im, 0, 0); return shots[key] = cv.toDataURL();
  }
  return {
    bare: false,
    init(canvas, overlay, events) {
      gl = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.outputColorSpace = T.LinearSRGBColorSpace; gl.toneMapping = T.NoToneMapping; cam = new T.PerspectiveCamera(45, 1, .1, 1400); ov = overlay; cx = ov.getContext('2d'); on = events;
      makePost(); PL.setup(); GX.setup(); BT.setup(); resize(); addEventListener('resize', resize); input(overlay); requestAnimationFrame(t => { last = t; frame(t); });
    },
    world(w) { world = w; }, planet(p, me) { PL.show(p, me); mode = PL; }, galaxy(me) { GX.show(0, me); mode = GX; }, battle(b) { BT.show(b); mode = BT; },
    get at() { return mode === PL ? 'planet' : mode === GX ? 'galaxy' : 'battle'; }, get p() { return PL.p; }, look(i, d, snap) { mode.look(i, d); if (snap) mode.snap(); }, spin(v) { PL.view.spin = v; }, dist(d) { mode.view.d = d; }, zoom(k) { mode.zoom(k); },
    select(s) { Object.assign(sel, s); }, inset(i) { inset = i; }, thumb, quality(h) { high = h; ratio = h ? 1 : .7; slow = 0; resize(); }, get high() { return high; }, within: b => PL.within(b),
  };
})();

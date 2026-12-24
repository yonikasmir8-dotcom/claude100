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
  const SHAPE = { box: new T.BoxGeometry(1, 1, 1), cyl: new T.CylinderGeometry(.5, .5, 1, 10), cone: new T.ConeGeometry(.5, 1, 8), pyr: new T.ConeGeometry(.7071, 1, 4).rotateY(Math.PI / 4), sph: new T.SphereGeometry(.5, 12, 8), taper: new T.CylinderGeometry(.28, .5, 1, 8), torus: new T.TorusGeometry(.5, .06, 6, 28), oct: new T.OctahedronGeometry(.5), wedge: new T.CylinderGeometry(.5, .5, 1, 3), leaf: new T.ConeGeometry(.5, 1, 5, 1, true), blob: new T.IcosahedronGeometry(.5, 0) };
  for (const k in SHAPE) SHAPE[k] = SHAPE[k].index ? SHAPE[k].toNonIndexed() : SHAPE[k];
  function kit(parts, smooth) {
    const P = [], N = [], C = [], G = [], M = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), n3 = new T.Matrix3(), v = V(), c = new T.Color();
    for (const [s, x, y, z, w, h, d, colour, o = {}] of parts) {
      const g = SHAPE[s]; e.set(o.rx || 0, o.ry || 0, o.rz || 0); M.compose(V(x, y, z), q.setFromEuler(e), V(w, h, d)); n3.getNormalMatrix(M); c.set(colour);
      const ps = g.attributes.position, ns = g.attributes.normal;
      for (let i = 0; i < ps.count; i++) { v.fromBufferAttribute(ps, i).applyMatrix4(M); P.push(v.x, v.y, v.z); v.fromBufferAttribute(ns, i).applyMatrix3(n3).normalize(); N.push(v.x, v.y, v.z); o.tint ? C.push(1, 1, 1) : C.push(c.r, c.g, c.b); G.push(o.glow || 0, o.tint ? 1 : 0); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setAttribute('fxa', new T.Float32BufferAttribute(G, 2));
    return g;
  }
  // Models made in Blender (tools/models.py), unpacked on first use. The part lists below stand in for them far away and in fast graphics.
  const models = {}, CROWD = /^(h\d|tree|fir|pine|palm)/;
  function model(k) {
    if (k in models) return models[k]; if (typeof MODELS === 'undefined' || !MODELS[k]) return models[k] = null;
    const b = Uint8Array.from(atob(MODELS[k]), c => c.charCodeAt(0)).buffer, [n, m] = new Uint32Array(b, 0, 2), s = new Float32Array(b, 8, 1)[0], p = new Int16Array(b, 12, n * 3), q = new Int8Array(b, 12 + n * 6, n * 3), c = new Uint8Array(b, 12 + n * 9, n * 4), at = 12 + n * 13, C = new Float32Array(n * 3), G = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { for (let d = 0; d < 3; d++) C[i * 3 + d] = (c[i * 4 + d] / 255) ** 2; const f = c[i * 4 + 3] & 3; G[i * 2] = f === 2 ? (c[i * 4 + 3] >> 2) / 16 : f === 3 ? -(c[i * 4 + 3] >> 2) / 16 : 0; G[i * 2 + 1] = f === 1 ? 1 : 0; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(Float32Array.from(p, x => x * s), 3)); g.setAttribute('normal', new T.BufferAttribute(q, 3, true)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setAttribute('fxa', new T.BufferAttribute(G, 2)); g.setIndex(new T.BufferAttribute(new Uint16Array(b, at + at % 2, m), 1)); return models[k] = g;
  }
  const uni = { uT: { value: 0 }, uSun: { value: V(1, .3, .6).normalize() }, uNight: { value: 1 }, uHull: { value: 0 }, uFade: { value: 1 } };
  // One lit material for every kit: windows glow (at night, on a globe) and marked parts take the owner's colour.
  const kitMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: .25 });
  kitMat.onBeforeCompile = s => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 fxa;varying float vGlow,vFace,vNt;varying vec3 vL,vLn;uniform vec3 uSun;uniform float uNight;')
      .replace('#include <color_vertex>', `vColor=color;
      #ifdef USE_INSTANCING_COLOR
      vColor=color*mix(vec3(1.),instanceColor,fxa.y);
      #endif
      vec4 wq=vec4(position,1.);vL=position;vLn=normal;
      #ifdef USE_INSTANCING
      wq=instanceMatrix*wq;vColor*=.86+.28*fract(sin(dot(instanceMatrix[3].xyz,vec3(12.98,78.23,37.7)))*43.7);
      #endif
      wq=modelMatrix*wq;
      float gl0=mix(fxa.x>1.01?.75:.1,smoothstep(.35,-.25,dot(normalize(wq.xyz),uSun))*.95+.05,uNight);vNt=smoothstep(.35,-.25,dot(normalize(wq.xyz),uSun))*uNight;vFace=fxa.x<-.5?(fxa.x<-1.5?3.:1.)+fract(sin(dot(wq.xyz,vec3(3.1,7.7,5.3)))*0.+float(gl_InstanceID)*.618):0.;vGlow=max(0.,fxa.x)*gl0;if(fxa.x>.9&&fxa.x<1.01)vColor*=mix(vec3(.2,.24,.32),vec3(1.),gl0);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow,vFace,vNt;varying vec3 vL,vLn;uniform float uHull;float gLit,gGls;float hh3(vec3 p){return fract(sin(dot(p,vec3(12.98,78.23,37.7)))*4375.5);}').replace('#include <color_fragment>', `#include <color_fragment>\n      gLit=0.;gGls=0.;if(vFace>.5&&abs(vLn.y)<.5){vec2 u=vec2(abs(vLn.x)>abs(vLn.z)?vL.z:vL.x,vL.y)*(vFace>2.5?vec2(4.4,3.6):vec2(9.,7.5))+vec2(.5,vFace>2.5?.1:0.);float px=max(fwidth(u.x),fwidth(u.y)),far=smoothstep(.35,.9,px);vec2 c=floor(u),f=fract(u);float w=smoothstep(.16,.24,f.x)*smoothstep(.84,.76,f.x)*smoothstep(.2,.28,f.y)*smoothstep(.86,.78,f.y);w=mix(w,.3,far);if(vFace>2.5)w*=step(.42,hh3(vec3(c,floor(vFace*9.))))*smoothstep(.24,.34,f.x)*smoothstep(.76,.66,f.x);float r=hh3(vec3(c,floor(vFace*50.)));gGls=w;diffuseColor.rgb=mix(diffuseColor.rgb*(.8+.3*hh3(vec3(c.y,7.,vFace))),mix(vec3(.09,.13,.18),vec3(.24,.28,.33),far),w*.85);gLit=w*mix(step(.45,r),.55,far)*vNt;}
      if(uHull>0.&&vGlow<.01){vec3 an=abs(vLn);vec2 u=an.x>an.y&&an.x>an.z?vL.zy:an.y>an.z?vL.xz:vL.xy;float px=fwidth(u.x)+fwidth(u.y),lod=smoothstep(.09,.02,px);vec2 g=u*vec2(7.,4.);vec2 c=floor(g),f=min(fract(g),1.-fract(g))/vec2(7.,4.);float seam=smoothstep(.004+px,.002,min(f.x,f.y)),pl=hh3(vec3(c,1.));vec2 h=u*vec2(23.,17.);float rivet=step(.86,hh3(vec3(floor(h),5.)));diffuseColor.rgb*=mix(1.,mix(.72,(.56+.34*pl-.12*rivet)*(1.-.55*seam),lod),uHull);}`).replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif(uHull>.9){metalnessFactor=.72;roughnessFactor=.4;}').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vColor*vGlow*2.6+vec3(1.5,.95,.45)*gLit*1.5+uSky*gGls*(1.-vNt)*.16*(.4+.6*max(0.,vLn.y+.6));');
  };
  // An instanced mesh that is refilled each time and grows when needed.
  class Pool {
    constructor(scene, geo, mat, cap = 64, shadow = true) { Object.assign(this, { scene, geo, mat, shadow, n: 0 }); this.make(cap); }
    make(cap) { const old = this.m; this.cap = cap; const m = this.m = new T.InstancedMesh(this.geo, this.mat, cap); m.frustumCulled = false; m.castShadow = m.receiveShadow = this.shadow; if (this.shadow) m.customDepthMaterial = bentDepth; m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.setColorAt(0, col('#fff')); if (old) { m.instanceMatrix.array.set(old.instanceMatrix.array); m.instanceColor.array.set(old.instanceColor.array); this.scene.remove(old); old.dispose(); } this.scene.add(m); }
    begin() { this.n = 0; }
    add(mat, c) { if (this.n >= this.cap) this.make(this.cap * 2); mat.toArray(this.m.instanceMatrix.array, this.n * 16); if (c) c.toArray(this.m.instanceColor.array, this.n * 3); this.n++; }
    end() { this.m.count = this.n; this.m.visible = this.n > 0; this.m.instanceMatrix.needsUpdate = this.m.instanceColor.needsUpdate = true; }
  }

  // ---- Particles: one additive point cloud per scene ----
  const ptMat = (bent, look = 'float a=pow(max(0.,1.-d),1.8);gl_FragColor=vec4(v.rgb*a*v.a,1.);') => new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { ...uni, uS: { value: 1 } }, vertexShader: (bent ? BEND : '') + `attribute vec4 c;attribute float s;varying vec4 v;uniform float uS;void main(){v=c;vec4 m=modelViewMatrix*vec4(${bent ? 'bend(position)' : 'position'},1.);gl_Position=projectionMatrix*m;gl_PointSize=min(400.,s*uS/-m.z);}`, fragmentShader: `varying vec4 v;void main(){float d=length(gl_PointCoord-.5)*2.;${look}}` });
  class Sparks {
    constructor(scene, cap = 3000, bent = false) {
      this.cap = cap; this.i = 0; this.live = []; const g = this.g = new T.BufferGeometry(); this.p = new Float32Array(cap * 3); this.c = new Float32Array(cap * 4); this.s = new Float32Array(cap); this.d = Array(cap);
      g.setAttribute('position', new T.BufferAttribute(this.p, 3)); g.setAttribute('c', new T.BufferAttribute(this.c, 4)); g.setAttribute('s', new T.BufferAttribute(this.s, 1)); this.m = new T.Points(g, ptMat(bent)); this.m.frustumCulled = false; this.m.renderOrder = 9; scene.add(this.m);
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
      gl_FragColor=vec4(mix(vec3(dot(k,vec3(.33))),k,.8)*.6,1.);}` });
    const s = new T.Scene(); s.add(new T.Mesh(new T.PlaneGeometry(2, 2), m)); gl.setRenderTarget(rt); gl.render(s, new T.Camera()); gl.setRenderTarget(null);
    const sky = new T.Mesh(new T.SphereGeometry(900, 48, 24), new T.MeshBasicMaterial({ map: rt.texture, side: T.BackSide, depthWrite: false, fog: false })); sky.renderOrder = -10;
    const r = seeded(seed), P = [], C = [], z = []; for (let i = 0; i < 5200; i++) { const y = r() * 2 - 1, t = r() * 6.283, l = Math.sqrt(1 - y * y), mag = r() ** 9, q = col('#ffd2b0').lerp(col('#bcd6ff'), r()).multiplyScalar(.35 + mag * 3); P.push(Math.cos(t) * l * 880, y * 880, Math.sin(t) * l * 880); C.push(q.r, q.g, q.b, 1); z.push(2.4 + mag * 6); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('c', new T.Float32BufferAttribute(C, 4)); g.setAttribute('s', new T.Float32BufferAttribute(z, 1)); const st = new T.Points(g, ptMat()); st.material.uniforms.uS = starScale; st.frustumCulled = false; st.renderOrder = -9; sky.add(st); return sky;
  }
  const glare = (() => { let t; return () => { if (t) return t; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = g.createRadialGradient(128, 128, 0, 128, 128, 128); r.addColorStop(0, '#fff'); r.addColorStop(.08, '#fff'); r.addColorStop(.16, 'rgba(255,255,255,.35)'); r.addColorStop(.4, 'rgba(255,255,255,.08)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); return t = new T.CanvasTexture(c); }; })();
  // A star seen through a lens: a hot white disc, a tight halo and four faint spikes.
  const SUN = 'vec2 q=abs(gl_PointCoord-.5)*2.;float core=smoothstep(.13,.085,d),halo=exp(-d*7.)*.9+exp(-d*2.6)*.1,ray=exp(-min(q.x,q.y)*70.)*exp(-max(q.x,q.y)*5.)*.8,f=smoothstep(1.,.55,d);gl_FragColor=vec4((mix(v.rgb,vec3(1.),.75)*core*2.6+v.rgb*(halo+ray)*f)*v.a,1.);';
  const flare = (c, s) => { const m = new T.Sprite(new T.SpriteMaterial({ map: glare(), color: col(c), blending: T.AdditiveBlending, depthWrite: false, transparent: true })); m.scale.set(s, s, 1); return m; };

  // ---- Post: bloom and film tone ----
  let post;
  function makePost() {
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), scene = new T.Scene(), c = new T.Camera(); scene.add(quad); quad.frustumCulled = false;
    const vs = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', mat = (u, fs) => new T.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: 'varying vec2 u;' + fs, depthTest: false, depthWrite: false });
    const opt = { type: T.HalfFloatType, generateMipmaps: false };
    const main = new T.WebGLRenderTarget(4, 4, { ...opt, samples: touch ? 2 : 4, depthTexture: new T.DepthTexture(4, 4, T.UnsignedIntType) }), L = [0, 1, 2].map(() => [new T.WebGLRenderTarget(4, 4, opt), new T.WebGLRenderTarget(4, 4, opt)]);
    const bright = mat({ t: { value: null } }, 'uniform sampler2D t;void main(){vec3 c=min(texture2D(t,u).rgb,vec3(12.));float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.85,1.7,l),1.);}');
    const blur = mat({ t: { value: null }, d: { value: new T.Vector2() } }, 'uniform sampler2D t;uniform vec2 d;void main(){vec3 s=texture2D(t,u).rgb*.227;s+=(texture2D(t,u+d*1.385).rgb+texture2D(t,u-d*1.385).rgb)*.316;s+=(texture2D(t,u+d*3.231).rgb+texture2D(t,u-d*3.231).rgb)*.0703;gl_FragColor=vec4(s,1.);}');
    const comp = mat({ t: { value: null }, a: { value: null }, b: { value: null }, c: { value: null }, o: { value: null }, p: { value: new T.Vector2() }, k: { value: 1 }, f: { value: 0 } }, `uniform sampler2D t,a,b,c,o;uniform vec2 p;uniform float k,f;
      vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      void main(){vec3 x=texture2D(t,u).rgb;if(k>0.){vec3 n=(texture2D(t,u+vec2(p.x,0.)).rgb+texture2D(t,u-vec2(p.x,0.)).rgb+texture2D(t,u+vec2(0.,p.y)).rgb+texture2D(t,u-vec2(0.,p.y)).rgb)*.25;x=max(x+clamp((x-n)*.45,-.12,.12),0.);float w=texture2D(o,u).r;x*=mix(vec3(.36,.33,.4),vec3(1.),w);}x+=(texture2D(a,u).rgb*.5+texture2D(b,u).rgb*.55+texture2D(c,u).rgb*.6)*k;x=aces(x*1.02)+f;float lm=dot(x,vec3(.3,.59,.11));x=mix(vec3(lm),x,1.12);x+=mix(vec3(-.004,-.001,.012),vec3(.016,.006,-.012),smoothstep(.12,.75,lm));x=clamp(x,0.,1.);x=mix(x,x*x*(3.-2.*x),.16);vec2 v=u-.5;x*=1.-dot(v,v)*.55;x=mix(x*12.92,1.055*pow(max(x,0.),vec3(1./2.4))-.055,step(.0031308,x));x+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/200.;gl_FragColor=vec4(x,1.);}`);
    const occ = [0, 1].map(() => new T.WebGLRenderTarget(4, 4, { generateMipmaps: false })), LIN = 'uniform sampler2D z;uniform vec4 q;float dz(vec2 u){float d=texture2D(z,u).r;return q.x*q.y/(q.y-d*(q.y-q.x));}';
    // Two sizes of dimple in one pass: houses against streets, valleys against peaks.
    const ao = mat({ z: { value: main.depthTexture }, q: { value: new T.Vector4() }, px: { value: new T.Vector2() } }, `${LIN}uniform vec2 px;void main(){float d=dz(u);if(d>q.w){gl_FragColor=vec4(1.);return;}
      vec2 g=vec2(dz(u+vec2(px.x,0.))-dz(u-vec2(px.x,0.)),dz(u+vec2(0.,px.y))-dz(u-vec2(0.,px.y)))*.5;g=clamp(g,-d*.03,d*.03);float s=0.,a=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283,occ=0.;
      for(int i=0;i<14;i++){float k=(float(i)+.5)/14.,r=mix(2.,q.z,k*k);a+=2.39996;vec2 o=vec2(cos(a),sin(a))*r;float e=d+dot(g,o),v=e-dz(u+o*px),w=d*.0035*(1.+r*.5);occ+=smoothstep(w*.12,w,v)*smoothstep(w*9.,w*2.,v);}
      gl_FragColor=vec4(clamp(1.-occ/14.*1.5,0.,1.));}`);
    const soft = mat({ t: { value: null }, px: { value: new T.Vector2() } }, 'uniform sampler2D t;uniform vec2 px;void main(){float s=0.;for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++)s+=texture2D(t,u+(vec2(x,y)-.5)*px).r;gl_FragColor=vec4(s/16.);}');
    const pass = (m, to) => { quad.material = m; gl.setRenderTarget(to); gl.render(scene, c); };
    post = {
      size(w, h) { main.setSize(w, h); L.forEach((p, i) => p.forEach(r => r.setSize(Math.max(2, w >> i + 2), Math.max(2, h >> i + 2)))); for (const r of occ) r.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1)); },
      render(sc, flash) {
        gl.setRenderTarget(main); gl.render(sc, cam);
        if (high) { const v = ao.uniforms, w = main.width, h = main.height; v.q.value.set(cam.near, cam.far, h / 26, mode === GX ? 0 : 400); v.px.value.set(2 / w, 2 / h); pass(ao, occ[0]); soft.uniforms.t.value = occ[0].texture; soft.uniforms.px.value.set(2 / w, 2 / h); pass(soft, occ[1]); comp.uniforms.o.value = occ[1].texture; comp.uniforms.p.value.set(1 / w, 1 / h); }
        if (high) { bright.uniforms.t.value = main.texture; pass(bright, L[0][0]); L.forEach(([x, y], i) => { const src = i ? L[i - 1][0] : x; blur.uniforms.t.value = src.texture; blur.uniforms.d.value.set(1 / x.width, 0); pass(blur, y); blur.uniforms.t.value = y.texture; blur.uniforms.d.value.set(0, 1 / x.height); pass(blur, x); }); }
        const q = comp.uniforms; q.t.value = main.texture; q.a.value = L[0][0].texture; q.b.value = L[1][0].texture; q.c.value = L[2][0].texture; q.k.value = high ? 1 : 0; q.f.value = flash; pass(comp, null);
      },
    };
  }

  // What a hull reflects: a dark sky with a few soft lights, blurred once for every roughness.
  const studio = (a, b, sun) => { const s = new T.Scene(); s.add(new T.Mesh(new T.SphereGeometry(50, 32, 16), new T.ShaderMaterial({ side: T.BackSide, uniforms: { a: { value: col(a) }, b: { value: col(b) }, l: { value: sun.clone().normalize() } }, vertexShader: 'varying vec3 n;void main(){n=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 n;uniform vec3 a,b,l;void main(){vec3 d=normalize(n);float k=dot(d,l);gl_FragColor=vec4(mix(b,a,smoothstep(-.5,.6,d.y))+vec3(1.,.86,.66)*(pow(max(k,0.),60.)*26.+pow(max(k,0.),6.)*1.4)+vec3(.35,.5,1.)*pow(max(dot(d,normalize(vec3(-l.x,.1,-l.z))),0.),8.)*1.3,1.);}' }))); const g = new T.PMREMGenerator(gl), r = g.fromScene(s, .02); g.dispose(); return r.texture; };

  // ---- Models ----
  const STONE = '#b9ad9c', WOOD = '#7a5638', THATCH = '#b8954f', ROOF = '#a4503a', STEEL = '#8d98a6', DARK = '#3c424d', GLASS = '#ffd9a0', CYAN = '#8feaff', WHITE = '#e9e6e2', G = { glow: 1 }, TT = { tint: 1 };
  const WL = { glow: -1 }, windows = (w, h, d) => [['box', 0, h / 2, 0, w * 1.02, h * .99, d * 1.02, '#8e959e', WL]]; // walls that carry windows: the shader cuts them
  const HOUSES = [ // four eras, four forms each; one unit is about a street block
    [[['cyl', 0, .22, 0, .7, .44, .7, '#c7a26e'], ['cone', 0, .66, 0, 1, .55, 1, THATCH]], [['box', 0, .25, 0, .9, .5, .6, '#c9b08a'], ['box', 0, .28, .31, .16, .3, .02, GLASS, G], ['box', .1, .54, 0, .94, .08, .64, '#a88a5c']], [['box', 0, .4, 0, .6, .8, .6, '#cdb591'], ['pyr', 0, .95, 0, .75, .35, .75, ROOF]], [['wedge', 0, .3, 0, 1, 1.3, .8, THATCH, { rz: Math.PI / 2 }], ['box', 0, .2, 0, 1.2, .4, .5, '#a3835a']]],
    [[['box', 0, .32, 0, .7, .64, .9, '#d8cbb4', WL], ['wedge', 0, .74, 0, .72, .95, .5, ROOF, { rx: Math.PI / 2 }]], [['box', 0, .55, 0, .55, 1.1, .55, STONE, WL], ['cone', 0, 1.4, 0, .8, .65, .8, '#5c6f86'], ['box', .5, .3, 0, .6, .6, .5, '#cbb89a', WL], ['wedge', .5, .68, 0, .5, .64, .4, ROOF, { rz: Math.PI / 2 }]], [['box', 0, .3, 0, 1.1, .6, .6, '#cbb89a', WL], ['wedge', 0, .7, 0, .6, 1.12, .5, '#7d4433', { rz: Math.PI / 2 }], ['box', .3, .95, 0, .12, .3, .12, '#6d5a4c']], [['box', 0, .45, 0, .6, .9, .6, '#c2a888', WL], ['pyr', 0, 1.08, 0, .72, .4, .72, '#8c4a36'], ['box', 0, .25, .6, .5, .5, .6, '#d6c6a8', WL], ['wedge', 0, .58, .6, .5, .62, .36, '#8c4a36', { rx: Math.PI / 2 }]]],
    [[['box', 0, .8, 0, .7, 1.6, .7, '#a9a49c', WL], ['box', 0, 1.64, 0, .74, .08, .74, '#6d6a68'], ['box', .1, 1.76, .1, .2, .2, .2, STEEL]], [['box', 0, .5, 0, .8, 1, .8, '#8f8a88', WL], ['box', 0, 1.5, 0, .56, 1.6, .56, '#9aa3ad', WL], ['box', 0, 2.6, 0, .36, .7, .36, '#a9b0ba', WL], ['cyl', 0, 3.3, 0, .05, .8, .05, STEEL]], [['box', 0, .4, 0, 1.1, .8, .8, '#a87c62', WL], ['box', 0, .83, 0, 1.14, .06, .84, '#5b5048'], ['box', -.3, .95, .1, .25, .2, .3, STEEL]], [['box', 0, .6, 0, .5, 1.2, 1.1, '#b9ad98', WL], ['box', .5, .35, .3, .6, .7, .5, '#b9ad98', WL], ['box', 0, 1.23, 0, .54, .06, 1.14, '#66605a']]],
    [[['taper', 0, 1.8, 0, .8, 3.6, .8, '#b8c6d6', WL], ['torus', 0, 1.4, 0, .9, .9, .9, CYAN, { rx: Math.PI / 2, glow: 1 }]], [['sph', 0, .3, 0, 1.3, 1, 1.3, '#dfe7ee'], ['torus', 0, .3, 0, 1.36, 1.36, 1.36, GLASS, { rx: Math.PI / 2, glow: 1 }], ['cyl', .5, .5, .4, .3, 1, .3, '#aebccb', WL]], [['box', -.2, 1.2, 0, .3, 2.4, .7, '#93a5b8', WL], ['box', .2, 1.7, 0, .3, 3.4, .7, '#b7c5d4', WL], ['box', 0, 1.6, 0, .08, 3, .74, CYAN, G]], [['cyl', 0, .9, 0, .9, 1.8, .9, '#a8b7c8', WL], ['cyl', 0, 1.86, 0, 1, .12, 1, '#e3e9ef'], ['cyl', 0, 2.3, 0, .4, .8, .4, '#8fa3b8', WL], ['blob', .36, 2, .2, .3, .2, .3, '#4f8a45'], ['blob', -.3, 2, -.24, .34, .2, .3, '#5c9a4c']]],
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
    field: () => [['box', 0, .3, 0, .9, .6, .6, '#9c4a36'], ['wedge', 0, .7, 0, .5, .95, .5, '#6b4a36', { rz: Math.PI / 2 }], ['cyl', .8, .45, .1, .4, .9, .4, '#c9b98f'], ['cone', .8, 1.02, .1, .46, .3, .46, '#6b4a36'], ...[0, 1, 2].map(k => ['sph', -.8, .1, -.4 + k * .35, .26, .24, .26, '#c9a24a'])],
    rig: () => [['cyl', 0, .06, 0, 1.9, .12, 1.9, '#5d5148'], ['taper', 0, .9, 0, .8, 1.7, .8, WOOD], ['box', .5, .3, .4, .5, .5, .5, STEEL], ['box', .1, 1.7, 0, 1, .12, .14, DARK, { rz: .3 }], ['box', .5, .32, .66, .3, .14, .02, GLASS, G]],
    pier: () => [['box', 0, .1, 0, .3, .08, 1.8, WOOD], ['box', .6, .12, .3, .3, .2, .9, '#8a5a3a'], ['cyl', .6, .6, .3, .04, .9, .04, WOOD], ['box', .6, .62, .3, .02, .5, .5, WHITE, TT], ['box', -.7, .12, -.4, .26, .18, .8, '#8a5a3a'], ['box', -.7, .55, -.4, .02, .45, .45, WHITE, TT]],
    granary: () => [-.5, .45].flatMap(x => [['cyl', x, .5, 0, .7, 1, .7, '#d2b382'], ['cone', x, 1.25, 0, .85, .5, .85, ROOF]]).concat([['box', 0, .2, .6, 1, .4, .5, WOOD]]),
    barracks: () => [...[-.6, 0, .6].flatMap(z => [['box', 0, .28, z, 1.9, .5, .4, '#8f8370'], ['wedge', 0, .6, z, .4, 1.95, .5, '#5d6b52', { rz: Math.PI / 2 }]]), ['cyl', 1.15, .9, 0, .06, 1.8, .06, WOOD], ['box', 1.4, 1.55, 0, .5, .4, .03, '#888', TT]],
    embassy: () => [['box', 0, .4, 0, 1.6, .8, 1.1, WHITE], ['sph', 0, .85, 0, .9, .8, .9, '#6fb0a8'], ...[-.6, -.2, .2, .6].map(x => ['cyl', x, .4, .62, .12, .8, .12, WHITE]), ...[-.9, .9].flatMap(x => [['cyl', x, .9, .8, .04, 1.8, .04, STEEL], ['box', x + .2, 1.6, .8, .36, .26, .02, '#888', TT]])],
    power: () => [...[-.55, .55].flatMap(x => [['taper', x, .8, 0, 1, 1.6, 1, '#cfd3d8'], ['cyl', x, 1.62, 0, .5, .05, .5, '#8feaff', G]]), ['box', 0, .25, .8, 1.6, .5, .5, STEEL], ['box', 0, .3, 1.06, 1.3, .15, .02, GLASS, G]],
    air: () => [['box', 0, .03, 0, .5, .05, 2.8, DARK], ...[-1, -.5, 0, .5, 1].map(z => ['box', 0, .06, z, .05, .02, .25, WHITE, G]), ['cyl', .8, .25, .5, .8, .9, .8, STEEL, { rx: Math.PI / 2 }], ['cyl', .8, .6, -.6, .2, 1.2, .2, WHITE], ['cyl', .8, 1.25, -.6, .4, .24, .4, GLASS, G]],
    foundry: () => [['box', 0, .4, 0, 1.6, .8, 1.2, '#5a4a48'], ['taper', -.4, 1, -.1, .7, 1.5, .7, '#7a5a4a'], ['cyl', -.4, 1.77, -.1, .3, .05, .3, '#ff7a2c', { glow: 2 }], ['cyl', .5, 1.2, -.3, .22, 1.8, .22, STONE], ['cyl', .5, 2.12, -.3, .17, .05, .17, '#ff8a3c', G], ['box', .4, .3, .61, .6, .36, .02, '#ff9b4a', { glow: 1.6 }]],
    tower: () => [['cyl', 0, .15, 0, 1.4, .3, 1.4, '#6f7890'], ['taper', 0, 1.6, 0, .7, 2.8, .7, '#59648a'], ['cone', 0, 3.3, 0, .7, .8, .7, '#33406e'], ['oct', 0, 4.1, 0, .34, .6, .34, '#9cc4ff', { glow: 2 }], ['torus', 0, 2.4, 0, 1.1, 1.1, 1.1, '#7fb4ff', { rx: 1.3, glow: 1.2 }]],
    grove: () => [['cyl', 0, .7, 0, .34, 1.4, .34, '#6b4a2e'], ['sph', 0, 1.8, 0, 1.8, 1.3, 1.8, '#3f8a3e'], ['sph', .5, 2.3, .2, 1.1, .9, 1.1, '#6cb54a'], ['sph', -.5, 2.1, -.3, 1, .8, 1, '#2f6f38'], ...[0, 1, 2, 3, 4].map(k => ['sph', Math.cos(k * 1.26) * .9, 1.5 + k % 2 * .5, Math.sin(k * 1.26) * .9, .16, .16, .16, '#ffe08a', G])],
    choir: () => [['cyl', 0, .2, 0, 1.8, .4, 1.8, WHITE], ...[0, 1, 2, 3, 4, 5].map(k => ['cyl', Math.cos(k * 1.047) * .75, .9, Math.sin(k * 1.047) * .75, .12, 1, .12, '#f3d0e0']), ['sph', 0, 1.4, 0, 1.8, 1.1, 1.8, '#e58ab8'], ['torus', 0, 2.2, 0, .8, .8, .8, '#ff8fc7', { rx: Math.PI / 2, glow: 1.4 }]],
    sanctum: () => [['box', 0, .15, 0, 2.2, .3, 2.2, '#d9c08a'], ['box', 0, .45, 0, 1.6, .3, 1.6, '#e3cf9f'], ['box', 0, .75, 0, 1, .3, 1, WHITE], ['cone', 0, 1.3, 0, .5, .8, .5, '#ffb23c', { glow: 2 }], ['torus', 0, 2.1, 0, 1, 1, 1, '#ffe08a', { rx: Math.PI / 2, glow: 1.6 }]],
    crypt: () => [['sph', 0, .1, 0, 2.2, 1.2, 2, '#4d4a52'], ['box', 0, .4, .9, .9, .8, .4, '#6b6475'], ['box', 0, .34, 1.11, .4, .6, .02, '#a77bff', { glow: 1.4 }], ...[[-.9, .9], [.9, 1], [-1.1, 0], [1.1, .1]].map(([x, z]) => ['box', x, .25, z, .2, .5, .08, STONE, { rz: x * .1 }])],
    engine: () => [['box', 0, .5, 0, 1.5, 1, 1.2, '#4b6a70'], ['torus', -.3, .7, .62, .8, .8, .8, '#5fe6dc', G], ['torus', .45, .45, .62, .5, .5, .5, '#c9a04a', TT], ...windows(1.52, 1, 1.22, 3, CYAN), ['box', 0, 1.3, 0, .9, .6, .7, DARK], ['box', 0, 1.35, .36, .7, .2, .02, '#5fe6dc', { glow: 1.6 }]],
    clinic: () => [['box', 0, .45, 0, 1.7, .9, 1.1, WHITE], ['box', 0, .55, .56, .5, .14, .03, '#ff4f4f', G], ['box', 0, .55, .56, .14, .5, .03, '#ff4f4f', G], ['sph', .7, 1.1, -.2, .7, .7, .7, '#cfd8e2', { glow: .15 }], ['cyl', -.6, 1.2, 0, .08, .8, .08, STEEL], ['cyl', -.4, 1.6, 0, .08, .6, .08, STEEL, { rz: 1 }]],
    dock: () => [['box', 0, .12, 0, .5, .12, 2.2, WOOD], ['box', .8, .12, .6, 1.4, .12, .4, WOOD], ['cyl', -.4, .9, -.6, .12, 1.8, .12, STEEL], ['box', -.1, 1.75, -.6, 1.2, .1, .12, '#888', TT], ['box', .8, .3, 0, .36, .34, 1, '#7a4c30'], ['cyl', .8, .9, 0, .05, 1, .05, WOOD], ['box', .8, 1, .04, .6, .6, .03, '#eee', TT]],
    aerie: () => [['cyl', 0, 1.3, 0, .2, 2.6, .2, WOOD], ['cyl', 0, 2.6, 0, 1, .08, 1, STONE], ['sph', 0, 3.3, 0, .9, 1, .9, '#eee', TT], ['cyl', 0, .1, 0, 1.4, .2, 1.4, STONE], ['torus', 0, 1.6, 0, 1.4, 1.4, 1.4, '#cfe4ff', { rx: 1.4, glow: .8 }]],
    bank: () => [['box', 0, .12, 0, 2, .24, 1.5, STONE], ['box', 0, .7, -.1, 1.5, .95, 1, '#d8cbb4'], ...[-.7, -.35, 0, .35, .7].map(x => ['cyl', x, .7, .6, .14, .95, .14, WHITE]), ['wedge', 0, 1.3, .1, .6, 1.9, 1.4, '#c9b27a', { rz: Math.PI / 2 }], ['cyl', 0, 1.9, 0, .6, .08, .6, '#ffcf4a', { rx: Math.PI / 2, glow: .7 }]],
    clock: () => [['box', 0, 1.3, 0, .7, 2.6, .7, '#7a6f94'], ['cyl', 0, 2.1, .36, .56, .04, .56, '#fff4d8', { rx: Math.PI / 2, glow: 1.2 }], ['pyr', 0, 3, 0, .85, .8, .85, '#4a3f6a'], ['torus', 0, 1, 0, 1.7, 1.7, 1.7, '#b9a2e8', { rx: 1.2, glow: 1 }], ['cyl', 0, .1, 0, 1.6, .2, 1.6, STONE]],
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
  // Great works of a path: one silhouette per path, in its colour.
  const GREAT = P => { const k = PATHS.indexOf(P), c = P.c, g = { glow: 1.3 }, base = [['cyl', 0, .2, 0, 3, .4, 3, STONE], ['cyl', 0, .5, 0, 2.3, .3, 2.3, WHITE]]; return base.concat([
    [['taper', 0, 2, 0, 1.4, 3, 1.4, '#6b4a40'], ['cyl', 0, 3.6, 0, .6, .2, .6, c, g], ['box', .9, 1.4, 0, .5, 1.8, .5, STEEL]], [['taper', 0, 2.6, 0, .9, 4.2, .9, '#59648a'], ['oct', 0, 5.6, 0, .8, 1.4, .8, c, g], ['torus', 0, 3.6, 0, 2, 2, 2, c, { rx: 1.2, glow: 1 }]], [['cyl', 0, 1.6, 0, .6, 2.6, .6, '#6b4a2e'], ['sph', 0, 3.6, 0, 3.2, 2, 3.2, '#4f9a44'], ['sph', .8, 4.4, .3, 1.6, 1.2, 1.6, c]], [['sph', 0, 1.8, 0, 2.4, 2.4, 2.4, c], ['torus', 0, 1.8, 0, 3, 3, 3, c, { rx: 1.57, glow: 1 }], ['torus', 0, 1.8, 0, 3, 3, 3, c, { glow: 1 }]],
    [['pyr', 0, 1.6, 0, 2.2, 2, 2.2, '#e3cf9f'], ['cone', 0, 3.1, 0, .8, 1.4, .8, c, { glow: 2 }], ['torus', 0, 4.4, 0, 1.8, 1.8, 1.8, c, { rx: 1.57, glow: 1.6 }]], [['box', 0, 1.9, 0, 1.6, 2.6, .8, '#4d4a52'], ['box', 0, 1.7, .42, .9, 1.9, .04, c, g], ['oct', 0, 3.8, 0, .5, 1, .5, c, g]], [['box', 0, 1.8, 0, 1.8, 2.4, 1.8, DARK], ...[1, 1.6, 2.2, 2.8].map(y => ['box', 0, y, 0, 1.84, .14, 1.84, c, g])], [['box', -.5, 1.4, 0, .5, 1.8, .6, '#cfd8e2'], ['box', .5, 1.4, 0, .5, 1.8, .6, '#cfd8e2'], ['box', 0, 3, 0, 1.5, 1.6, .8, '#cfd8e2'], ['sph', 0, 4.3, 0, .7, .8, .7, '#e8edf5'], ['box', 0, 4.35, .33, .4, .1, .05, '#ff5a4a', g]],
    [['taper', 0, 2.2, 0, 1, 3.4, 1, WHITE], ['cyl', 0, 4.1, 0, .7, .5, .7, c, { glow: 2 }], ['torus', 0, .7, 0, 3, 3, 3, c, { rx: 1.57, glow: .8 }]], [['cyl', 0, 2, 0, .2, 3.4, .2, STEEL], ['sph', 0, 4, 0, 2.6, 1.4, 1.4, '#eef4ff'], ['torus', 0, 2.6, 0, 2.2, 2.2, 2.2, c, { rx: 1.3, glow: .9 }]], [['box', 0, 1, 0, 2, .8, 1.4, '#d8cbb4'], ['cyl', 0, 2.6, 0, 2.2, .3, 2.2, c, { rx: 1.57, glow: .6 }]], [['oct', 0, 1.7, 0, 1.4, 2, 1.4, '#7a6f94'], ['oct', 0, 3.5, 0, 1.4, 2, 1.4, c, { glow: .7 }], ['torus', 0, 2.6, 0, 2.8, 2.8, 2.8, c, { rx: 1.2, glow: 1 }]],
  ][k]); };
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
  const shipGeo = lazy(k => model('s' + k) || kit(FLEETKIT[k]));

  // One tileable texture of fine relief, made once: slopes in red and green, height in blue, broad patches in alpha.
  function detail() {
    const n = 512, H = new Float32Array(n * n), B = new Float32Array(n * n), lay = (out, per, amp, seed) => { const g = Float32Array.from({ length: per * per }, (_, i) => hash(i % per, i / per | 0, seed)), s = per / n; for (let y = 0; y < n; y++) { const fy = y * s, j = fy | 0; let v = fy - j; v = v * v * (3 - 2 * v); const a = j * per, b = (j + 1) % per * per; for (let x = 0; x < n; x++) { const fx = x * s, i = fx | 0, k = (i + 1) % per; let u = fx - i; u = u * u * (3 - 2 * u); out[y * n + x] += amp * ((g[a + i] * (1 - u) + g[a + k] * u) * (1 - v) + (g[b + i] * (1 - u) + g[b + k] * u) * v); } } };
    [8, 16, 32, 64, 128, 256].forEach((q, k) => lay(H, q, .5 ** (k + 1) * 1.15, q)); [3, 6, 12, 24].forEach((q, k) => lay(B, q, .5 ** (k + 1), q + 7)); const A = new Uint8Array(n * n * 4);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, sx = H[y * n + (x + 1) % n] - H[y * n + (x + n - 1) % n], sy = H[(y + 1) % n * n + x] - H[(y + n - 1) % n * n + x], c = v => Math.max(0, Math.min(255, v)); A.set([c(127.5 + sx * 1100), c(127.5 + sy * 1100), c(H[i] * 255), c(B[i] * 270)], i * 4); }
    const d = new T.DataTexture(A, n, n); d.wrapS = d.wrapT = T.RepeatWrapping; d.minFilter = T.LinearMipmapLinearFilter; d.magFilter = T.LinearFilter; d.generateMipmaps = true; d.anisotropy = touch ? 2 : 4; d.needsUpdate = true; return d;
  }
  // Packs a tileable height field: slope in red and green (scaled by k), height in blue, anything in alpha.
  const relief = (n, H, k, al) => { const A = new Uint8Array(n * n * 4), c = v => Math.max(0, Math.min(255, v)); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x; A[i * 4] = c(127.5 + (H[y * n + (x + 1) % n] - H[y * n + (x + n - 1) % n]) * k); A[i * 4 + 1] = c(127.5 + (H[(y + 1) % n * n + x] - H[(y + n - 1) % n * n + x]) * k); A[i * 4 + 2] = c(H[i] * 255); A[i * 4 + 3] = c(al[i] * 255); } const d = new T.DataTexture(A, n, n); d.wrapS = d.wrapT = T.RepeatWrapping; d.minFilter = T.LinearMipmapLinearFilter; d.magFilter = T.LinearFilter; d.generateMipmaps = true; d.anisotropy = touch ? 2 : 4; d.needsUpdate = true; return d; };
  const grid = (n, per, seed) => { const g = Float32Array.from({ length: per * per }, (_, i) => hash(i % per, i / per | 0, seed)), s = per / n; return (x, y) => { const fx = x * s, fy = y * s, i = Math.floor(fx), j = Math.floor(fy); let u = fx - i, v = fy - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const q = (a, b) => g[((b % per) + per) % per * per + ((a % per) + per) % per]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; }; };
  // Mountains are carved, not drawn: rain runs down a ridged field, digs where it is fast and drops silt where it slows.
  const ERO = { n: 512, H: null }; function erode() {
    const n = ERO.n, H = ERO.H = new Float32Array(n * n), flow = new Float32Array(n * n), L = [[5, .5], [10, .27], [20, .14], [40, .07], [80, .035], [160, .016]].map(([q, a], k) => [grid(n, q, 40 + k), a]), bend = [grid(n, 6, 71), grid(n, 6, 72)], r = seeded(99), W = n - 1;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = x + (bend[0](x, y) - .5) * 70, b = y + (bend[1](x, y) - .5) * 70; let h = 0, w = 1; for (const [f, m] of L) { let v = 1 - Math.abs(f(a, b) * 2 - 1); v *= v; h += v * m * w; w = Math.min(1, v * 1.6); } H[y * n + x] = h; }
    const at = (x, y) => H[(y & W) * n + (x & W)];
    for (let d = 0; d < 42000; d++) { let x = r() * n, y = r() * n, dx = 0, dy = 0, v = 1, w = 1, s = 0; for (let k = 0; k < 44; k++) { const i = Math.floor(x), j = Math.floor(y), u = x - i, q = y - j, a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), e = at(i + 1, j + 1), gx = (b - a) * (1 - q) + (e - c) * q, gy = (c - a) * (1 - u) + (e - b) * u, h = a * (1 - u) * (1 - q) + b * u * (1 - q) + c * (1 - u) * q + e * u * q; dx = dx * .12 - gx * .88; dy = dy * .12 - gy * .88; const l = Math.hypot(dx, dy); if (l < 1e-7) break; dx /= l; dy /= l; x += dx; y += dy;
      const i2 = Math.floor(x), j2 = Math.floor(y), u2 = x - i2, q2 = y - j2, dh = at(i2, j2) * (1 - u2) * (1 - q2) + at(i2 + 1, j2) * u2 * (1 - q2) + at(i2, j2 + 1) * (1 - u2) * q2 + at(i2 + 1, j2 + 1) * u2 * q2 - h, cap = Math.max(-dh, .0015) * v * w * 7; let m; if (dh > 0 || s > cap) { m = dh > 0 ? Math.min(dh, s) : (s - cap) * .28; s -= m; } else { m = -Math.min((cap - s) * .32, -dh); s -= m; }
      const p = (a, b, k) => { H[(b & W) * n + (a & W)] += m * k; flow[(b & W) * n + (a & W)] += k * w; }; p(i, j, (1 - u) * (1 - q)); p(i + 1, j, u * (1 - q)); p(i, j + 1, (1 - u) * q); p(i + 1, j + 1, u * q); v = Math.sqrt(Math.max(.05, v * v - dh * 9)); w *= .965; } }
    let lo = 9, hi = -9; for (const h of H) { lo = Math.min(lo, h); hi = Math.max(hi, h); } for (let i = 0; i < H.length; i++) { H[i] = (H[i] - lo) / (hi - lo); flow[i] = Math.min(1, Math.log(1 + flow[i]) * .3); }
    return relief(n, H, 1100, flow);
  }
  const eroAt = (u, v) => { const n = ERO.n, H = ERO.H, W = n - 1, x = (u - Math.floor(u)) * n - .5, y = (v - Math.floor(v)) * n - .5, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, q = (i, j) => H[(j & W) * n + (i & W)]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; };
  const ESC = .17; // texture repeats per unit of ground, the same on both sides of the fence
  const eroded = (x, y, z) => { let a = x ** 4, b = y ** 4, c = z ** 4; const t = a + b + c, k = R * ESC; a /= t; b /= t; c /= t; return (a > .02 ? a * eroAt(y * k, z * k) : 0) + (b > .02 ? b * eroAt(z * k, x * k) : 0) + (c > .02 ? c * eroAt(x * k, y * k) : 0); };
  function canopy() { // tree tops seen from above: a jittered dome per cell, its tint in alpha
    const n = 512, m = 32, c = n / m, H = new Float32Array(n * n), A = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = x / c | 0, j = y / c | 0; let h = 0, id = 0; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const a = (i + u + m) % m, b = (j + v + m) % m, X = (i + u + .5 + (hash(a, b, 3) - .5) * .9) * c, Y = (j + v + .5 + (hash(a, b, 4) - .5) * .9) * c, r = c * (.55 + hash(a, b, 5) * .35), d = Math.hypot(x - X, y - Y) / r, q = (1 - d * d) * (.55 + hash(a, b, 6) * .45); if (q > h) { h = q; id = hash(a, b, 7); } } H[y * n + x] = h; A[y * n + x] = id; } return relief(n, H, 420, A);
  }
  // Provinces are worked out for every pixel, so borders are crisp curves at any distance. uPT holds one column per territory:
  // 0 centre + owner, 1 map paint, 2 nation colour + level, 3-4 neighbours + river links + river size, 5 farm, city, era, seen, 6 river bend + road.
  Object.assign(uni, { uD: { value: null }, uE: { value: null }, uC: { value: null }, uPT: { value: null }, uRB: { value: 1 }, uPick: { value: new T.Vector4(-1, -1, 0, 0) }, uPickC: { value: col('#fff') }, uWar: { value: new Float32Array(16) }, uPx: { value: .01 }, uPol: { value: 0 }, uLine: { value: 1 }, uHz: { value: 20 }, uAir: { value: 1 }, uSky: { value: col('#7fc4ff') } });
  const PROV = `uniform highp sampler2D uPT;uniform sampler2D uD,uE,uC;uniform int uRB;uniform vec4 uPick;uniform vec3 uPickC;uniform vec3 uSky,uSun;uniform float uWar[16],uPx,uPol,uLine,uNight;varying vec3 vQ;flat varying float vI;
  vec4 pt(int b,int i){return texelFetch(uPT,ivec2(i&127,b*uRB+(i>>7)),0);}
  vec4 tri(vec3 p,vec3 w){vec3 a=dFdx(p),b=dFdy(p);vec4 r=vec4(0.);if(w.x>0.)r+=textureGrad(uD,p.yz,a.yz,b.yz)*w.x;if(w.y>0.)r+=textureGrad(uD,p.zx,a.zx,b.zx)*w.y;if(w.z>0.)r+=textureGrad(uD,p.xy,a.xy,b.xy)*w.z;return r;}
  vec3 slope(vec3 p,vec3 w){vec3 a=dFdx(p),b=dFdy(p),r=vec3(0.);if(w.x>0.)r.yz+=(textureGrad(uD,p.yz,a.yz,b.yz).rg-.5)*w.x;if(w.y>0.)r.zx+=(textureGrad(uD,p.zx,a.zx,b.zx).rg-.5)*w.y;if(w.z>0.)r.xy+=(textureGrad(uD,p.xy,a.xy,b.xy).rg-.5)*w.z;return r;}
  vec4 tex3(sampler2D s,vec3 p,vec3 w){vec3 a=dFdx(p),b=dFdy(p);vec4 r=vec4(0.);if(w.x>0.)r+=textureGrad(s,p.yz,a.yz,b.yz)*w.x;if(w.y>0.)r+=textureGrad(s,p.zx,a.zx,b.zx)*w.y;if(w.z>0.)r+=textureGrad(s,p.xy,a.xy,b.xy)*w.z;return r;}
  vec3 sl3(sampler2D s,vec3 p,vec3 w,float far){vec3 a=dFdx(p),b=dFdy(p),r=vec3(0.);if(w.x>0.)r.yz+=(textureGrad(s,p.yz,a.yz,b.yz).rg-.5-far*(textureLod(s,p.yz,3.4).rg-.5))*w.x;if(w.y>0.)r.zx+=(textureGrad(s,p.zx,a.zx,b.zx).rg-.5-far*(textureLod(s,p.zx,3.4).rg-.5))*w.y;if(w.z>0.)r.xy+=(textureGrad(s,p.xy,a.xy,b.xy).rg-.5-far*(textureLod(s,p.xy,3.4).rg-.5))*w.z;return r;}
  float seg(vec3 q,vec3 a,vec3 b){vec3 d=b-a;return length(q-a-d*clamp(dot(q-a,d)/dot(d,d),0.,1.))*${R}.;}
  struct Pv{int b;float own,edge,nat,war,river,road,mid;vec4 paint,tone,use;};
  Pv prov(){Pv o;vec3 q=normalize(vQ);int s=int(vI+.5),b=s;float m=dot(q,pt(0,s).xyz);vec4 n0=pt(3,s),n1=pt(4,s);
  for(int i=0;i<6;i++){int j=int(i<4?n0[i]:n1[i-4]);if(j<0)continue;float d=dot(q,pt(0,j).xyz);if(d>m){m=d;b=j;}}
  if(b!=s){n0=pt(3,b);n1=pt(4,b);}vec4 cb=pt(0,b),ab=pt(6,b);int links=int(n1.z);o.b=b;o.own=cb.w;o.edge=9.;o.nat=9.;o.war=0.;o.river=9.;o.road=9.;
  for(int i=0;i<6;i++){int j=int(i<4?n0[i]:n1[i-4]);if(j<0)continue;vec4 cj=pt(0,j);float e=(m-dot(q,cj.xyz))/distance(cb.xyz,cj.xyz)*${R}.;o.edge=min(o.edge,e);
  if(cj.w!=cb.w&&e<o.nat){o.nat=e;o.war=cj.w>=0.&&cb.w>=0.?max(uWar[int(cj.w)]*step(1.5,uWar[int(cb.w)]),uWar[int(cb.w)]*step(1.5,uWar[int(cj.w)])):0.;}
  bool rv=(links>>i&1)==1;if(rv||(ab.w>0.&&cj.w==cb.w)){vec4 aj=pt(6,j);if(rv)o.river=min(o.river,seg(q,ab.xyz,aj.xyz));if(ab.w>0.&&aj.w>0.&&cj.w==cb.w)o.road=min(o.road,seg(q,cb.xyz,cj.xyz));}}
  o.river-=.006+.0055*n1.w;o.mid=distance(q,cb.xyz)*${R}.;o.paint=pt(1,b);o.tone=pt(2,b);o.use=pt(5,b);return o;}
  // Colour laid on the land: soft at the rim for weather, whole for map views; from high up each nation shows its colour.
  vec4 wash(Pv o,float n){vec4 f=o.paint;if(f.a<0.)f.a*=-smoothstep(0.,.3,o.edge+n*.25);if(o.own>=0.)f=mix(f,vec4(o.tone.rgb,max(f.a,.5)),uPol);return f;}
  vec3 skyc(vec3 r){r=(vec4(r,0.)*viewMatrix).xyz;vec3 u=normalize(vQ);float k=max(0.,dot(r,u)),s=max(0.,dot(r,uSun)),d=mix(1.,smoothstep(-.25,.4,dot(u,uSun)),uNight);return (mix(uSky*.75+.3,uSky*uSky*.42,pow(k,.45))+vec3(1.,.8,.55)*pow(s,12.)*.35)*d;}
  vec4 lines(Pv o){vec4 l=vec4(0.);float w=max(.011,uPx*.75);l=vec4(vec3(.02,.015,.03),.42*uLine*(1.-smoothstep(w*.5,w*1.5,o.edge)));
  if(o.own!=-1.){float t=o.own<-1.?.4:1.,big=max(.022,uPx*1.7),in1=1.-smoothstep(big,big+uPx*1.4+.004,o.nat),glow=pow(1.-smoothstep(0.,.2+uPx*5.,o.nat),2.)*.55;vec3 c=o.tone.rgb*1.15;float a=max(in1*.95,glow)*t;l=mix(l,vec4(c,1.),a);l.a=max(l.a,a);
  if(o.war>0.){float f=in1*(.6+.4*sin(uT*4.));l=mix(l,vec4(1.6,.16,.07,1.),max(f,glow*.8));l.a=max(l.a,max(f,glow));}}
  for(int k=0;k<2;k++)if(o.b==int(k==0?uPick.y:uPick.x)){float s=k==0?uPick.z:1.,big=max(.03,uPx*2.2),a=(1.-smoothstep(big,big+uPx*1.5,o.edge))*s;a=max(a,pow(1.-smoothstep(0.,.32,o.edge),2.)*.4*s);l=mix(l,vec4(uPickC*1.5,1.),a);l.a=max(l.a,a);}
  return l;}`;

  // ---- Bending: one world, any shape between a globe and a flat map ----
  // Everything on a planet is placed on a sphere. The shader then unrolls that sphere around the point being looked at: uK is how
  // much curve is left, 1 for a globe and 0 for a flat map (an azimuthal chart, so distances from the centre stay true).
  Object.assign(uni, { uF: { value: V(0, 0, 1) }, uK: { value: 1 } });
  const BEND = `uniform vec3 uF;uniform float uK;varying float vTh;const float RR=${R}.;
  void split(vec3 p,out vec3 t,out float th){vec3 u=normalize(p);float c=dot(u,uF);t=u-uF*c;float s=length(t);t=s>1e-5?t/s:vec3(0.);th=atan(s,c);}
  vec3 bend(vec3 p){vec3 t;float th;split(p,t,th);vTh=th;if(uK>.9995)return p;float a=uK*th,h=length(p)-RR,x=uK<.002?th*RR:sin(a)*RR/uK,y=uK<.002?0.:-2.*sin(a*.5)*sin(a*.5)*RR/uK;return uF*(RR+y+h*cos(a))+t*(x+h*sin(a));}
  vec3 bendN(vec3 p,vec3 n){if(uK>.9995)return n;vec3 t;float th;split(p,t,th);float d=th*(1.-uK),a=dot(n,t),b=dot(n,uF),c=cos(d),s=sin(d);return n-t*a-uF*b+t*(a*c-b*s)+uF*(a*s+b*c);}`;
  const CUT = 'if(vTh>2.9&&uK<.985)discard;';
  function bendy(m, key = '') {
    const o = m.onBeforeCompile; m.customProgramCacheKey = () => 'bend' + key + high;
    m.onBeforeCompile = (s, r) => {
      if (o) o.call(m, s, r); Object.assign(s.uniforms, uni);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + BEND)
        .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>
        {vec4 bp=vec4(position,1.);
        #ifdef USE_INSTANCING
        bp=instanceMatrix*bp;
        #endif
        transformedNormal=mat3(viewMatrix)*bendN((modelMatrix*bp).xyz,(vec4(transformedNormal,0.)*viewMatrix).xyz);}`)
        .replace('#include <project_vertex>', `vec4 bentW=vec4(transformed,1.);
        #ifdef USE_INSTANCING
        bentW=instanceMatrix*bentW;
        #endif
        bentW=modelMatrix*bentW;bentW.xyz=bend(bentW.xyz);vec4 mvPosition=viewMatrix*bentW;gl_Position=projectionMatrix*mvPosition;`)
        .replace('#include <worldpos_vertex>', '#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0\nvec4 worldPosition=bentW;\n#endif');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTh;uniform float uK,uHz,uAir;\n#ifndef PROV\nuniform vec3 uSky;\n#endif\n').replace('#include <clipping_planes_fragment>', CUT)
        .replace('#include <opaque_fragment>', `#ifdef STANDARD
        {float hz=vTh*${R}./(uHz*1.5+3.);outgoingLight=mix(outgoingLight,uSky*.62+.06,(1.-exp(-hz*hz*.55))*.72*(1.-uK)*uAir);}
        #endif
        #include <opaque_fragment>`);
    };
    return m;
  }
  bendy(kitMat, 'kit'); const bentDepth = bendy(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }), 'depth');

  // ---- Globe scene ----
  const PL = (() => {
    const scene = new T.Scene(), sun = new T.DirectionalLight('#ffe8c8', 3.5), hemi = new T.HemisphereLight('#c0d0f2', '#5a4a3c', .95); scene.add(sun, sun.target, hemi);
    sun.castShadow = true; sun.shadow.mapSize.set(touch ? 1024 : 2048, touch ? 1024 : 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .02;
    const pools = {}, pool = (k, geo, cap) => pools[k] ??= new Pool(scene, geo(), kitMat, cap), orient = new T.Matrix4(), tmp = new T.Matrix4(), S3 = V();
    let p = -1, sys, S, D = [], tops = [], ground, sea, mist, sparks, K = [], view = { q: new T.Quaternion(), d: 26, vx: 0, vy: 0, k: 1, flat: false }, sunny, star, dyson, ring, armyPos = new Map(), fxDone = new Set(), rock, PT, wet = [], eyes = new Uint8Array(1), recs = [], fronts = [], late = 9, lod = {}, last_ = 0, hs = 1, hot = [];
    const heightOf = [-.42, .06, .3, .11, .17, .12, .12, .16], who = () => world.civs[me], tone = o => o >= 0 ? world.civs[o].c : '#a89a90';
    // The nearest territory to a direction: walk downhill from the last answer.
    function nearest(x, y, z) { let i = last_ < S.pts.length ? last_ : 0, m = -9; for (;;) { const q = K[i]; m = q.x * x + q.y * y + q.z * z; let n = -1; for (const j of S.nb[i]) { const r = K[j], d = r.x * x + r.y * y + r.z * z; if (d > m) { m = d; n = j; } } if (n < 0) return last_ = i; i = n; } }
    // Territories have wandering outlines: every point is nudged by noise before asking whose it is. The shaders and the pointer use the same nudge.
    const push3 = [0, 0, 0]; function nudge(x, y, z) { const q = sys.f * .56 + .5, a = 1.15 / sys.f, n = (x, y, z) => a * (noise(x * q, y * q, z * q) - .5 + .34 * (noise(x * q * 2.6 + 9, y * q * 2.6, z * q * 2.6) - .5) + .13 * (noise(x * q * 6.3, y * q * 6.3 + 5, z * q * 6.3) - .5)); push3[0] = n(x + 3, y, z); push3[1] = n(x, y + 8, z); push3[2] = n(x, y, z + 17); return push3; }
    const warp = (x, y, z) => { const n = nudge(x, y, z); return [x + n[0], y + n[1], z + n[2]]; };
    const unwarp = v => { let x = v.x, y = v.y, z = v.z; for (let k = 0; k < 6; k++) { const n = nudge(x, y, z); x += (v.x - n[0] - x) * .8; y += (v.y - n[1] - y) * .8; z += (v.z - n[2] - z) * .8; } return V(x, y, z).normalize(); }; // where on the ground a nudged point really lies
    const tileOf = v => nearest(...warp(v.x, v.y, v.z));
    function weigh(x, y, z) { // blends the nearest territories: height and which terrain is strongest
      const [a, b, c] = warp(x, y, z), k = sys.f * sys.f * 5.2, c0 = nearest(a, b, c), l = S.nb[c0];
      let tot = 0, h = 0, soft = 0, best = -9, bi = c0, next = -9, ni = c0, rocky = 0;
      for (let g = -1; g < l.length; g++) { const i = g < 0 ? c0 : l[g], q = K[i], d = a * q.x + b * q.y + c * q.z, w = Math.exp((d - 1) * k * 1.5), t = sys.tiles[i].t, v = Math.sqrt(w); tot += w; h += w * heightOf[t]; soft += v; if (t === 2) rocky += v; else if (!t) rocky -= v * .6; if (d > best) { next = best; ni = bi; best = d; bi = i; } else if (d > next) { next = d; ni = i; } }
      h /= tot; rocky = Math.max(0, rocky / soft); const fr = sys.f > 6 ? 2 : 1, f = fbm(x * 9 * fr, y * 9 * fr, z * 9 * fr), E = eroded(x, y, z), up = Math.min(1, rocky * 1.45) ** 1.35;
      return { h: (h + (f - .47) * .16 + up * (E * 1.75 - .2) + (h > .03 ? (E - .4) * .16 * Math.min(1, h * 8) : 0)) * hs, i: bi, ni, mix: .5 * Math.max(0, 1 - (best - next) * sys.f * 9), rocky: up, a, b, c };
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
    const geo = (P, I, C, n = 3) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); if (C) g.setAttribute('color', new T.Float32BufferAttribute(C, n)); if (I) g.setIndex(I); return g; };
    const noiseMat = (m, body, key) => { m.onBeforeCompile = s => { Object.assign(s.uniforms, uni); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP;uniform float uT;uniform vec3 uSun;${NOISE}`).replace('#include <color_fragment>', '#include <color_fragment>\n' + body); }; m.customProgramCacheKey = () => key; return m; };
    // Land and sea share one frame: where am I, whose is it, what grows here; then lines and light on top.
    Object.assign(uni, { uDeep: { value: col('#0d3566') }, uShal: { value: col('#59d8c4') }, uCold: { value: 9 }, uHs: { value: 1 } });
    const surface = (m, [body, bump, end], key) => { m.onBeforeCompile = s => {
      Object.assign(s.uniforms, uni); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aq;attribute float ai,ah,ar;varying vec3 vP,vQ,vNo;varying float vH,vRk;flat varying float vI;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;vQ=aq;vI=ai;vH=ah;vRk=ar;vNo=normal;');
      s.fragmentShader = '#define PROV\n' + (high ? '' : '#define LOW\n') + s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP,vNo;varying float vH,vRk;uniform float uT,uCold,uHs;uniform vec3 uDeep,uShal;${NOISE}${PROV}`).replace('#include <color_fragment>', '#include <color_fragment>\nPv pv=prov();vec3 up=normalize(vP),no=normalize(vNo),tw=max(pow(abs(no),vec3(5.))-.035,0.);tw/=tw.x+tw.y+tw.z;float shade=1.-.34*smoothstep(.42,.72,tri(vP*.045+uT*vec3(.0012,.0004,-.001),tw).a+.3*(tri(vP*.2+uT*.002,tw).a-.5))*(1.-uK);float ride=0.,gloss=0.,spark=0.;' + body)
        .replace('#include <normal_fragment_maps>', bump).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.16,gloss);').replace('#include <emissivemap_fragment>', end[0]).replace('#include <opaque_fragment>', end[1] + '\n#include <opaque_fragment>');
    }; return m; };
    const GLOWS = 'float dk=smoothstep(.12,-.25,dot(up,uSun))*uNight;';
    const GROUND = [`
      vec4 d1=tri(vP*.42,tw),d2=tri(vP*1.9,tw),d3=tri(vP*.09,tw);float hh=vH,flatn=dot(no,up),land=smoothstep(.0,.03,hh);vec3 base=diffuseColor.rgb,rough=vec3(0.);
      vec3 uw=max(pow(abs(up),vec3(4.)),0.);uw/=uw.x+uw.y+uw.z;uw*=step(.02,uw);uw/=uw.x+uw.y+uw.z;vec3 ep=up*${R * ESC};vec4 er=tex3(uE,ep,uw);
      vec3 carve=sl3(uE,ep,uw,.85)*(10.*uHs*(vRk*1.75+.16*land));rough+=carve;float steep=1.-flatn+length(carve)*.42,sunny=.5+.5*dot(normalize(no-carve),uSun);
      base=mix(vec3(dot(base,vec3(.3,.5,.2))),base,.9)*(.3+.56*d1.b+.46*d2.b);base=mix(base,base*vec3(1.22,1.05,.62),smoothstep(.6,.82,d3.a)*.5);base=mix(base,base*vec3(.6,.84,.58),smoothstep(.5,.3,d3.a)*.75);base*=mix(1.,.72+.5*smoothstep(.3,.75,er.b),.8);base*=.8+.4*d2.g+.25*(d2.a-.5);
      float ice=smoothstep(uCold-.1,uCold+.06,abs(up.y)+(d3.a-.5)*.16),wild=step(uCold,2.);
      float rock=max(smoothstep(.16,.46,steep+(d1.b-.5)*.22),smoothstep(.34,.7,vRk)*smoothstep(.28,.62,hh/uHs+(d2.b-.5)*.3));vec3 stone=mix(vec3(.085,.075,.07),vec3(.34,.3,.265),clamp(d2.b*.55+er.b*.5+d1.b*.2-.12,0.,1.));stone=mix(stone,vec3(.4,.33,.25)*(.6+.6*d2.b),smoothstep(.55,.95,er.a)*.5);stone*=.88+.18*sin(hh*46.+d1.b*11.+d3.b*7.);base=mix(base,stone,rock*smoothstep(.02,.09,hh));
      float snow=smoothstep(.62,.86,hh/uHs*.72+er.b*.22+(d2.b-.5)*.18-er.a*.06+ice*.6)*smoothstep(.78,.42,steep)*wild*max(smoothstep(.25,.6,vRk),ice);base=mix(base,vec3(.82,.87,.95)*(.84+.22*d2.b),max(snow,ice*smoothstep(.0,.03,hh)*smoothstep(.7,.35,steep)));
      float farm=max(0.,pv.use.x)*smoothstep(.03,.14,pv.edge+(d1.b-.5)*.12)*(1.-rock)*smoothstep(.02,.05,hh);
      float town=pv.use.y>0.?smoothstep(.12+.1*pv.use.y,.03+.06*pv.use.y,pv.mid+(d1.b-.5)*.22):0.,rw=.012+.0035*pv.use.z,rd=(1.-smoothstep(rw,rw+uPx+.006,pv.road))*land,bank=(1.-smoothstep(.0,.07,pv.river))*land*(1.-vRk),hedge=0.;
      if(farm>.01){vec2 u=tw.x>tw.y&&tw.x>tw.z?vP.yz:tw.y>tw.z?vP.zx:vP.xy;u=u*5.2+(d3.ba-.5)*2.6;vec2 c=floor(u),f=fract(u);float r=h3(vec3(c,3.)),g=h3(vec3(c,9.)),n=1.+floor(g*3.);f=r>.5?vec2(fract(f.x*n),f.y):vec2(f.x,fract(f.y*n));r=h3(vec3(c+f.xy*0.+floor(r>.5?vec2(fract(u.x)*n,0.):vec2(0.,fract(u.y)*n))*.37,5.));vec2 a=vec2(cos(g*6.3),sin(g*6.3));vec3 crop=r<.2?vec3(.4,.31,.12):r<.46?vec3(.13,.21,.05):r<.68?vec3(.24,.28,.075):r<.8?vec3(.19,.13,.075):vec3(.18,.26,.075);float row=sin(dot(u,a)*46.);crop*=.84+.26*smoothstep(-.4,.4,row)*smoothstep(.12,.02,uPx);hedge=smoothstep(.055,.02,min(min(f.x,1.-f.x)/n,min(f.y,1.-f.y)));base=mix(base,crop*(.7+.6*d2.b),farm*.86);hedge*=farm*smoothstep(.35,.6,d2.b+.2);}
      // Woods: whole forests on forest land, copses elsewhere, hedgerows round the fields. Each tree top is lit on its own.
      float lush=smoothstep(.08,.2,base.g-base.r*.55+.06)*wild,wood=max(pv.use.x<-.5?smoothstep(.0,.1,pv.edge+(d1.b-.5)*.2):0.,smoothstep(.5,.6,d3.a+(d1.b-.5)*.34+vRk*.05)*lush*.95*(1.-farm));wood=max(wood,bank*.7*lush*step(.48,d1.a));wood=max(wood*(1.-farm),hedge);wood*=(1.-smoothstep(.35,.75,rock+snow*.7))*(1.-smoothstep(.1,.5,town))*(1.-rd)*smoothstep(.03,.07,hh)*step(.03,pv.river);
      if(wood>.02||lush>.05){vec4 cn=tex3(uC,vP*.95,tw);float lone=smoothstep(.74,.8,cn.a+(d3.a-.5)*.25)*smoothstep(.22,.4,cn.b)*lush*(1.-farm)*(1.-town)*(1.-rd)*(1.-rock)*smoothstep(.02,.05,hh);lone=smoothstep(.3,.5,lone);float in1=max(smoothstep(.5,.62,wood*.75+cn.b*.3),lone);vec3 leaf=mix(vec3(.028,.062,.02),mix(vec3(.075,.125,.028),vec3(.13,.14,.035),step(.8,cn.a)),cn.a);leaf=mix(leaf,vec3(.028,.058,.042)*(.8+.7*cn.a),smoothstep(.45,.62,abs(up.y)+d3.a*.15));leaf=mix(leaf,vec3(.6,.66,.7),ice*.55*cn.b);leaf*=.22+1.25*cn.b;base=mix(base*(1.-.35*smoothstep(.2,.6,wood)),leaf,in1);rough=mix(rough,rough*.6+sl3(uC,vP*.95,tw,0.)*3.1,in1);}
      if(town>.01){vec2 u=(tw.x>tw.y&&tw.x>tw.z?vP.yz:tw.y>tw.z?vP.zx:vP.xy)*17.;u+=sin(u.yx*.7)*.35;vec2 f=abs(fract(u)-.5);float st=smoothstep(.36,.43,max(f.x,f.y)),bl=h3(vec3(floor(u),2.));vec3 lot=pv.use.z>1.5?mix(vec3(.12,.125,.14),vec3(.27,.26,.25),bl):mix(vec3(.2,.13,.08),vec3(.31,.23,.15),bl);if(bl>.84)lot=vec3(.07,.13,.04);lot=mix(lot,pv.use.z>1.5?vec3(.045,.045,.055):vec3(.34,.26,.17),st);base=mix(base,lot*(.7+.6*d2.b),town*.92);rough*=1.-town*.7;}
      base=mix(base,pv.use.z>1.5?vec3(.06,.06,.07):vec3(.33,.245,.15),rd*.85);
      base=mix(base,vec3(.09,.16,.05),bank*.5*step(ice,.5));gloss=(1.-smoothstep(-uPx*.5,uPx+.004,pv.river+vRk*.03))*land;base=mix(base,mix(uShal*.35,uDeep*1.4,.5),gloss*.96);rough*=1.-gloss;
      float shore=smoothstep(.034,.01,hh+(d1.b-.5)*.022)*(1.-rock);base=mix(base,mix(vec3(.62,.5,.33),base,.25)*(.75+.4*d2.b),shore*step(uCold,2.)*.8);base*=1.-.42*smoothstep(.03,.0,hh);
      vec4 wa=wash(pv,d1.b-.5);diffuseColor.rgb=mix(base,wa.rgb*(.4+.95*dot(base,vec3(.45))),wa.a*land)*shade;ride=land;`,
      `rough+=slope(vP*1.9,tw)*mix(.55,1.3,rock)*(1.-gloss);\n#ifndef LOW\nrough+=(slope(vP*.42,tw)*.6+slope(vP*7.3,tw)*mix(.35,.8,rock))*(1.-gloss);\n#endif\nnormal=normalize(normal-mat3(viewMatrix)*rough*(1.-.4*wa.a));`,
      [GLOWS + `if(pv.use.y>0.){vec3 lc=floor(vP*44.);float on=step(.52,h3(lc))*(.5+.5*h3(lc+3.));float near=smoothstep(.12+.13*pv.use.y,.0,pv.mid);spark=on*near*dk*land;totalEmissiveRadiance+=(pv.use.z>2.5?vec3(.5,.9,1.3):vec3(1.5,.82,.32))*spark*1.8;}if(pv.use.z>1.5)totalEmissiveRadiance+=vec3(1.2,.7,.3)*rd*dk*.5;`,
      `if(gloss>.01)outgoingLight=mix(outgoingLight,skyc(reflect(-normalize(vViewPosition),normal)),gloss*.35);vec4 ln=lines(pv);outgoingLight=mix(outgoingLight,ln.rgb*mix(1.,.55+.6*max(0.,dot(up,uSun)),uNight),ln.a*land);`]];
    const SEA = [`
      float dp=max(0.,-vH);vec4 s1=tri(vP*.3+uT*.004,tw),s3=tri(vP*.07,tw);vec3 water=mix(uShal,mix(uShal*.45,uDeep*1.7,.55),smoothstep(.01,.16,dp+(s3.a-.5)*.05));water=mix(water,uDeep*(.8+.5*s3.a),smoothstep(.12,.36,dp));
      float wv=dp+(s1.b-.5)*.05,foam=smoothstep(.055,.0,wv)*.75+smoothstep(.55,.95,sin(wv*85.+uT*1.1+s1.a*5.))*smoothstep(.15,.02,wv)*.5;water=mix(water,vec3(.8,.9,.92),clamp(foam,0.,1.)*(.4+.6*s1.b));
      float floe=smoothstep(uCold+.02,uCold+.1,abs(up.y)+(s3.a-.5)*.2)*smoothstep(.42,.5,s1.a+.12);water=mix(water,vec3(.72,.8,.88),floe);
      vec4 wa=wash(pv,s1.b-.5);diffuseColor.rgb=mix(water,wa.rgb*.6,wa.a*.45)*shade;diffuseColor.a=max(mix(.5,1.,smoothstep(.0,.12,dp)),max(foam*.8,floe));ride=1.;`,
      `vec3 rough=slope(vP*1.35-uT*vec3(.008,-.006,.004),tw)*1.4;
#ifndef LOW
rough=slope(vP*.55+uT*vec3(.006,.004,-.005),tw)+slope(vP*1.35-uT*vec3(.008,-.006,.004),tw)*.8+slope(vP*4.1+uT*.012,tw)*.5;
#endif
normal=normalize(normal-mat3(viewMatrix)*rough*.3);roughnessFactor=mix(.3,.85,max(floe,foam*.7));`,
      ['', `{vec3 vv=normalize(vViewPosition),wn2=normalize(mix(normalize((viewMatrix*vec4(up,0.)).xyz),normal,.55));float nv=clamp(dot(vv,wn2),0.,1.),fr=.03+.97*pow(1.-nv,5.);outgoingLight=mix(outgoingLight,skyc(reflect(-vv,wn2)),clamp(fr*1.25,0.,1.)*(1.-foam*.6)*(1.-floe));}outgoingLight-=reflectedLight.directSpecular*.86;{vec3 sv=normalize((viewMatrix*vec4(uSun,0.)).xyz+normalize(vViewPosition));outgoingLight+=vec3(1.,.9,.72)*pow(max(0.,dot(sv,normal)),260.)*.42*step(0.,dot(up,uSun));}vec4 ln=lines(pv);outgoingLight=mix(outgoingLight,ln.rgb*mix(1.,.55+.6*max(0.,dot(up,uSun)),uNight),ln.a*.92);diffuseColor.a=max(diffuseColor.a,ln.a);`]];
    const shell = (r, side, extra, vs, fs) => new T.Mesh(new T.SphereGeometry(r, 72, 54), new T.ShaderMaterial({ transparent: true, depthWrite: false, side, ...extra, vertexShader: `${BEND}varying vec3 n,w,m;void main(){n=normalize(position);w=bend(position);m=bendN(position,n);${vs}gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`, fragmentShader: `varying float vTh;uniform float uK;varying vec3 n,w,m;uniform vec3 uSun;${fs}` }));
    const haze = (r, side, front) => shell(r, side, { blending: T.AdditiveBlending, uniforms: { ...uni, c: { value: col('#7fc4ff') } } }, '', `uniform vec3 c;void main(){${CUT}vec3 v=normalize(cameraPosition-w);float f=dot(normalize(m),v);float s=smoothstep(-.35,.55,dot(n,uSun));${front ? 'float a=pow(1.-clamp(f,0.,1.),3.2)*.75;' : 'float a=pow(clamp(-f*2.6,0.,1.),2.6)*1.5*uK*uK*uK*uK;'}s=mix(.8,s,uK);vec3 k=mix(vec3(1.,.42,.2),c,smoothstep(0.,.5,s));gl_FragColor=vec4(k*a*(s*.95+.03),1.);}`);
    const airIn = haze(R * 1.022, T.FrontSide, true), airOut = haze(R * 1.13, T.BackSide, false);
    const clouds = shell(R * 1.075, T.FrontSide, { uniforms: { ...uni, cv: { value: 1 } } }, '', `uniform float uT,uFade,cv;${NOISE}void main(){${CUT}vec3 p=n*2.6+vec3(uT*.006,0.,uT*.004);float q=fbm(p+fbm(p*1.6)*1.3)+.22*(fbm(p*6.+fbm(p*9.))-.5);float a=smoothstep(.52,.72,q)*uFade*cv;if(a<.01)discard;float s=smoothstep(-.2,.5,dot(n,uSun));float e=smoothstep(.5,.9,fbm(p+uSun*.06+fbm(p*1.6)*1.3));gl_FragColor=vec4(mix(vec3(.05,.06,.1),mix(vec3(1.,.93,.86),vec3(.62,.66,.78),e),s)*1.05,a*.7);}`); clouds.renderOrder = 8;
    airIn.material.depthTest = false; scene.add(airOut, airIn, clouds); airIn.renderOrder = 7;
    // Mist hides what nobody has walked yet; a thinner veil lies on land that is only remembered.
    const mistMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...uni }, vertexShader: `${BEND}attribute vec2 m;varying vec2 v;varying vec3 n;void main(){v=m;n=normalize(position);gl_Position=projectionMatrix*viewMatrix*vec4(bend(position*(1.+.05*smoothstep(.3,.95,m.x))),1.);}`, fragmentShader: `varying float vTh;uniform float uK,uT;uniform vec3 uSun;varying vec2 v;varying vec3 n;${NOISE}
      void main(){${CUT}if(v.x+v.y<.02)discard;float q=fbm(n*7.+vec3(uT*.012,0.,uT*.009)+fbm(n*4.-uT*.006)*1.2),a=smoothstep(.34,.66,v.x+(q-.5)*.6*smoothstep(0.,.3,v.x)*smoothstep(1.,.6,v.x)+(v.x>0.&&v.x<1.?(fbm(n*30.+uT*.02)-.47)*.35*smoothstep(0.,.2,v.x)*smoothstep(1.,.7,v.x):0.));float s=mix(.75,smoothstep(-.3,.6,dot(n,uSun)),uK);
      vec3 c=mix(vec3(.045,.035,.075),vec3(.34,.29,.4),pow(smoothstep(.28,.78,q+.3*(fbm(n*26.+uT*.02)-.5)),1.4))*(.2+.8*s);c+=vec3(.5,.36,.42)*pow(smoothstep(.62,.3,v.x),2.)*.25*s;gl_FragColor=vec4(mix(vec3(.04,.025,.06),c,a),max(a*.985,smoothstep(.2,.8,v.y)*.42));}` });

    function setup() {
      scene.add(nebula('#120a1e', '#5a2342', '#1f5f78', 3)); star = flare('#ffe6c4', 210); sunny = new T.Mesh(new T.SphereGeometry(9, 32, 16), new T.MeshBasicMaterial({ color: col('#ffe9c9').multiplyScalar(6) })); scene.add(star, sunny); sparks = new Sparks(scene, 3600, true);
      const hx = kit([['cyl', 0, 0, 0, 1, .04, 1, '#c9a86a'], ['cyl', 0, .03, 0, .8, .02, .8, '#ffcf87', G]]), plain = new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .4, emissive: '#5a4326' }); dyson = new T.InstancedMesh(model('panel') || hx, model('panel') ? kitMat : plain, 1500); dyson.frustumCulled = false; dyson.count = 0; scene.add(dyson);
      const seg = kit([['box', 0, 0, 0, 1.2, .12, .5, hull], ['box', 0, .1, 0, 1, .1, .2, '#888', TT], ['box', 0, -.07, 0, .9, .02, .36, GLASS, G]]); ring = new T.InstancedMesh(model('seg') || seg, model('seg') ? kitMat : plain, 72); ring.count = 0; ring.frustumCulled = false; scene.add(ring); ring.setColorAt(0, col('#fff')); dyson.setColorAt(0, col('#fff'));
      uni.uD.value = detail(); uni.uE.value = erode(); uni.uC.value = canopy();
    }
    function build(np) {
      p = np; sys = world.sys[p]; S = sphere(sys.f); hs = Math.min(1, (4 / sys.f) ** .55); last_ = 0; { const q = Math.sqrt(12.566 / S.pts.length) * .24; K = S.pts.map((c, i) => V(c[0] + (hash(i, 1, 5) - .5) * 2 * q, c[1] + (hash(i, 2, 5) - .5) * 2 * q, c[2] + (hash(i, 3, 5) - .5) * 2 * q).normalize()); D = K.map(unwarp); } armyPos.clear(); recs = []; camps.length = 0; eyes = new Uint8Array(S.pts.length); late = 9; lod = {}; hot = [];
      for (const m of [ground, sea, mist]) if (m) { scene.remove(m); m.geometry.dispose(); m.material !== mistMat && m.material.dispose(); }
      const B = BIOMES[sys.b], big = sys.f > 6, n = big ? (touch ? 96 : 156) : sys.f > 2 ? (touch ? 62 : 84) : (touch ? 44 : 60), { P, I } = icoMesh(n), C = new Float32Array(P.length), cs = B.c.map(col), snow = col(sys.b === 3 ? '#6b4a44' : '#f1f4f8'), sand = col(sys.b === 3 ? '#3a2422' : '#d8c08c'), rockc = col('#7c7068'), dry = col('#a39a4c'), steppe = col('#6a7f36'), lush = col('#50762f'), c = new T.Color(), cold = sys.b !== 3 && sys.b !== 1, Q = new Float32Array(P.length), I0 = new Float32Array(P.length / 3), H0 = new Float32Array(P.length / 3), RK = new Float32Array(P.length / 3), SP = new Float32Array(P.length);
      for (let i = 0; i < P.length; i += 3) {
        const x = P[i], y = P[i + 1], z = P[i + 2], w = weigh(x, y, z), t = sys.tiles[w.i].t, H = w.h / hs, la = Math.abs(y); Q[i] = w.a; Q[i + 1] = w.b; Q[i + 2] = w.c; I0[i / 3] = w.i; H0[i / 3] = w.h; RK[i / 3] = w.rocky; SP[i] = x * R; SP[i + 1] = y * R; SP[i + 2] = z * R; c.copy(cs[t]); if (t && sys.tiles[w.ni].t) c.lerp(cs[sys.tiles[w.ni].t], w.mix);
        if (sys.b === 0 && (t === 3 || t === 7 || t === 5) && la > .3) c.lerp(steppe, Math.min(.75, (la - .3) * 4)); if (sys.b === 0 && (t === 1 || t === 6)) { const wet = fbm(x * 3 + 40, y * 3, z * 3); const w2 = wet - .36 - (la > .14 && la < .4 ? .04 : 0); c.lerp(w2 > 0 ? lush : dry, Math.min(w2 > 0 ? .85 : .5, .25 + Math.abs(w2) * 4)); }
        if (t === 0) c.copy(sand).multiplyScalar(.55 + Math.max(-.4, H) * .8);
        if (w.rocky > .35) c.lerp(rockc, Math.min(1, (w.rocky - .35) * 1.6)); const line = 1.02 + (fbm(x * 30, y * 30, z * 30) - .47) * .7 - (la > .6 ? (la - .6) * 2.4 : 0); if (H > line) c.lerp(snow, Math.min(1, (H - line) * 4));
        if (cold && la > .82) c.lerp(snow, Math.min(1, (la + (fbm(x * 9, y * 9, z * 9) - .47) * .12 - .86) * 14 > 0 ? (la - .82) * 9 : 0));
        C[i] = c.r; C[i + 1] = c.g; C[i + 2] = c.b; const r = R + (t === 0 && cold && la > .93 ? Math.max(w.h, .03) : w.h); P[i] = x * r; P[i + 1] = y * r; P[i + 2] = z * r;
      }
      let g = geo(P, I, C); g.computeVertexNormals(); if (sys.b !== 3) { const GI = []; for (let i = 0; i < I.length; i += 3) if (Math.max(H0[I[i]], H0[I[i + 1]], H0[I[i + 2]]) > -.125) GI.push(I[i], I[i + 1], I[i + 2]); g.setIndex(GI); } const dress = g => { g.setAttribute('aq', new T.BufferAttribute(Q, 3)); g.setAttribute('ai', new T.BufferAttribute(I0, 1)); g.setAttribute('ah', new T.BufferAttribute(H0, 1)); g.setAttribute('ar', new T.BufferAttribute(RK, 1)); return g; };
      ground = new T.Mesh(dress(g), bendy(surface(new T.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), GROUND, 'ground'), 'ground')); ground.receiveShadow = ground.castShadow = true; ground.customDepthMaterial = bentDepth;
      const lava = sys.b === 3, c0 = col(B.c[0]); uni.uDeep.value.copy(c0).multiplyScalar(.42); uni.uShal.value.copy(c0).lerp(col(sys.b === 0 || sys.b === 5 ? '#59d8c4' : B.c[0]), .55).multiplyScalar(1.15); uni.uHs.value = hs; uni.uCold.value = cold && sys.b !== 5 ? sys.b === 2 ? .45 : .86 : 9;
      const mat = lava ? noiseMat(new T.MeshStandardMaterial({ color: c0, roughness: .9 }), 'float lv=fbm(vP*1.6+uT*.03);diffuseColor.rgb*=.4;', 'lava') : surface(new T.MeshStandardMaterial({ color: '#fff', roughness: .32, transparent: true }), SEA, 'sea');
      if (lava) { const o = mat.onBeforeCompile; mat.onBeforeCompile = s => { o(s); s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vec3(3.,.55,.08)*smoothstep(.42,.72,lv);'); }; }
      const SI = []; for (let i = 0; i < I.length; i += 3) if (Math.min(H0[I[i]], H0[I[i + 1]], H0[I[i + 2]]) < .06 * hs) SI.push(I[i], I[i + 1], I[i + 2]); const sg = dress(geo(SP, SI)); sg.setAttribute('normal', new T.Float32BufferAttribute(SP.map(v => v / R), 3)); sea = new T.Mesh(sg, bendy(mat, lava ? 'lava' : 'sea')); sea.receiveShadow = true; sea.renderOrder = 1; tops = D.map(d => heightAt(d.x, d.y, d.z)); layout();
      const mg = icoMesh(big ? (touch ? 46 : 70) : 26), mo = []; for (let i = 0; i < mg.P.length; i += 3) { mo.push(tileOf(V(mg.P[i], mg.P[i + 1], mg.P[i + 2]))); for (let k = 0; k < 3; k++) mg.P[i + k] *= R + .42 * hs + .1; } g = geo(mg.P, mg.I); g.setAttribute('m', new T.BufferAttribute(new Float32Array(mo.length * 2), 2)); mist = new T.Mesh(g, mistMat); mist.own = mo; mist.key = ''; mist.renderOrder = 6; mist.frustumCulled = false; for (const m of [ground, sea]) m.frustumCulled = false;
      scene.add(ground, sea, mist); airIn.material.uniforms.c.value.set(B.sky); uni.uSky.value.set(B.sky); uni.uAir.value = sys.b === 6 ? 0 : 1; airOut.material.uniforms.c.value.set(B.sky); clouds.material.uniforms.cv.value = [.9, .35, .9, .8, 1, 1, .15][sys.b]; orbitRock();
    }
    // Rivers run from the mountains to the sea, one territory at a time, and join when they meet. Then everything fixed goes into the texture.
    const BLOCKS = 7, cell = (b, i) => ((b * uni.uRB.value + (i >> 7)) * 128 + (i & 127)) * 4;
    function layout() {
      const n = D.length, far = Array(n).fill(-1), q = [], r = seeded(p * 131 + 7), mask = Array(n).fill(0), size = Array(n).fill(0); sys.tiles.forEach((t, i) => { if (!t.t) { far[i] = 0; q.push(i); } }); for (const i of q) for (const j of S.nb[i]) if (far[j] < 0) { far[j] = far[i] + 1; q.push(j); }
      if (sys.b !== 3 && sys.b !== 6) sys.tiles.forEach((t, i) => { if (t.t !== 2 || far[i] < 2 || size[i] || r() > .3) return; let a = i; for (let k = 0; k < 14 && sys.tiles[a].t; k++) { const l = S.nb[a].filter(j => far[j] < far[a]), b = l[r() * l.length | 0]; if (b === undefined) break; const met = size[b] > 0; mask[a] |= 1 << S.nb[a].indexOf(b); mask[b] |= 1 << S.nb[b].indexOf(a); size[b] = Math.min(6, size[b] + size[a] + .7); if (!size[a]) size[a] = .4; a = b; if (met && size[b] > 5) break; } });
      const rb = uni.uRB.value = Math.ceil(n / 128), A = new Float32Array(128 * rb * BLOCKS * 4), e = Math.sqrt(12.566 / n) * .34; wet = K.map((d, i) => { const b = V(d.x + (hash(i, 4, 9) - .5) * 2 * e, d.y + (hash(i, 5, 9) - .5) * 2 * e, d.z + (hash(i, 6, 9) - .5) * 2 * e).normalize(); return { m: mask[i], s: size[i], b }; });
      K.forEach((d, i) => { const l = S.nb[i]; A.set([d.x, d.y, d.z, -1], cell(0, i)); A.set([0, 1, 2, 3].map(k => l[k] ?? -1), cell(3, i)); A.set([l[4] ?? -1, l[5] ?? -1, mask[i], size[i]], cell(4, i)); const b = wet[i].b; A.set([b.x, b.y, b.z, 0], cell(6, i)); });
      if (PT) PT.dispose(); PT = new T.DataTexture(A, 128, rb * BLOCKS, T.RGBAFormat, T.FloatType); PT.needsUpdate = true; PT.key = ''; uni.uPT.value = PT;
    }
    const damp = (i, d) => { if (!wet[i].m) return false; const w = V(...warp(d.x, d.y, d.z)).normalize(), a = wet[i].b; return S.nb[i].some((j, k) => { if (!(wet[i].m >> k & 1)) return false; const e = wet[j].b.clone().sub(a), v = w.clone().sub(a); return v.addScaledVector(e, -Math.min(1, Math.max(0, v.dot(e) / e.lengthSq()))).length() * R < .05 + .006 * wet[i].s; }); };
    function orbitRock() { if (rock) { scene.remove(rock); rock.geometry.dispose(); } const r = seeded(p * 77 + 5); const { P, I } = icoMesh(16), s = 1.3 + r() * 1.5; for (let i = 0; i < P.length; i += 3) { const k = s * (1 + (fbm(P[i] * 3 + p, P[i + 1] * 3, P[i + 2] * 3) - .5) * .22); P[i] *= k; P[i + 1] *= k; P[i + 2] *= k; } const g = geo(P, I); g.computeVertexNormals(); rock = new T.Mesh(g, noiseMat(new T.MeshStandardMaterial({ color: ['#a9a3a0', '#b58d72', '#8fa3b0'][p % 3], roughness: 1 }), 'diffuseColor.rgb*=.5+fbm(vP*4.);', 'rock')); const a = r() * 6.28; rock.position.set(Math.cos(a) * 34, 6 + r() * 9, Math.sin(a) * 34); scene.add(rock); }
    // Places a kit on the ground at direction d, turned by ang, scaled by s.
    function stand(d, r, ang, s, m = tmp) { const u = V(d.x, d.y, d.z).normalize(), e = V().crossVectors(Math.abs(u.y) > .95 ? V(1, 0, 0) : UP, u).normalize(), n = V().crossVectors(u, e), f = e.clone().multiplyScalar(Math.cos(ang)).addScaledVector(n, Math.sin(ang)), g = V().crossVectors(f, u); orient.makeBasis(f, u, g); m.copy(orient).scale(S3.setScalar(s)); m.setPosition(u.multiplyScalar(r)); return m; }
    const spot = (i, r, k, l = .74, of = 26) => { // k-th golden-angle spot within a territory
      let d; for (let n = 0; n < 4; n++) { const c = K[i].clone(), e = K[S.nb[i][0]].clone().sub(c).multiplyScalar(.6), size = e.length(), n = V().crossVectors(c, e).normalize().multiplyScalar(size), a = k * 2.39996 + r * 6.28, s = Math.sqrt((k + .6) / of) * l; d = unwarp(c.addScaledVector(e, Math.cos(a) * s).addScaledVector(n, Math.sin(a) * s).normalize()); if (tileOf(d) === i && !damp(i, d)) break; l *= .72; } return d;
    };
    const DECOR = { // what an element leaves on the ground
      fire: [9, () => kit([['cone', 0, .4, 0, .4, .9, .4, '#ff8a2c', { glow: 1.6 }], ['cone', .25, .25, .1, .28, .6, .28, '#ffd25c', { glow: 1.6 }], ['cyl', 0, .03, 0, .9, .05, .9, '#2a1a16']])],
      frost: [11, () => kit([['oct', 0, .35, 0, .28, .9, .28, '#dff6ff', { glow: .25 }], ['oct', .3, .2, .1, .2, .5, .2, '#bfe6ff', { glow: .25, rz: .4 }], ['cyl', 0, .02, 0, 1.3, .03, 1.3, '#eefaff']])],
      bloom: [14, () => kit([['cyl', 0, .15, 0, .05, .3, .05, '#4c8a3a'], ['sph', 0, .36, 0, .34, .2, .34, '#ff9fd0', { glow: .35 }], ['sph', .35, .14, .2, .26, .18, .26, '#ffe08a', { glow: .3 }], ['sph', -.3, .12, .25, .24, .16, .24, '#c9a0ff', { glow: .3 }]])],
      rot: [12, () => kit([['cyl', 0, .2, 0, .1, .4, .1, '#6b6a3a'], ['sph', 0, .42, 0, .5, .22, .5, '#a8b03c', { glow: .2 }], ['cyl', .4, .02, .2, .8, .04, .6, '#4a4a26']])],
      shade: [8, () => kit([['box', 0, .4, 0, .22, .9, .12, '#3a2f4a', { rz: .1 }], ['box', .4, .28, .2, .2, .6, .1, '#4a3d60', { rz: -.2 }], ['sph', .15, .95, .1, .14, .2, .14, '#b28dff', { glow: 1.6 }]])],
      rain: [4, () => kit([['cyl', 0, .012, 0, 1.4, .02, 1, '#7fb6e6']])],
      storm: [5, () => kit([['cyl', 0, .15, 0, .1, .3, .1, '#3a2a22'], ['cyl', 0, .015, 0, 1.1, .02, 1.1, '#5b5470']])],
    };
    function grow(i) { // everything that stands on one territory, kept until something about it changes
      const out = [], t = sys.tiles[i]; if (!eyes[i]) return out;
      const u = 3.6 / sys.f * .3 * (sys.f < 3 ? .8 : 1), r = seeded(i * 7919 + p * 104729 + 11), civ = world.civs[t.o], c = col(tone(t.o)), e = civ ? era(civ.age) : t.o === NATIVE ? Math.min(2, era(Math.max(0, ...world.civs.map(c => c.age)))) : 0;
      const put = (k, g, d, s, a, level = 0, sink = 0) => { const y = heightAt(d.x, d.y, d.z); if (sink !== null && y < .03 && t.t) return; out.push([k, g, stand(d, R + y, a, s, new T.Matrix4()), c, level]); };
      if (t.b || t.o === NATIVE) {
        const base = spot(i, r(), 0), key = t.b === 'work' ? (t.t === 0 ? 'pier' : TERR[t.t].y.fo ? 'field' : 'rig') : t.b || 'camp', n = key === 'field' ? 3 : key === 'pier' || key === 'rig' ? 2 : 1, ee = ['market', 'shop', 'school', 'temple', 'fort'].includes(key) ? e : 0;
        if (!t.t && key !== 'pier') put('deck' + (e > 1 ? 1 : 0), () => kit(e > 1 ? [['cyl', 0, .02, 0, 3.4, .12, 3.4, '#59636f'], ['torus', 0, .09, 0, 3.3, 3.3, 3.3, '#c9d4df', { rx: Math.PI / 2 }], ...[-1, 1].flatMap(x => [-1, 1].map(z => ['cyl', x, -.3, z, .24, .7, .24, DARK]))] : [['box', 0, .02, 0, 3, .1, 2.4, WOOD], ['box', 1.9, 0, 0, 1, .06, .3, '#5f4330']]), base, u * .62, r() * 6, 0, null);
        for (let k = 0; k < n; k++) put(key + ee, () => kit(HALL[key](ee)), n > 1 ? spot(i, .13, 7 + k * 5) : base, u * (t.t ? n > 1 ? .7 : 1.05 : n > 1 ? .6 : .72), r() * 6.28, n > 1 ? 1 : 0, null);
      }
      if (t.t && (t.o >= 0 || t.mi !== undefined)) { // a town: tight at the heart, looser outside, all on one street plan
        const cap = civ && civ.home === p && civ.cap === i, L = t.l + (cap ? 1 : 0), n = [16, 36, 72, 116, 160][L], turn_ = r() * 6.28, rad = .2 + L * .13; for (let k = 0; k < n; k++) { const v = r() * 6 | 0, q = k / n, s = u * (.27 + r() * .14) * (e > 1 ? 1.6 - q * .95 : 1.15 - q * .3); put(`h${e}${v}`, () => kit(HOUSES[e][v % 4]), spot(i, .37, k + 1, rad, n), s, turn_ + (r() * 4 | 0) * 1.5708, k < 3 ? 0 : k < n * .4 ? 1 : 2, 0); }
      }
      const wood = t.t === 6 ? 110 - t.l * 22 : t.t === 1 ? 9 - t.l * 2 : t.t === 2 ? 14 : 0;
      if (wood > 0 && sys.b !== 3 && sys.b !== 6) { const la = Math.abs(D[i].y), palm = sys.b === 5 || (sys.b === 0 && la < .22), snowy = la > .72 || sys.b === 2; for (let k = 0; k < wood; k++) { const pine = snowy || t.t === 2 || r() < (la - .3) * 1.6, a = r() * 6.28, d = spot(i, .8, k, t.t === 6 ? .98 : .85, wood); if (t.l && tileOf(d) !== i) continue; put(palm ? 'palm' : snowy ? 'pine' : pine ? 'fir' : 'tree' + (k % 2), () => kit(palm ? [['cyl', 0, .4, 0, .08, .8, .08, WOOD], ['leaf', 0, .86, 0, 1, .3, 1, '#2c6e33'], ['leaf', .06, 1, .04, .6, .26, .6, '#4c9440']] : snowy ? [['leaf', 0, .5, 0, .62, .9, .62, '#41604f'], ['leaf', 0, .95, 0, .42, .7, .42, '#c3d2d8']] : pine ? [['leaf', 0, .5, 0, .62, .9, .62, '#22492c'], ['leaf', 0, .98, 0, .42, .75, .42, '#2f5f37']] : k % 2 ? [['blob', 0, .42, 0, .72, .8, .72, '#3c6d2c'], ['blob', .2, .62, .12, .5, .5, .5, '#55873a']] : [['blob', 0, .45, 0, .8, .7, .8, '#2f5f2a'], ['blob', -.18, .66, .1, .48, .46, .48, '#4a7a33']]), d, u * (.42 + r() * .34), a, k < wood * .2 ? 1 : 2, 0); } }
      if (t.t === 4) for (let k = 0; k < 9; k++) put('gem', () => kit([['oct', 0, .5, 0, .4, 1.5, .4, '#9feaf5', { glow: .45, rz: .15 }], ['oct', .25, .3, .1, .26, .9, .26, '#c4b3ff', { glow: .45, rz: -.3 }]]), spot(i, .55, k + 2), u * (.6 + r()), r() * 6, k < 4 ? 1 : 2);
      if (t.t === 5) for (let k = 0; k < 6; k++) put('ruin', () => kit([['cyl', 0, .4, 0, .2, .8, .2, '#cbbd9f'], ['cyl', .5, .22, .2, .2, .44, .2, '#cbbd9f'], ['box', .2, .05, .1, 1.1, .1, .7, '#b3a68b'], ['cyl', -.4, .1, .3, .2, .7, .2, '#cbbd9f', { rz: 1.4 }]]), spot(i, .2, k * 2 + 2), u * (.7 + r() * .5), r() * 6, k < 3 ? 1 : 2);
      if (t.ly) put('ley', () => kit([...[0, 1, 2, 3, 4].map(k => ['box', Math.cos(k * 1.257) * .8, .5, Math.sin(k * 1.257) * .8, .2, 1, .14, '#6f7890', { ry: -k * 1.257 }]), ['cyl', 0, .02, 0, 1.3, .03, 1.3, '#7fb4ff', { glow: .8 }], ['oct', 0, 1.1, 0, .3, .7, .3, '#bcd8ff', { glow: 1.6 }]]), spot(i, .7, 3), u * 1.2, r() * 6, 0, null);
      if (t.lr !== undefined && t.lr !== null) put('lair', () => kit([['cone', 0, .5, 0, 1.6, 1.2, 1.4, '#3d3440'], ['cone', .7, .35, .3, .8, .9, .7, '#4b4048'], ['sph', 0, .28, .55, .6, .6, .3, '#120a12'], ['sph', -.12, .36, .7, .09, .07, .04, '#ff5a3c', { glow: 2 }], ['sph', .12, .36, .7, .09, .07, .04, '#ff5a3c', { glow: 2 }], ...[0, 1, 2, 3].map(k => ['cone', -.8 + k * .5, .12, .95, .08, .4, .08, '#d8cfc0', { rz: k % 2 ? .5 : -.4 }])]), spot(i, .3, 1), u * 1.7, r() * 6, 0, null);
      if (t.e && DECOR[t.e] && (t.t || t.e === 'frost')) for (let k = 0; k < DECOR[t.e][0]; k++) put('e_' + t.e, DECOR[t.e][1], spot(i, .61, k + 1), u * (.7 + r() * .5), r() * 6, k < 4 ? 0 : 1, null);
      for (const c of world.civs) if (c.home === p && !c.dead && c.cap === i) c.won.forEach((w, k) => { if (w > 7 && w < 11) return; const d = spot(i, .13, 9 + k * 2, .95), m = w; if (k < 9) put('w' + m, () => kit(w < 8 ? MARVEL[w] : GREAT(PATHS[WONDERS[w].path])), d, u * .95, k, 0, null); });
      return out;
    }
    function draw() { fronts = []; sys.tiles.forEach((t, i) => { if (t.o === me && eyes[i]) S.nb[i].forEach((j, k) => { const o = sys.tiles[j].o; if (o >= 0 && world.st[me] && world.st[me][o] === WAR) fronts.push([i, k]); }); }); }
    function stock() { // hands the renderer only what can be seen from here: the closer, the more detail
      const lv = view.d < 10 ? 2 : view.d < 17 ? 1 : view.d < 25 ? 0 : -1, reach = view.k < .5 && !view.flat ? Math.min(3.2, .35 + view.d * .13) : 1.62; if (!lod.dirty && lod.lv === lv && lod.reach >= reach * .8 && lod.f && lod.f.dot(F) > 1 - .004 * Math.min(1, reach)) return;
      const fine = Math.cos((.12 + view.d * .035) * (touch ? .6 : 1)); lod = { lv, reach: reach * 1.15, f: F.clone() }; const lim = view.flat ? -1 : Math.cos(Math.min(3.14, lod.reach + .1)); for (const k in pools) if (k[0] !== '!') pools[k].begin();
      recs.forEach((q, i) => { if (D[i].dot(F) < lim) return; const near = lv > 0 && D[i].dot(F) > fine; for (const [k, g, m, c, l] of q.a) if (l <= lv) (near && (high || !CROWD.test(k)) && model(k) ? pool(k + '+', () => model(k)) : pool(k, g)).add(m, c); }); for (const k in pools) if (k[0] !== '!') pools[k].end();
    }
    // Map views: each gives a territory a colour and how strongly to lay it on.
    const heat = (k, a = '#c8402f', b = '#ffd257', c = '#58c26a') => k < .5 ? col(a).lerp(col(b), k * 2) : col(b).lerp(col(c), k * 2 - 1);
    const VIEWS = {
      land: (t, i) => t.e ? [col(ELEM[t.e].c), -.3] : t.o === -1 ? null : [col(tone(t.o)), t.o === NATIVE ? .03 : .07],
      nations: (t, i) => t.o === -1 ? null : [col(t.o === NATIVE ? hue(t.mi) : tone(t.o)), t.o === NATIVE ? .42 : .62],
      relations: (t, i) => { if (t.o < 0) return t.o === NATIVE ? [col('#b9a7b0'), .3] : null; if (t.o === me) return [col('#6fe3d2'), .6]; const s = world.st[me] ? world.st[me][t.o] : 0; return [col(world.civs[t.o].lord === me ? '#58a6ff' : ['#d8c08c', '#e0483a', '#9fd0c0', '#58c26a'][s] || '#d8c08c'), .6]; },
      supply: (t, i) => { const d = lod.sup && lod.sup.get(i); return d === undefined ? (t.o === me ? [col('#c8402f'), .6] : null) : [heat(Math.max(0, 1 - d / 9)), .6]; },
      growth: (t, i) => t.o < 0 ? null : [heat(t.l / 3), t.o === me ? .62 : .25],
      order: (t, i) => t.o < 0 ? null : [heat(1 - Math.min(1, (t.un || 0) / 100) - (t.cp ? .4 : 0) < 0 ? 0 : 1 - Math.min(1, (t.un || 0) / 100) - (t.cp ? .4 : 0)), t.o === me ? .62 : .2],
      paths: (t, i) => t.b && BUILD[t.b].path !== undefined ? [col(PATHS[BUILD[t.b].path].c), .75] : t.ly ? [col('#7fb4ff'), .6] : t.o >= 0 ? [col(world.civs[t.o].main >= 0 ? PATHS[world.civs[t.o].main].c : '#8a7f88'), .3] : null,
      elements: (t, i) => t.e ? [col(ELEM[t.e].c), .78] : t.ly ? [col('#7fb4ff'), .5] : null,
      yields: (t, i) => [col({ 0: '#3fa9d6', 1: '#e9cf5a', 2: '#b0a49a', 3: '#ff9b4a', 4: '#8ff0ff', 5: '#e3c9ff', 6: '#58a35a', 7: '#a88a70' }[t.t]), .5],
    };
    const hue = i => new T.Color().setHSL((i * .381966) % 1, .45, .6).getStyle();
    function paint() {
      const m = VIEWS[sel.map] ? sel.map : 'land', key = m + recs.map(q => q.s).join('') + (m === 'supply' ? time | 0 : m === 'order' || m === 'relations' ? time / 3 | 0 : '') + (world.st[me] || ''); if (key === PT.key) return; PT.key = key;
      if (m === 'supply' && who()) { const s = supplyMap(world, who(), p); lod.sup = s instanceof Map ? s : new Map(); }
      const A = PT.image.data, caps = new Set(world.civs.filter(c => c.home === p && !c.dead).map(c => c.cap));
      sys.tiles.forEach((t, i) => {
        const see = eyes[i], c = see ? VIEWS[m](t, i) : null, o = see ? t.o : -1, n = col(tone(o)), e = o >= 0 ? era(world.civs[o].age) : 0; A[cell(0, i) + 3] = o >= 0 ? o : o === NATIVE ? -10 - (t.mi ?? -1) : -1;
        A.set(c ? [c[0].r, c[0].g, c[0].b, c[1]] : [0, 0, 0, 0], cell(1, i)); A.set([n.r, n.g, n.b, t.l], cell(2, i)); A.set([see && t.t && t.b === 'work' && TERR[t.t].y.fo ? 1 : t.t === 6 ? -1 : 0, see && t.t ? (o >= 0 ? t.l + (caps.has(i) ? 1 : 0) : t.mi !== undefined ? .7 : 0) : 0, e, see], cell(5, i)); A[cell(6, i) + 3] = o >= 0 && t.t && (t.l > 1 || caps.has(i)) ? 1 : 0;
      }); PT.needsUpdate = true; world.civs.forEach((d, i) => { uni.uWar.value[i] = i === me ? 2 : me >= 0 && world.st[me] && world.st[me][i] === WAR ? 1 : 0; });
    }
    function look_() { // what the watching people can see now, and what they remember
      const c = who(), all = !c || c.who === null || GFX.omni, s = all ? null : sight(world, c, p); let k = ''; for (let i = 0; i < eyes.length; i++) { eyes[i] = all || s[i] ? 2 : seenTile(c, p, i) ? 1 : 0; k += eyes[i]; } if (k === mist.key) return; mist.key = k;
      const a = mist.geometry.attributes.m, A = a.array, I = mist.geometry.index.array, n = mist.own.length, s2 = new Float32Array(n * 2), cnt = new Float32Array(n); mist.own.forEach((i, v) => { A[v * 2] = eyes[i] ? 0 : 1; A[v * 2 + 1] = eyes[i] === 1 ? 1 : 0; });
      for (let q = 0; q < 4; q++) { s2.fill(0); cnt.fill(0); for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) { const x = I[t + e], y = I[t + (e + 1) % 3]; s2[x * 2] += A[y * 2]; s2[x * 2 + 1] += A[y * 2 + 1]; cnt[x]++; } for (let v = 0; v < n; v++) for (let e = 0; e < 2; e++) A[v * 2 + e] = (A[v * 2 + e] + s2[v * 2 + e] / cnt[v]) / 2; } a.needsUpdate = true;
    }
    function review() { // twice a second: compare every territory with what was last drawn
      look_(); let dirty = false; const caps = {}; for (const c of world.civs) if (c.home === p && !c.dead) caps[c.cap] = c.won.join('.'); hot = [];
      sys.tiles.forEach((t, i) => { const s = `${t.o},${t.b || ''},${t.l},${t.o >= 0 ? era(world.civs[t.o].age) : ''},${t.e || ''},${t.lr ?? ''},${eyes[i] ? 1 : 0},${caps[i] || ''};`; if (t.e && eyes[i] === 2) hot.push(i); if (!recs[i] || recs[i].s !== s) { recs[i] = { s, a: null }; dirty = true; } }); if (!dirty) return paint();
      let n = 0; const t0 = performance.now(); for (let i = 0; i < recs.length; i++) if (!recs[i].a) { if (performance.now() - t0 > (lod.f ? 9 : 4000)) { recs[i].s = ''; recs[i].a = []; n++; } else recs[i].a = grow(i); } if (n) late = 9; draw(); paint(); lod.dirty = true;
    }
    function setCursor() { const a = sel.tile ?? -1, h = sel.hover ?? -1; uni.uPick.value.set(a, h === a ? -1 : h, sel.aim ? 1 : .55, 0); uni.uPickC.value.set(sel.aim || '#ffffff'); }
    const tileTop = i => tops[i] || .02;
    // Where an army stands: beside the town, on the side facing its road.
    const camps = [], camp = i => (camps[i] ??= spot(i, .4, 9)).clone();
    const shown = a => eyes[a.at] === 2 || a.o === me || (world.st[me] && world.st[me][a.o] === ALLY);
    const BOAT = [() => kit([['box', 0, .12, 0, .34, .2, 1.1, '#8a5a3a'], ['cyl', 0, .6, 0, .05, 1, .05, WOOD], ['box', 0, .7, .05, .62, .6, .03, '#eee', TT]]), () => kit([['box', 0, .18, 0, .42, .32, 1.4, '#7a4c30'], ['box', 0, .42, .55, .4, .24, .3, WOOD], ...[-.35, .1, .5].flatMap(z => [['cyl', 0, .9, z, .05, 1.4, .05, WOOD], ['box', 0, 1, z + .05, .7, .7, .03, '#eee', TT]])]), () => kit([['box', 0, .14, 0, .4, .26, 1.8, STEEL], ['box', 0, .4, .1, .28, .3, .6, WHITE], ['box', 0, .62, .1, .2, .16, .3, '#888', TT], ['cyl', 0, .34, -.6, .08, .5, .08, DARK, { rx: 1.4 }], ['cyl', 0, .8, .3, .12, .4, .12, DARK]]), () => kit([['box', 0, .3, 0, .5, .16, 1.8, WHITE], ['sph', 0, .44, .2, .36, .3, .8, '#888', TT], ['box', 0, .18, 0, .4, .04, 1.6, CYAN, G], ['box', -.35, .24, .5, .3, .06, .6, STEEL], ['box', .35, .24, .5, .3, .06, .6, STEEL]])];
    function armies(dt) {
      const u = 3.6 / sys.f * .26, live = new Set(), gap = 3.4 / sys.f; for (const k in pools) if (k[0] === '!') pools[k].begin();
      for (const a of world.armies) {
        if (a.p !== p || !shown(a)) continue; live.add(a.id); const goal = camp(a.at); if (a.path.length && a.g) goal.lerp(camp(a.path[0]), a.g).normalize();
        let s = armyPos.get(a.id); if (!s) armyPos.set(a.id, s = { d: goal.clone(), a: 0, y: tileTop(a.at) }); const was = s.d.clone(); s.d.lerp(goal, 1 - Math.exp(-dt * 6)).normalize();
        const mv = s.d.clone().sub(was); s.moving = mv.length() > 1e-5; const w = heightAtFast(s); s.y += (w - s.y) * Math.min(1, dt * 8);
        const up = s.d, e = V().crossVectors(Math.abs(up.y) > .95 ? V(1, 0, 0) : UP, up).normalize(), n = V().crossVectors(up, e); if (s.moving) s.a = Math.atan2(mv.dot(n), mv.dot(e)) + Math.PI / 2;
        s.pos = up.clone().multiplyScalar(R + s.y + .3 * hs); if (up.dot(F) < (view.d < 20 ? .55 : -.1)) continue;
        const civ = world.civs[a.o], tier = civ ? era(civ.age) : 0, tint = col(tone(a.o)), sail = !sys.tiles[a.at].t && sys.tiles[a.at].e !== 'frost', figs = [];
        if (sail) for (let i = 0; i < Math.min(3, 1 + sum(a.u) / 14); i++) figs.push('b'); else a.u.forEach((n, k) => { const m = Math.min(k > 2 ? 1 : k ? 3 : 6, Math.ceil(n)); for (let i = 0; i < m; i++) figs.push(k > 2 ? 0 : k); });
        const fx = e.clone().multiplyScalar(Math.cos(s.a)).addScaledVector(n, Math.sin(s.a)), fz = V().crossVectors(fx, up);
        figs.forEach((k, i) => { const cols = sail ? 2 : 4, gx = (i % cols - (cols - 1) / 2) * (sail ? .1 : .05), gz = (Math.floor(i / cols) - .5) * (sail ? .13 : .06), d = up.clone().addScaledVector(fx, gx * gap).addScaledVector(fz, gz * gap), hop = s.moving && !sail ? Math.abs(Math.sin(time * 9 + i * 1.7)) * .03 * hs : sail ? Math.sin(time * 1.5 + i) * .008 : 0; pool(k === 'b' ? '!b' + tier : `!${k}${tier}`, k === 'b' ? () => model('b' + tier) || BOAT[tier]() : () => model(`u${k}${tier}`) || kit(TROOP[k][tier]), 128).add(stand(d, R + s.y + hop, s.a, u * (sail ? 1.5 : 1)), tint); });
        if (a.f && Math.random() < dt * 9) { const q = s.pos.clone().add(V(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(.5)); sparks.burst(q, tier ? 5 : 3, tier ? .7 : .4, col(tier > 2 ? '#9fdcff' : tier ? '#ffb45c' : '#e8d8b0'), tier ? .18 : .1, .45, up); if (tier && Math.random() < .3) on.sound?.('shot'); }
      }
      for (const k of armyPos.keys()) if (!live.has(k)) armyPos.delete(k);
      // Aircraft circle their bases.
      if (view.d < 24) { let n = 0; sys.tiles.some((t, i) => { if (t.b !== 'air' || eyes[i] < 2 || D[i].dot(F) < .6) return false; for (let k = 0; k < 3; k++) { const a = time * (.35 + k * .07) + i + k * 2, q = V(...S.corners[i][0]).sub(D[i]), n2 = V().crossVectors(D[i], q), l = 1.6 + k * .8, d = D[i].clone().addScaledVector(q, Math.cos(a) * l).addScaledVector(n2, Math.sin(a) * l).normalize(), e = V().crossVectors(Math.abs(d.y) > .95 ? V(1, 0, 0) : UP, d).normalize(), m2 = V().crossVectors(d, e), v = q.clone().multiplyScalar(-Math.sin(a)).addScaledVector(n2, Math.cos(a)); pool('!plane', () => model('plane') || kit([['cyl', 0, 0, 0, .14, 1, .14, STEEL, { rx: Math.PI / 2 }], ['box', 0, 0, -.05, 1.2, .04, .24, '#888', TT], ['box', 0, .1, .42, .4, .04, .14, '#888', TT], ['box', 0, .16, .42, .04, .24, .14, STEEL]])).add(stand(d, R + .5 + k * .08, Math.atan2(v.dot(m2), v.dot(e)) + Math.PI / 2, u), col(tone(t.o))); } return ++n > 14; }); }
      if (view.k > .9) {
        const fl = world.fleets.filter(f => f.at === p && !f.g); fl.forEach((f, fi) => { const c = f.cz ? col('#ff4a6a') : col(tone(f.o)); let n = 0; f.s.forEach((x, k) => { for (let i = 0; i < Math.min(6, Math.ceil(x)); i++, n++) { const a = time * .05 + fi * 1.4 + n * .13, r = R * 1.42 + (n % 3) * .55 + fi * .5, y = Math.sin(fi * 2 + n) * 1.3 + fi % 2 * 2; tmp.makeRotationY(-a + Math.PI); tmp.scale(S3.setScalar([.13, .22, .32, .42, .55, .95][k])); tmp.setPosition(Math.cos(a) * r, y, Math.sin(a) * r); pool('!s' + k, () => shipGeo(k)).add(tmp, c); } }); if (f.f && Math.random() < dt * 8) { const a = time * .05 + fi * 1.4; sparks.burst(V(Math.cos(a) * R * 1.45, 1, Math.sin(a) * R * 1.45), 8, 2, col('#ffb070'), .6, .5); } });
        const top = Math.max(-1, ...world.civs.filter(c => c.home === p && !c.dead).map(c => c.age)); if (top >= 7) for (let i = 0; i < 26; i++) { const a = time * (.09 + i % 5 * .02) + i * 2.4, t = i * .7; const v = V(Math.cos(a), 0, Math.sin(a)).applyAxisAngle(V(1, 0, 0), t).multiplyScalar(R * 1.17 + i % 3 * .3); tmp.makeRotationY(a); tmp.scale(S3.setScalar(.09)); tmp.setPosition(v); pool('!sat', () => model('sat') || kit([['box', 0, 0, 0, .5, .5, .8, STEEL], ['box', 1.1, 0, 0, 1.4, .04, .6, '#35538a'], ['box', -1.1, 0, 0, 1.4, .04, .6, '#35538a'], ['sph', 0, .3, 0, .2, .2, .2, '#ff6a4a', G]])).add(tmp); }
      }
      for (const k in pools) if (k[0] === '!') pools[k].end();
    }
    const heightAtFast = s => { if (!s.moving && s.h !== undefined) return s.h; if ((s.n = (s.n || 0) + 1) % 4 && s.h !== undefined) return s.h; return s.h = heightAt(s.d.x, s.d.y, s.d.z); };
    function works() { // the ring and the swarm grow stage by stage
      const st = k => Math.max(0, ...world.civs.filter(c => c.home === p && !c.dead).map(c => c.won.includes(k) ? 1 : c.wo && c.wo.k === k ? c.wo.st / WONDERS[k].st : 0)), r = st(8), d = st(9), o = world.civs.find(c => c.home === p && (c.won.includes(8) || (c.wo && c.wo.k === 8))); ring.visible = dyson.visible = rock.visible = view.k > .9;
      ring.count = Math.round(72 * r); for (let i = 0; i < ring.count; i++) { const a = i / 72 * 6.2832; tmp.makeRotationY(-a + Math.PI / 2); tmp.scale(S3.setScalar(1)); tmp.setPosition(Math.cos(a) * R * 1.3, 0, Math.sin(a) * R * 1.3); ring.setMatrixAt(i, tmp); ring.setColorAt(i, col(o ? o.c : '#fff')); } if (r) ring.instanceMatrix.needsUpdate = ring.instanceColor.needsUpdate = true; ring.rotation.set(.35, time * .02, .1);
      if (dyson.done !== d) { dyson.done = d; const q = seeded(5); dyson.count = Math.round(1500 * d); for (let i = 0; i < dyson.count; i++) { const a = q() * 6.283, y = (q() * 2 - 1) * .85, l = Math.sqrt(1 - y * y), v = V(Math.cos(a) * l, y, Math.sin(a) * l), w = v.clone().multiplyScalar(17 + q() * 3); tmp.lookAt(v, V(), UP); tmp.multiply(new T.Matrix4().makeRotationX(Math.PI / 2)); tmp.scale(S3.setScalar(.9 + q() * .7)); tmp.setPosition(w); dyson.setMatrixAt(i, tmp); } dyson.instanceMatrix.needsUpdate = true; }
      dyson.position.copy(sunny.position); dyson.rotation.y = time * .03;
    }
    function weather(dt) { // elements in motion
      if (view.d > 26 || !hot.length) return; const n = Math.min(40, hot.length); for (let z = 0; z < n; z++) {
        const i = pick(hot), t = sys.tiles[i], d = D[i]; if (!t.e || d.dot(F) < .7 || Math.random() > dt * 60 * 14 / n) continue; const c = V(...S.corners[i][Math.random() * S.corners[i].length | 0]), g = d.clone().lerp(c, Math.random()).normalize(), q = g.clone().multiplyScalar(R + tileTop(i)), w = col(ELEM[t.e].c);
        if (t.e === 'fire') sparks.add(q, g.clone().multiplyScalar(.5 + Math.random() * .5), w.multiplyScalar(1.3), .2, .8, .6, -.5); else if (t.e === 'rain') for (let k = 0; k < 3; k++) sparks.add(q.clone().addScaledVector(g, .5 + Math.random() * .5), g.clone().multiplyScalar(-1.6), w.clone().multiplyScalar(.8), .06, .45);
        else if (t.e === 'storm') { sparks.add(q.clone().addScaledVector(g, .8), g.clone().multiplyScalar(-2), w.clone().multiplyScalar(.7), .07, .4); if (Math.random() < .05) { let v = g.clone().multiplyScalar(R + 1.1); for (let k = 0; k < 9; k++) { sparks.add(v.clone(), V(), col('#e9ddff').multiplyScalar(2), .22, .22); v.addScaledVector(g, -.12).add(V(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(.12)); } } }
        else if (t.e === 'frost') sparks.add(q.addScaledVector(g, .3), g.clone().multiplyScalar(-.15), w.multiplyScalar(.8), .07, 1.6); else if (Math.random() < .4) sparks.add(q, g.clone().multiplyScalar(.15 + Math.random() * .2), w.multiplyScalar(t.e === 'shade' ? 1 : .6), t.e === 'shade' ? .2 : .1, 2, .7);
      }
    }
    function effects() {
      for (const f of world.fx) {
        if (fxDone.has(f.id)) continue; fxDone.add(f.id); if (fxDone.size > 400) fxDone.delete(fxDone.values().next().value);
        if (f.p !== p || f.i === undefined || !D[f.i] || eyes[f.i] < 2) continue; const d = D[f.i], q = d.clone().multiplyScalar(R + tileTop(f.i) + .15), c = col(tone(f.o ?? -1));
        if (f.k === 'nuke') { flash = calm ? .1 : .8; shake = 1.2; for (let i = 0; i < 260; i++) { const h = i / 260, a = Math.random() * 6.28, cap = h > .45, e = V(...S.corners[f.i][0]).sub(d).normalize(), n = V().crossVectors(d, e), l = cap ? Math.random() * .75 : Math.random() * .2, v = d.clone().multiplyScalar(cap ? 1.1 + Math.random() * .5 : h * 2.2).addScaledVector(e, Math.cos(a) * l).addScaledVector(n, Math.sin(a) * l); sparks.add(q, v.multiplyScalar(1.2 * hs + .2), col(i % 3 ? '#ff7a2c' : '#ffe2a8').multiplyScalar(1.4), .5 + Math.random() * .7, 2.4 + Math.random() * 1.6, .32, 1.6); } on.sound?.('nuke'); }
        else if (f.k === 'cast') { const w = col(POWERS[f.w] ? PATHS[POWERS[f.w].p].c : '#bcd8ff'); for (let k = 0; k < 90; k++) { const a = k / 90 * 6.283 * 3, e = V(...S.corners[f.i][0]).sub(d), n = V().crossVectors(d, e), l = 1.2 * (1 - k / 90); sparks.add(q.clone().addScaledVector(e, Math.cos(a) * l * R).addScaledVector(n, Math.sin(a) * l * R).addScaledVector(d, k * .02), d.clone().multiplyScalar(.5), w.clone().multiplyScalar(1.4), .22, .9 + k * .012); } sparks.burst(q, 40, 1, w, .3, 1, d); on.sound?.('cast'); }
        else if (f.k === 'flip') sparks.burst(q, 40, .9, c, .2, 1.1, d); else if (f.k === 'done') sparks.burst(q, 16, .5, col('#ffdf9a'), .14, .8, d); else if (f.k === 'dead') sparks.burst(q, 34, .8, col('#ff8a4a'), .3, 1, d);
        else if (f.k === 'land') for (let i = 0; i < 30; i++) sparks.add(q.clone().addScaledVector(d, i * .1), d.clone().multiplyScalar(-1.2), col('#9fdcff'), .2, 1); else if (f.k === 'wonder' || f.k === 'age') for (let i = 0; i < 3; i++) sparks.burst(q.clone().addScaledVector(d, i * .4), 90, 1.8, i % 2 ? col('#ffe08a') : c, .28, 2, d);
      }
      for (const s of world.strikes || []) if (s.p === p && s.from >= 0) { const k = 1 - s.eta / 4, d = D[s.from].clone().lerp(D[s.i], k).normalize(); sparks.add(d.multiplyScalar(R + .3 + Math.sin(k * Math.PI) * 2.2), V(), col('#ffd08a').multiplyScalar(2), .4, .9, 1, 1); }
      if (world.dice && world.dice.t !== PL.dice) { PL.dice = world.dice.t; sys.tiles.forEach((t, i) => { if (t.o === me && t.k === world.dice.v && D[i].dot(F) > .7) sparks.burst(D[i].clone().multiplyScalar(R + tileTop(i) + .2), 9, .5, col('#ffd75e'), .07, 1.2, D[i]); }); }
    }
    let flash = 0, me = 0, smoke = 0;
    const F = V(0, 0, 1), N = V(0, 1, 0), E = V(1, 0, 0), axes = () => { F.set(0, 0, 1).applyQuaternion(view.q); N.set(0, 1, 0).applyQuaternion(view.q); E.set(1, 0, 0).applyQuaternion(view.q); };
    // The same unrolling as the shader, for labels and picking.
    const nrm = V(); function bent(v, h) { const u = v.clone().normalize(); if (h === undefined) h = v.length() - R; const K = view.k, c = u.dot(F), t = u.addScaledVector(F, -c), s = t.length(), th = Math.atan2(s, c), a = K * th; if (s > 1e-6) t.divideScalar(s); const x = K < .002 ? th * R : Math.sin(a) * R / K, y = K < .002 ? 0 : -2 * Math.sin(a / 2) ** 2 * R / K; nrm.copy(t).multiplyScalar(Math.sin(a)).addScaledVector(F, Math.cos(a)); const o = F.clone().multiplyScalar(R + y).addScaledVector(t, x).addScaledVector(nrm, h); o.th = th; return o; }
    const vis = d => { const b = bent(d, .1), v = cam.position.clone().sub(b); return b.th < 2.9 && v.dot(nrm) > .1 * v.length(); }, at2 = v => screen(bent(v));
    function under(x, y) { // the direction on the globe that lies under a point on the screen
      const o = cam.position, d = ray(x, y), K = view.k; let hit; if (K < .002) { const k = (R + .06 - o.dot(F)) / d.dot(F); if (!(k > 0)) return null; hit = o.clone().addScaledVector(d, k); } else { const C = F.clone().multiplyScalar(R - R / K), r = R / K + .06, m = o.clone().sub(C), b = m.dot(d), h = b * b - m.lengthSq() + r * r; if (h < 0) return null; const k = -b - Math.sqrt(h); if (!(k > 0)) return null; hit = m.addScaledVector(d, k); }
      const c = hit.dot(F), t = hit.addScaledVector(F, -c), s = t.length(); if (s > 1e-9) t.divideScalar(s); const th = K < .002 ? s / R : Math.atan2(s, c) / K; if (th > 2.9) return null; return F.clone().multiplyScalar(Math.cos(th)).addScaledVector(t, Math.sin(th));
    }
    const turn = (dx, dy) => { const q = new T.Quaternion(); view.q.multiply(q.setFromAxisAngle(V(0, 1, 0), -dx)).multiply(q.setFromAxisAngle(V(1, 0, 0), -dy)).normalize(); };
    const facing = v => { let n = UP.clone().addScaledVector(v, -UP.dot(v)); if (n.length() < .1) n = N.clone().addScaledVector(v, -N.dot(v)); n.normalize(); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(V().crossVectors(n, v), n, v)); };
    const near = () => { const f = tileOf(F); return eyes[f] ? 1.9 + 8 / sys.f : 15; }; // you can only come close to land your people know
    return {
      scene, view, setup, get p() { return p; }, get eyes() { return eyes; }, views: Object.keys(VIEWS), sees: i => eyes[i],
      show(np, w) { me = w; if (np !== p || sys !== world.sys[np]) { if (np !== p || wkey() !== PL.wid) { PL.wid = wkey(); build(np); fxDone = new Set(world.fx.map(f => f.id)); view.lit = false; } else sys = world.sys[np]; } },
      look(i, d) { axes(); view.to = facing(D[i]); if (d) view.dTo = d; }, up() { axes(); view.to = facing(F); },
      snap() { if (view.to) { view.q.copy(view.to); view.to = null; } if (view.dTo) { view.d = view.dTo; view.dTo = 0; } view.k = null; },
      flat(v) { view.flat = v; view.dTo = v ? 76 * Math.max(1, H2 / W2) : 24; }, get isFlat() { return view.flat; },
      drag(dx, dy, live) { const k = (view.d + 1.5) / H2 / R * .95; turn(dx * k, dy * k); view.to = null; if (live) { view.vx = dx * k; view.vy = dy * k; } },
      twist(a) { view.q.multiply(new T.Quaternion().setFromAxisAngle(V(0, 0, 1), a)); }, zoom(k) { view.dTo = 0; view.d *= k; const m = view.flat ? 88 * Math.max(1, H2 / W2) : 44 * Math.max(1, Math.min(1.5, H2 / W2)); if (view.d > m) { view.d = m; if (view.flat) return; on.out?.(); } view.d = Math.max(1.9 + 8 / sys.f, view.d); },
      tick(dt) {
        if (sys !== world.sys[p]) sys = world.sys[p]; if (view.to) { view.q.slerp(view.to, 1 - Math.exp(-dt * 5)); if (view.q.angleTo(view.to) < .002) view.to = null; } if (view.dTo) { view.d += (view.dTo - view.d) * (1 - Math.exp(-dt * 4)); if (Math.abs(view.d - view.dTo) < .05) view.dTo = 0; }
        if (!dragging) { turn(view.vx * dt * 60, view.vy * dt * 60); const k = .02 ** dt; view.vx *= k; view.vy *= k; } if (view.spin) turn(view.spin * dt, 0);
        uni.uHull.value = 0; axes(); if ((late += dt) > .45) { late = 0; review(); } const m = near(); if (view.d < m) view.d += (m - view.d) * (1 - Math.exp(-dt * 5));
        const x = Math.min(1, Math.max(0, (view.d - 8) / 12)), want_ = view.flat ? 0 : x * x * (3 - 2 * x); view.k = view.k === null || view.k === undefined ? want_ : view.k + (want_ - view.k) * (1 - Math.exp(-dt * 7)); if (Math.abs(view.k - want_) < .0004) view.k = want_; uni.uK.value = view.k; uni.uF.value.copy(F);
        const close = 1 - Math.min(1, Math.max(0, (view.d - 4) / 20)), t = view.flat && view.d > 24 ? .08 : .2 + close * .62, tgt = F.clone().multiplyScalar(R + .1);
        cam.position.copy(tgt).addScaledVector(F, Math.cos(t) * view.d).addScaledVector(N, -Math.sin(t) * view.d); cam.up.copy(N).multiplyScalar(Math.cos(t)).addScaledVector(F, Math.sin(t)); cam.lookAt(tgt); cam.fov = 45; cam.near = .1; cam.far = 1400;
        const a = .98 + Math.sin(time * .012) * .16, want = F.clone().multiplyScalar(Math.cos(a)).addScaledVector(E, -Math.sin(a) * .9).addScaledVector(N, -Math.sin(a) * .3).normalize(); // the sun trails the camera: played land is in daylight, the far limb in night
        if (!view.lit) { view.lit = true; uni.uSun.value.copy(want); } else uni.uSun.value.lerp(want, 1 - Math.exp(-dt * .5)).normalize(); uni.uNight.value = view.k; uni.uFade.value = Math.min(1, Math.max(0, (view.d - 9) / 12)) * .8 * view.k; clouds.visible = uni.uFade.value > .01; airOut.visible = view.k > .4; hemi.intensity = .75 + (1 - view.k) * .4;
        if (ground.hi !== high) { ground.hi = high; ground.material.needsUpdate = sea.material.needsUpdate = true; }
        hemi.position.copy(F); const s = uni.uSun.value, wide = Math.min(13, view.d * .75 + 2); sun.target.position.copy(view.d > 20 && view.k > .5 ? V() : F.clone().multiplyScalar(R * .98)); sun.position.copy(sun.target.position).addScaledVector(s, 30); const c = sun.shadow.camera; if (c.right !== wide) { c.left = c.bottom = -wide; c.right = c.top = wide; c.near = 5; c.far = 60; c.updateProjectionMatrix(); } sun.castShadow = high && !(view.flat && view.d > 24);
        sunny.position.copy(s).multiplyScalar(330); star.position.copy(sunny.position); stock(); setCursor(); armies(dt); works(); effects(); weather(dt); uni.uHz.value = view.d; uni.uPx.value = view.d * .83 / (H2 * dpr * ratio); uni.uLine.value = sel.grid === false ? 0 : Math.min(1, Math.max(0, (17 - view.d) / 9)); uni.uPol.value = (sel.map || 'land') === 'land' ? Math.min(.4, Math.max(0, (view.d - 13) / 34)) : 0;
        if ((smoke += dt) > .12 && view.d < 16) { smoke = 0; for (let k = 0; k < 60; k++) { const i = Math.random() * sys.tiles.length | 0, b = sys.tiles[i].b; if (eyes[i] < 2 || D[i].dot(F) < .8 || !['shop', 'foundry', 'power'].includes(b)) continue; sparks.add(D[i].clone().multiplyScalar(R + tileTop(i) + .2), D[i].clone().multiplyScalar(.2), col('#6b5a50').multiplyScalar(.35), .2, 2, .7, 2); } }
        sparks.tick(dt); flash *= .06 ** dt; if (flash < .01) flash = 0;
      },
      get flash() { return flash; },
      pick(x, y) {
        let best = null; for (const a of world.armies) { const s = armyPos.get(a.id); if (!s || !s.pos || !vis(s.d)) continue; const q = at2(s.pos), d = Math.hypot(q.x - x, q.y - 14 - y); if (d < 26 && (!best || d < best.d)) best = { d, army: a.id }; }
        const r = { army: best && best.army }, v = under(x, y); if (v) { const i = tileOf(v); if (eyes[i]) r.tile = i; else r.unknown = true; } return r;
      },
      within(b) { const x0 = Math.min(b.a.x, b.b.x), x1 = Math.max(b.a.x, b.b.x), y0 = Math.min(b.a.y, b.b.y), y1 = Math.max(b.a.y, b.b.y); return [...armyPos].filter(([, s]) => { if (!s.pos || !vis(s.d)) return false; const q = at2(s.pos); return q.x > x0 && q.x < x1 && q.y > y0 && q.y < y1; }).map(([id]) => id); },
      labels() {
        const up = (d, h) => bent(d, h), mine = who(), lim = view.k > .5 ? .05 : Math.cos(Math.min(3, .3 + view.d * .16)), close = view.d < 7 + 20 / sys.f;
        // Plans and marching orders.
        cx.lineCap = 'round';
        const P = mine && mine.plan && mine.plan[p]; if (P && P.m !== 'hold' && fronts.length) { let to = P.to, from = null; const foe = world.civs.filter(c => c.home === p && !c.dead && world.st[me][c.i] === WAR)[0]; if (!(to >= 0) || to === null) to = foe && eyes[foe.cap] ? foe.cap : null; if (to !== null && D[to]) { from = fronts.map(f => f[0]).sort((a, b) => D[b].dot(D[to]) - D[a].dot(D[to]))[0]; if (vis(D[from]) && vis(D[to])) arrow(screen(up(D[from], .2)), screen(up(D[to], .2)), mine.c, .35 + P.pr * .6); } }
        cx.setLineDash([4, 5]); cx.lineWidth = 2.5; for (const a of world.armies) { if (a.p !== p || a.o !== me || !a.path.length) continue; const s = armyPos.get(a.id); if (!s) continue; cx.strokeStyle = tone(a.o); cx.beginPath(); let go = false; for (const d of [s.d, ...a.path.map(camp)]) { if (!vis(d)) { go = false; continue; } const q = screen(up(d, .15)); go ? cx.lineTo(q.x, q.y) : cx.moveTo(q.x, q.y); go = true; } cx.stroke(); } cx.setLineDash([]);
        const fight = new Set(world.armies.filter(a => a.p === p && a.f).map(a => a.at));
        sys.tiles.forEach((t, i) => {
          if (!eyes[i]) return; const show = (t.j && (t.o === me || t.j.o === me)) || t.cp > 0 || fight.has(i) || (close && (sel.map === 'yields' || sel.tile === i)); if (!show || D[i].dot(F) < lim || !vis(D[i])) return; const h = tileTop(i);
          if (t.j && t.j.o === me) { const q = screen(up(D[i], h + .15)); if (view.d < 20) dial(q.x, q.y, view.d < 9 ? 13 : 7, t.j.p / t.j.d, tone(t.j.o)); } else if (close && (sel.map === 'yields' || sel.tile === i)) { const q = screen(up(D[i], h + .05)); cx.globalAlpha = .85; pill(q.x, q.y + 9, String(t.k), t.k === 6 || t.k === 8 ? '#ffd257' : '#fff1ea', '#1b0819aa', 12); cx.globalAlpha = 1; }
          if (t.o >= 0 && (t.cp > 0 || (fight.has(i) && world.armies.some(a => a.p === p && a.at === i && a.f && a.o !== t.o)))) { const q = screen(up(D[i], h + .1)), m = garrison(world, t) || 1; bar(q.x, q.y - 4, 36, t.g / m, '#ff6550'); }
        });
        // Names: continents from afar, nations and towns from nearer.
        const used = [], place = (x, y, w, h) => { if (used.some(u => Math.abs(u[0] - x) < (u[2] + w) / 2 && Math.abs(u[1] - y) < (u[3] + h) / 2)) return false; used.push([x, y, w, h]); return true; };
        for (const c of world.civs) if (c.home === p && !c.dead && eyes[c.cap] && vis(D[c.cap])) { const q = screen(up(D[c.cap], tileTop(c.cap) + .55 * hs)); const s = view.d > 30 ? 12 : 13, name = view.d > 13 ? c.n : FACTIONS[c.f].cap; if (place(q.x, q.y, name.length * 6.5, 22)) pill(q.x, q.y, name, '#1b0819', c.c, s, true); }
        if (view.d > 8) for (const r of sys.reg || []) { if (r.sz < 25 || !D[r.at] || !eyes[r.at] || !vis(D[r.at])) continue; const q = screen(up(D[r.at], .3)); cx.globalAlpha = .8; const s = Math.min(26, 13 + r.sz / 40); if (place(q.x, q.y, r.n.length * s * .6, s)) text(q.x, q.y, r.n, s, '#fff4e4'); cx.globalAlpha = 1; }
        if (view.d < 19) for (const m of world.mn) if (m.p === p && !m.gone && eyes[m.at] && D[m.at].dot(F) > lim && vis(D[m.at])) { const q = screen(up(D[m.at], tileTop(m.at) + .3 * hs)); if (place(q.x, q.y, m.n.length * 6.5, 16)) text(q.x, q.y, m.n, 12, '#e6d9c6'); }
        if (mine) for (const x of mine.qs || []) if (x.p === p && D[x.at] && eyes[x.at] && vis(D[x.at])) { const q = screen(up(D[x.at], tileTop(x.at) + .7 * hs)), y = q.y - 6 + Math.sin(time * 3) * 3; cx.fillStyle = '#1b0819'; cx.beginPath(); cx.moveTo(q.x, y + 14); cx.lineTo(q.x - 11, y); cx.lineTo(q.x, y - 14); cx.lineTo(q.x + 11, y); cx.fill(); cx.fillStyle = '#ffd257'; cx.beginPath(); cx.moveTo(q.x, y + 10); cx.lineTo(q.x - 8, y); cx.lineTo(q.x, y - 10); cx.lineTo(q.x + 8, y); cx.fill(); }
        const stack = {}; for (const a of world.armies) { const s = armyPos.get(a.id); if (!s || !s.pos || a.p !== p || !vis(s.d) || (view.d > 32 && a.o !== me)) continue; const q = at2(s.pos), on = sel.armies && sel.armies.includes(a.id), n = stack[a.at + '.' + a.o] = (stack[a.at + '.' + a.o] || 0) + 1, y = q.y - 15 - (n - 1) * 8; if (on) { cx.strokeStyle = '#fff'; cx.lineWidth = 2; cx.beginPath(); cx.arc(q.x, q.y + 6, 20 + Math.sin(time * 5) * 2, 0, 7); cx.stroke(); } banner(q.x, y, Math.ceil(sum(a.u)), tone(a.o), a.f, on); if (view.d < 13 && a.o === me) { bar(q.x, y + 14, 24, a.or, '#7fdc62'); if (a.su < .7) bar(q.x, y + 19, 24, a.su, '#ffb040'); } }
      },
    };
  })();

  // ---- Galaxy scene ----
  const GX = (() => {
    const scene = new T.Scene(), view = { x: 0, z: 0, yaw: .4, pitch: .95, d: 95, vx: 0, vy: 0 }; let pools, land, lanes, sig = '', stars, disk, sparks, me = 0, seenW = null;
    const STARC = ['#ffd9a0', '#fff4e0', '#ff9c6b', '#a9cfff', '#ffe37a'], at = s => V(s.x, s.h * .6, s.y);
    // More stars means less room for each. Owners and fleets show only on charted stars.
    let known = null, zs = 1; const chart = () => { const c = world.civs[me]; known = c && !GFX.omni ? new Set(c.seen) : null; zs = Math.min(1, Math.sqrt(110 / world.sys.length)); }, sees = i => !known || known.has(i), hue = f => f.cz ? '#ff3b2e' : f.o < 0 ? '#8d8088' : world.civs[f.o].c;
    function setup() {
      scene.environment = studio('#5a6a92', '#4a3448', V(20, 60, 30)); scene.add(nebula('#0b0716', '#4c1d4a', '#174a6b', 11), new T.HemisphereLight('#cfe0ff', '#503040', 1.6)); const l = new T.DirectionalLight('#fff', 2); l.position.set(20, 60, 30); scene.add(l);
      const n = touch ? 14000 : 26000, P = [], C = [], S = []; for (let i = 0; i < n; i++) { const core = i < n * .2, r = core ? Math.abs(gauss()) * 9 : 6 + 112 * Math.pow(Math.random(), .8), arm = (Math.random() * 4 | 0) * Math.PI / 2, a = arm + r * .028 + gauss() * (core ? 3 : .3), h = gauss() * (core ? 3.5 : 1.8 * Math.exp(-r / 90)); P.push(r * Math.cos(a), h - 1.5, r * Math.sin(a)); const c = col(core ? '#ffcf9a' : pick(['#a9c4ff', '#ffb4b8', '#ffe2c4', '#ffe2c4', '#c9d8ff'])), k = (core ? .4 : .22) + Math.random() ** 6 * 1.2; C.push(c.r * k, c.g * k, c.b * k, 1); const dust = i % 11 === 0; S.push(dust ? 8 + Math.random() * 12 : .2 + Math.random() ** 4 * .7); if (dust) { const d = col(core ? '#c98a52' : pick(['#7a3a62', '#3c4f8a', '#8a4a44'])), j = C.length - 4; C[j] = d.r * .1; C[j + 1] = d.g * .1; C[j + 2] = d.b * .1; } }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('c', new T.Float32BufferAttribute(C, 4)); g.setAttribute('s', new T.Float32BufferAttribute(S, 1)); disk = new T.Points(g, ptMat()); disk.frustumCulled = false; scene.add(disk); const f = flare('#ffcf9a', 34); f.position.y = -1; scene.add(f);
      sparks = new Sparks(scene, 700); pools = { ring: new Pool(scene, new T.TorusGeometry(1, .07, 8, 40).rotateX(Math.PI / 2), new T.MeshBasicMaterial({ toneMapped: false }), 1010, false), ship: [0, 1, 2, 3, 4, 5].map(k => new Pool(scene, shipGeo(k), kitMat, 400, false)), dys: new Pool(scene, new T.IcosahedronGeometry(1, 1), new T.MeshBasicMaterial({ wireframe: true }), 20, false) };
    }
    const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.4;
    function rebuild() {
      for (const m of [land, lanes, stars]) if (m) { scene.remove(m); m.geometry.dispose(); m.material.uniforms?.t?.value.dispose(); m.material.dispose(); }
      const P = [], C = [], S = [], LP = [], LC = []; world.sys.forEach((s, i) => {
        const v = at(s), k = sees(i) ? 1 : .45, c = col(STARC[s.star]); P.push(v.x, v.y, v.z); C.push(c.r * k, c.g * k, c.b * k, 1); S.push((6.2 + s.f * .9) * (.35 + .65 * zs));
        for (const j of s.links) if (j > i) { const w = at(world.sys[j]), same = s.o >= 0 && s.o === world.sys[j].o && sees(i) && sees(j), l = same ? col(world.civs[s.o].c).multiplyScalar(.9) : col('#8d7a9c').multiplyScalar(.4); LP.push(...v.toArray(), ...w.toArray()); LC.push(l.r, l.g, l.b, l.r, l.g, l.b); }
      });
      let g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('c', new T.Float32BufferAttribute(C, 4)); g.setAttribute('s', new T.Float32BufferAttribute(S, 1)); stars = new T.Points(g, ptMat(false, SUN)); stars.frustumCulled = false; stars.renderOrder = 3;
      g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(LP, 3)); g.setAttribute('color', new T.Float32BufferAttribute(LC, 3)); lanes = new T.LineSegments(g, new T.LineBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
      // Realms: every held star, and every lane between two of them, spreads its owner's reach. The strongest reach wins the ground; the shader draws the rim.
      const n = 448, span = 256, own = new Map(), reach = (3.4 + 7 * zs) * n / span, X = new Uint8Array(n * n * 4), best = new Float32Array(n * n), next = new Float32Array(n * n);
      const splat = (o, x, z, k) => { let a = own.get(o); if (!a) own.set(o, a = new Float32Array(n * n)); const u = (x / span + .5) * n, v = (z / span + .5) * n; for (let j = Math.max(0, Math.ceil(v - reach)); j <= Math.min(n - 1, v + reach); j++) for (let i = Math.max(0, Math.ceil(u - reach)); i <= Math.min(n - 1, u + reach); i++) { const d = 1 - ((i - u) ** 2 + (j - v) ** 2) / reach ** 2; if (d > 0) a[j * n + i] = Math.max(a[j * n + i], d * k) + d * d * .12 * k; } };
      world.sys.forEach((s, i) => { if (s.o < 0 || !sees(i)) return; splat(s.o, s.x, s.y, 1); for (const j of s.links) { const w = world.sys[j]; if (j > i && w.o === s.o && sees(j)) for (const q of [.25, .5, .75]) splat(s.o, s.x + (w.x - s.x) * q, s.y + (w.y - s.y) * q, .72); } });
      for (const [o, a] of own) { const c = col(world.civs[o].c); for (let i = 0; i < a.length; i++) if (a[i] > best[i]) { next[i] = best[i]; best[i] = a[i]; X[i * 4] = c.r * 255; X[i * 4 + 1] = c.g * 255; X[i * 4 + 2] = c.b * 255; } else if (a[i] > next[i]) next[i] = a[i]; }
      for (let i = 0; i < best.length; i++) X[i * 4 + 3] = Math.max(0, Math.min(255, 96 + 130 * Math.min(best[i] - .22, (best[i] - next[i]) * 1.4 - .2)));
      const tex = new T.DataTexture(X, n, n); tex.minFilter = tex.magFilter = T.LinearFilter; tex.needsUpdate = true;
      land = new T.Mesh(new T.PlaneGeometry(span, span).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: tex }, uT: uni.uT }, vertexShader: 'varying vec2 u;void main(){u=vec2(uv.x,1.-uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u;uniform sampler2D t;uniform float uT;${NOISE}void main(){vec4 q=texture2D(t,u);float e=(q.a-.3765),w=fwidth(q.a)+1e-4;if(e<-.02)discard;float in1=smoothstep(-w,w,e),rim=in1*smoothstep(w*3.4,w*1.6,e),glow=in1*exp(-e*16.)*.34,m=fbm(vec3(u*26.,uT*.02));gl_FragColor=vec4(q.rgb*(1.+rim*.7),in1*(.04+.1*m)+glow+rim*.9);}` })); land.position.y = -.9; land.frustumCulled = false; land.renderOrder = 1; scene.add(land, lanes, stars);
    }
    const place = f => { const v = at(world.sys[f.at]); if (f.path.length && f.g) v.lerp(at(world.sys[f.path[0]]), f.g); return v; }, spots = new Map();
    return {
      scene, view, setup, show(_, who) { me = who; if (seenW !== world) { seenW = world; sig = ''; spots.clear(); } }, look(i, d) { const s = world.sys[i]; view.to = [s.x, s.y]; if (d) view.dTo = d; }, snap() { if (view.to) { [view.x, view.z] = view.to; view.to = null; } if (view.dTo) { view.d = view.dTo; view.dTo = 0; } },
      drag(dx, dy, live) { const k = view.d / H2 * .95, c = Math.cos(view.yaw), s = Math.sin(view.yaw), mx = -dx * k, my = -dy * k / Math.max(.5, Math.sin(view.pitch)); view.x = Math.max(-110, Math.min(110, view.x + mx * c + my * s)); view.z = Math.max(-110, Math.min(110, view.z - mx * s + my * c)); view.to = null; if (live) { view.vx = dx; view.vy = dy; } },
      twist(a) { view.yaw -= a; }, zoom(k) { view.dTo = 0; view.d = Math.min(210, view.d * k); if (view.d < 11) { view.d = 11; let b = 0, m = 1e9; world.sys.forEach((s, i) => { const d = Math.hypot(s.x - view.x, s.y - view.z); if (d < m) { m = d; b = i; } }); if (m < 9) on.enter?.(b); } },
      tick(dt) {
        const k = 1 - Math.exp(-dt * 5); if (view.to) { view.x += (view.to[0] - view.x) * k; view.z += (view.to[1] - view.z) * k; if (Math.hypot(view.x - view.to[0], view.z - view.to[1]) < .05) view.to = null; } if (view.dTo) { view.d += (view.dTo - view.d) * k; if (Math.abs(view.d - view.dTo) < .1) view.dTo = 0; }
        if (!dragging && Math.hypot(view.vx, view.vy) > .05) { this.drag(view.vx * dt * 60, view.vy * dt * 60); const q = .015 ** dt; view.vx *= q; view.vy *= q; }
        const p = Math.min(1.2, view.pitch - Math.max(0, 40 - view.d) * .012); cam.position.set(view.x + Math.sin(view.yaw) * Math.cos(p) * view.d, Math.sin(p) * view.d, view.z + Math.cos(view.yaw) * Math.cos(p) * view.d); cam.up.copy(UP); cam.lookAt(view.x, 0, view.z); cam.fov = 45; cam.near = .3; cam.far = 1400; uni.uHull.value = 1; uni.uNight.value = 0; uni.uK.value = 1;
        const g = world.sys.map(s => s.o).join() + world.civs[me]?.seen.length; if (g !== sig) { sig = g; chart(); rebuild(); } disk.material.uniforms.uS.value = stars.material.uniforms.uS.value = H2 * dpr * ratio;
        const m = new T.Matrix4(), s3 = V(), q = new T.Quaternion(); pools.ring.begin(); pools.dys.begin(); pools.ship.forEach(x => x.begin());
        world.sys.forEach((s, i) => { const v = at(s); if (s.o >= 0 && sees(i) && world.civs.some(d => d.home === i && !d.dead)) { const c = world.civs[s.o], r = 1.7 * (.3 + .7 * zs); m.makeScale(r, r, r); m.setPosition(v); pools.ring.add(m, col(c.c).multiplyScalar(1.25)); } if (i === sel.sys) { const r = 2.9 + Math.sin(time * 4) * .15; m.makeScale(r, 1, r); m.setPosition(v); pools.ring.add(m, col('#fff').multiplyScalar(1.6)); } });
        for (const c of world.civs) { const n = c.won.includes(9) ? 1 : c.wo && c.wo.k === 9 ? c.wo.st / 8 : 0; if (n && !c.dead && sees(c.home)) { m.makeRotationY(time * .3); m.scale(s3.setScalar(.5 + n * .5)); m.setPosition(at(world.sys[c.home])); pools.dys.add(m, col('#ffcf87').multiplyScalar(1.5 * n)); } }
        const stack = {}; for (const f of world.fleets) { if (f.o !== me && !sees(f.at)) continue; let v = place(f), dir = V(1, 0, .3); if (f.path.length) dir = at(world.sys[f.path[0]]).sub(at(world.sys[f.at])).normalize(); if (!f.g) { const n = stack[f.at] = (stack[f.at] || 0) + 1, a = time * .25 + n * 2.1; v.add(V(Math.cos(a) * 2.6, .7, Math.sin(a) * 2.6)); if (!f.path.length) dir = V(-Math.sin(a), 0, Math.cos(a)); } let s = spots.get(f.id); if (!s) spots.set(f.id, s = v.clone()); s.lerp(v, 1 - Math.exp(-dt * 7)); if (f.o < 0 && !f.cz && s.distanceTo(cam.position) > 90) continue; const c = col(hue(f)); let n = 0; q.setFromRotationMatrix(new T.Matrix4().lookAt(V(), dir, UP)); f.s.forEach((x, k) => { for (let i = 0; i < Math.min(3, Math.ceil(x / 4)); i++, n++) { const o = V((n % 3 - 1) * .7, (n % 2) * .25, Math.floor(n / 3) * .8).applyQuaternion(q); m.compose(s.clone().add(o), q, s3.setScalar([.16, .25, .34, .42, .52, .85][k])); pools.ship[k].add(m, c); } }); if (f.f && Math.random() < dt * 14) sparks.burst(s.clone().add(V(Math.random() - .5, Math.random() - .5, Math.random() - .5)), 7, 2.4, col(Math.random() < .5 ? '#ffb070' : '#9fdcff'), .9, .5); else if (f.g && Math.random() < dt * 20) sparks.add(s.clone().addScaledVector(dir, -.6), dir.clone().multiplyScalar(-.6), c, .5, .9); }
        if (spots.size > world.fleets.length + 30) for (const k of spots.keys()) if (!world.fleets.some(f => f.id === k)) spots.delete(k);
        pools.ring.end(); pools.dys.end(); pools.ship.forEach(x => x.end()); sparks.tick(dt);
      },
      flash: 0,
      pick(x, y) { const r = {}; let b = 34; for (const f of world.fleets) { const s = spots.get(f.id); if (!s || f.o !== me) continue; const q = screen(s), d = Math.hypot(q.x - x, q.y - 12 - y); if (d < 22 && d < b && !q.behind) { b = d; r.fleet = f.id; } } b = 40; world.sys.forEach((s, i) => { const q = screen(at(s)), d = Math.hypot(q.x - x, q.y - y); if (d < b && !q.behind) { b = d; r.sys = i; } }); return r; },
      labels() {
        const c = world.civs[me]; cx.setLineDash([5, 6]); cx.lineWidth = 2; for (const f of world.fleets) if (f.o === me && f.path.length) { const s = spots.get(f.id); if (!s) continue; cx.strokeStyle = c.c; cx.beginPath(); let q = screen(s); cx.moveTo(q.x, q.y); for (const p of f.path) { q = screen(at(world.sys[p])); cx.lineTo(q.x, q.y); } cx.stroke(); } cx.setLineDash([]);
        const used = [], homes = new Set(world.civs.filter(d => !d.dead).map(d => d.home)), rank = i => i === sel.sys ? 0 : homes.has(i) && sees(i) ? 1 : world.sys[i].o === me ? 2 : sees(i) ? 3 : 4;
        world.sys.map((s, i) => [rank(i), i]).sort((a, b) => a[0] - b[0]).forEach(([k, i]) => { const s = world.sys[i], v = at(s), q = screen(v); if (q.behind || q.x < -50 || q.x > W2 + 50 || q.y < -20 || q.y > H2 + 20) return; const far = cam.position.distanceTo(v); if (far > 95 && k > 2 || k > 3 && far > 60) return; const n = sees(i) ? s.n : '?', z = k < 2 ? 14 : far > 120 ? 11 : 13, y = q.y + 20 * Math.min(1.2, 60 / far) + 7, w = n.length * z * .55; if (used.some(u => Math.abs(u[0] - q.x) < (u[2] + w) / 2 && Math.abs(u[1] - y) < 15)) return; used.push([q.x, y, w]); text(q.x, y, n, z, s.o >= 0 && sees(i) ? '#' + col(world.civs[s.o].c).lerp(col('#fff'), .35).getHexString() : '#cdb9c6'); });
        const seen = new Map(); for (const f of world.fleets) { if (!sees(f.at) && f.o !== me) continue; const s = spots.get(f.id); if (!s) continue; const q = screen(s); if (q.behind || (f.o < 0 && !f.cz && s.distanceTo(cam.position) > 80)) continue; const on = f.id === sel.fleet; if (on) { cx.strokeStyle = '#fff'; cx.lineWidth = 2; cx.beginPath(); cx.arc(q.x, q.y, 17 + Math.sin(time * 5) * 2, 0, 7); cx.stroke(); } banner(q.x, q.y - 18, Math.round(fleetValue(f.s)), hue(f), f.f, on); }
      },
    };
  })();

  // ---- Battle scene ----
  const BT = (() => {
    const scene = new T.Scene(), view = { yaw: 0, pitch: .62, d: 130, x: 0, z: 0 }; let B = null, ships, bolts, sparks, rocks, pl, air, marks, rings = [], ringMesh, trail = 0, cols;
    const spos = (x, y, h) => V(x - B.W / 2, h, y - B.H / 2);
    function setup() {
      scene.environment = studio('#3a4a72', '#3a2430', V(-60, 70, 40)); scene.add(nebula('#160a1c', '#7a2a3c', '#235d82', 23)); const s = new T.DirectionalLight('#ffe9d0', 2.9); s.position.set(-60, 70, 40); const b = new T.DirectionalLight('#6f8fff', 1.1); b.position.set(50, -20, -60); scene.add(s, b, new T.HemisphereLight('#9fb4ff', '#40202c', .7)); const f = flare('#ffe2bd', 330); f.position.set(-480, 330, -380); scene.add(f);
      ships = [0, 1].map(() => SHIPS.map((S, k) => new Pool(scene, shipGeo(k), kitMat, k ? 32 : 200, false))); bolts = new Pool(scene, new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ blending: T.AdditiveBlending, transparent: true, depthWrite: false }), 400, false); sparks = new Sparks(scene, 4000); ringMesh = new Pool(scene, new T.RingGeometry(.95, 1, 64).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ blending: T.AdditiveBlending, transparent: true, depthWrite: false, side: T.DoubleSide }), 40, false); marks = new Pool(scene, new T.SphereGeometry(1, 20, 14), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'varying vec3 n,w,c;void main(){vec4 q=modelMatrix*instanceMatrix*vec4(position,1.);w=q.xyz;n=normalize(position);c=instanceColor;gl_Position=projectionMatrix*viewMatrix*q;}', fragmentShader: 'varying vec3 n,w,c;void main(){float f=1.-abs(dot(n,normalize(cameraPosition-w)));gl_FragColor=vec4(c*pow(f,2.)*.7,1.);}' }), 200, false);
      const rg = new T.IcosahedronGeometry(1, 1), a = rg.attributes.position; for (let i = 0; i < a.count; i++) { const v = V().fromBufferAttribute(a, i), k = .7 + noise(v.x * 2 + 9, v.y * 2, v.z * 2) * .7; a.setXYZ(i, v.x * k, v.y * k, v.z * k); } rg.computeVertexNormals(); const own = model('rock'); rocks = new T.InstancedMesh(own || rg, new T.MeshStandardMaterial({ color: own ? '#cbbcb2' : '#8b7a72', roughness: 1, vertexColors: !!own, flatShading: !own }), touch ? 120 : 260); rocks.frustumCulled = false; scene.add(rocks);
    }
    return {
      scene, view, setup, flash: 0,
      show(b) {
        B = b; cols = b.sides.map(s => col(s.c)); view.d = Math.max(120, B.W * 1.25); view.yaw = 0; view.x = view.z = 0; rings = []; if (pl) { scene.remove(pl, air); pl.geometry.dispose(); }
        const bm = BIOMES[b.biome], r = 260; pl = new T.Mesh(new T.SphereGeometry(r, 96, 64), new T.ShaderMaterial({ uniforms: { a: { value: col(bm.c[1]) }, b: { value: col(bm.c[2]) }, o: { value: col(bm.c[0]) }, l: { value: V(-.62, .62, .36).normalize() }, s: { value: b.biome * 3.7 + 1 } }, vertexShader: 'varying vec3 n;void main(){n=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 n;uniform vec3 a,b,o,l;uniform float s;${NOISE}void main(){vec3 q=n*3.+s;float h=fbm(q+fbm(n*5.+s)*.7)+.16*(fbm(n*22.+s)-.5)+.06*(fbm(n*70.)-.5),dry=fbm(n*4.+s*3.),rg=1.-abs(fbm(n*9.+s)*2.-1.);vec3 a2=mix(vec3(dot(a,vec3(.33))),a,.6)*.62;vec3 land=mix(mix(a2*.6,a2*vec3(1.25,.95,.62),smoothstep(.42,.62,dry)),b*.55,smoothstep(.56,.72,h));land=mix(land,vec3(.3,.26,.22),smoothstep(.86,.97,rg)*.7);land*=.62+.7*fbm(n*46.+s);vec3 c=mix(mix(o*.28,o*.75,smoothstep(.38,.5,h)),land,smoothstep(.492,.505,h));float cw=fbm(n*4.5+s*2.+fbm(n*7.)),cl=smoothstep(.5,.72,cw+.2*(fbm(n*30.)-.5)),cs=smoothstep(.5,.72,fbm((n+l*.012)*4.5+s*2.+fbm((n+l*.012)*7.)));c=mix(c*(1.-.45*cs),vec3(.86,.88,.92),cl*.85);float d=dot(n,l);c*=max(d,0.)*1.5+.012;c+=vec3(1.,.7,.35)*step(.72,h3(floor(n*260.)))*smoothstep(.05,-.25,d)*smoothstep(.5,.62,h)*(1.-cl)*.55;gl_FragColor=vec4(c,1.);}` })); pl.position.set(150, -215, -330);
        air = new T.Mesh(new T.SphereGeometry(r * 1.05, 96, 64), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.BackSide, blending: T.AdditiveBlending, uniforms: { c: { value: col(bm.sky) } }, vertexShader: 'varying vec3 n,w;void main(){n=normalize(position);vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}', fragmentShader: 'varying vec3 n,w;uniform vec3 c;void main(){float f=clamp(-dot(n,normalize(cameraPosition-w))*3.4,0.,1.);gl_FragColor=vec4(c*pow(f,2.4)*smoothstep(-.3,.6,dot(n,normalize(vec3(-.62,.62,.36))))*1.4,1.);}' })); air.position.copy(pl.position); scene.add(pl, air);
        const q = seeded(b.biome + 9), m = new T.Matrix4(); for (let i = 0; i < rocks.count; i++) { const a = q() * 6.28, d = B.W * (.75 + q() * .9), s = .6 + q() ** 3 * 9; m.makeRotationFromEuler(new T.Euler(q() * 6, q() * 6, q() * 6)); m.scale(V(s, s * (.6 + q() * .5), s)); m.setPosition(Math.cos(a) * d, -14 - q() * 34, Math.sin(a) * d); rocks.setMatrixAt(i, m); } rocks.instanceMatrix.needsUpdate = true;
      },
      look() {}, snap() {}, drag(dx, dy) { view.yaw -= dx * .005; view.pitch = Math.max(.16, Math.min(1.35, view.pitch + dy * .004)); }, twist(a) { view.yaw += a; }, zoom(k) { view.d = Math.max(35, Math.min(B.W * 2.2, view.d * k)); },
      tick(dt) {
        if (!B) return; const wide = W2 / H2 < .8 ? 1.35 : 1, d = view.d * wide; let mx = 0, mz = 0, n = 0; for (const u of B.units) { mx += u.x; mz += u.y; n++; } if (n) { view.x += (mx / n - B.W / 2 - view.x) * dt; view.z += (mz / n - B.H / 2 - view.z) * dt; }
        cam.position.set(view.x + Math.sin(view.yaw) * Math.cos(view.pitch) * d, Math.sin(view.pitch) * d, view.z + Math.cos(view.yaw) * Math.cos(view.pitch) * d); cam.up.copy(UP); cam.lookAt(view.x, 0, view.z); cam.fov = 42; cam.near = 1; cam.far = 1600; uni.uHull.value = 1; uni.uNight.value = 0; uni.uK.value = 1;
        const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), s3 = V(); ships.flat().forEach(p => p.begin()); marks.begin(); const foc = new Set(B.orders[0].map(o => o && o.tg).filter(Boolean)); trail += dt; const puff = trail > .045; if (puff) trail = 0;
        for (const u of B.units) { const S = SHIPS[u.k]; if (u.va === undefined) { u.vx = u.x; u.vy = u.y; u.va = u.a; u.bank = 0; } const k = 1 - Math.exp(-dt * 14); u.vx += (u.x - u.vx) * k; u.vy += (u.y - u.vy) * k; const da = Math.atan2(Math.sin(u.a - u.va), Math.cos(u.a - u.va)); u.va += da * k; u.bank += (Math.max(-1.1, Math.min(1.1, -da * 6)) - u.bank) * Math.min(1, dt * 5); const h = u.h + Math.sin(time * .8 + u.id) * .5; m.compose(spos(u.vx, u.vy, h), q.setFromEuler(e.set(0, -u.va, u.k < 2 ? u.bank : 0, 'YXZ')), s3.setScalar(S.r)); ships[u.side][u.k].add(m, cols[u.side]); if (puff && u.k < 6 && (u.k || Math.random() < .55)) sparks.add(spos(u.vx - Math.sin(u.va) * S.r, u.vy + Math.cos(u.va) * S.r, h), V(), u.side ? col('#ff9a6a') : col('#7fd4ff'), S.r * (u.k ? .8 : 1.1), u.k ? .35 : .5); if (B.ab[u.side].shield || foc.has(u)) { m.makeScale(S.r * 1.6, S.r * 1.15, S.r * 1.6); m.setPosition(spos(u.vx, u.vy, h)); marks.add(m, foc.has(u) ? col('#fff') : cols[u.side]); } if (u.k > 1 && u.hp < u.max * .5 && Math.random() < dt * 8) sparks.burst(spos(u.vx + (Math.random() - .5) * S.r, u.vy + (Math.random() - .5) * S.r, h), 2, 3, col('#ff8a3c'), S.r * .7, .7); }
        ships.flat().forEach(p => p.end()); marks.end(); bolts.begin();
        for (const f of B.fx) {
          f.t = (f.t || 0) + dt; if (f.boom) { if (!f.seen) { f.seen = 1; const p = spos(f.x, f.y, f.h), r = f.boom; sparks.burst(p, Math.min(90, 8 + r * 7), 4 + r * 1.8, col('#ff8f3a').multiplyScalar(.75), 1.2 + r * .65, .5 + r * .11); sparks.burst(p, 4 + r, 1 + r * .5, col('#ffcf8a').multiplyScalar(.8), 2 + r * 1.7, .3 + r * .04); if (r > 4) { rings.push({ p, t: 0, r: r * 4, c: col('#8fb8ff').multiplyScalar(.35) }); shake = Math.max(shake, r / 7); on.sound?.('boom', r); } else if (Math.random() < .2) on.sound?.('pop'); } continue; }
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
  function arrow(a, b, c, al) { const mx = (a.x + b.x) / 2 + (b.y - a.y) * .18, my = (a.y + b.y) / 2 - (b.x - a.x) * .18, an = Math.atan2(b.y - my, b.x - mx); cx.globalAlpha = al; cx.strokeStyle = c; cx.lineWidth = 11; cx.lineCap = 'butt'; cx.beginPath(); cx.moveTo(a.x, a.y); cx.quadraticCurveTo(mx, my, b.x - Math.cos(an) * 14, b.y - Math.sin(an) * 14); cx.stroke(); cx.fillStyle = c; cx.beginPath(); cx.moveTo(b.x, b.y); cx.lineTo(b.x - Math.cos(an - .6) * 28, b.y - Math.sin(an - .6) * 28); cx.lineTo(b.x - Math.cos(an + .6) * 28, b.y - Math.sin(an + .6) * 28); cx.fill(); cx.globalAlpha = 1; }
  function bar(x, y, w, k, c) { cx.fillStyle = '#1b0819cc'; cx.fillRect(x - w / 2 - 1, y - 1, w + 2, 6); cx.fillStyle = c; cx.fillRect(x - w / 2, y, w * Math.max(0, Math.min(1, k)), 4); }
  function dial(x, y, r, k, c) { cx.lineWidth = 4; cx.strokeStyle = '#1b0819bb'; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.stroke(); cx.strokeStyle = c; cx.beginPath(); cx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); cx.stroke(); }

  // ---- Input: one finger drags, two pinch and twist, a tap selects ----
  const wkey = () => world.sys[0].n + world.sys.at(-1).n + world.sys.length; // W itself is replaced on every update online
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
    if (raw < 1) { slow += ((raw > .03 ? 1 : 0) - slow) * (raw > .15 ? .1 : .02); if (slow > .7 && ratio > .55) { ratio = Math.max(.55, ratio * .85); slow = .2; resize(); } else if (slow > .75 && high) { high = false; slow = 0; } }
    const k = 9 * dt * 60; if (keys.has('arrowleft') || keys.has('a')) mode.drag(k, 0); if (keys.has('arrowright') || keys.has('d')) mode.drag(-k, 0); if (keys.has('arrowup') || keys.has('w')) mode.drag(0, k); if (keys.has('arrowdown') || keys.has('s')) mode.drag(0, -k); if (keys.has('q')) mode.twist(-dt); if (keys.has('e')) mode.twist(dt);
    starScale.value = H2 * dpr * ratio; mode.tick(dt); shake *= .02 ** dt; if (shake > .01 && !calm) cam.position.add(V(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(shake * (mode === PL ? .12 : 1.6)));
    cam.aspect = W2 / H2; cam.setViewOffset(W2, H2, inset.r / 2, (inset.b - inset.t) / 2, W2, H2); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); post.render(mode.scene, mode.flash);
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W2, H2); if (!GFX.bare) mode.labels(); if (box) { cx.strokeStyle = '#fff'; cx.fillStyle = '#ffffff22'; cx.lineWidth = 1.5; const x = Math.min(box.a.x, box.b.x), y = Math.min(box.a.y, box.b.y); cx.fillRect(x, y, Math.abs(box.a.x - box.b.x), Math.abs(box.a.y - box.b.y)); cx.strokeRect(x, y, Math.abs(box.a.x - box.b.x), Math.abs(box.a.y - box.b.y)); }
  }
  // A ship or soldier rendered once for a button.
  const shots = {};
  function thumb(kind, k, tier, c) {
    const key = kind + k + tier + c; if (shots[key]) return shots[key]; const n = 144, rt = new T.WebGLRenderTarget(n, n, { samples: 4 }), s = new T.Scene(), g = kind === 's' ? shipGeo(k) : kind === 'b' ? model(k + (['market', 'shop', 'school', 'temple', 'fort'].includes(k) ? Math.min(tier, 3) : 0)) || kit(HALL[k](Math.min(tier, 3))) : model(`u${k > 2 ? 0 : k}${tier}`) || kit(TROOP[k > 2 ? 0 : k][tier]), m = new T.InstancedMesh(g, kitMat, 1), l = new T.DirectionalLight('#fff', 4); m.setMatrixAt(0, new T.Matrix4()); m.setColorAt(0, col(c)); m.frustumCulled = false; l.position.set(-2, 4, 3); s.add(m, l, new T.HemisphereLight('#fff', '#806070', 2));
    const q = new T.PerspectiveCamera(30, 1, .1, 50), a = kind === 's' ? [-2.6, 2.3, -3.4] : [1.7, 1.5, 2.6]; q.position.set(...a); q.lookAt(0, kind === 's' ? 0 : k === 1 ? .5 : .36, 0); if (kind === 'u') q.position.multiplyScalar(k ? .95 : .62); if (kind === 'b') { q.position.set(3.4, 3.6, 5.2); q.lookAt(0, .9, 0); } const old = uni.uNight.value, bent = uni.uK.value; uni.uNight.value = 0; uni.uK.value = 1; gl.setRenderTarget(rt); gl.setClearColor(0, 0); gl.clear(); gl.render(s, q); const px = new Uint8Array(n * n * 4); gl.readRenderTargetPixels(rt, 0, 0, n, n, px); gl.setRenderTarget(null); uni.uNight.value = old; uni.uK.value = bent; rt.dispose();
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
    select(s) { Object.assign(sel, s); }, inset(i) { inset = i; }, thumb, quality(h) { high = h; ratio = h ? 1 : .7; slow = 0; resize(); }, get high() { return high; }, within: b => PL.within(b), flat: v => PL.flat(v), get isFlat() { return PL.isFlat; }, views: PL.views, sees: i => PL.sees(i), north: () => PL.up(), omni: false,
  };
})();

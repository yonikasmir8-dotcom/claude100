// Models made in Blender (rocket/blender), loaded once and cloned on demand. Global `Assets`.
const Assets = (() => {
  const kept = {}, H = () => THREE;
  const parts = o => { const p = {}; o.traverse(n => { if (n.name) p[n.name] = n; }); Object.defineProperty(o.userData, 'parts', { value: p, enumerable: false, configurable: true }); return o; }; // hidden from clone(), which copies userData as JSON
  const stock = new WeakMap(); // sprayed material -> the one it came from
  // A missing or broken file must not stop the game: callers check has() and fall back.
  async function load(names, step = () => {}) {
    const L = new (H().GLTFLoader)(); let n = 0;
    await Promise.all(names.filter(a => !kept[a]).map(async a => {
      try { const o = (await L.loadAsync(`assets/${a}.glb`)).scene; o.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; for (const k of ['map', 'normalMap', 'roughnessMap']) if (m.material[k]) m.material[k].anisotropy = 8; } }); kept[a] = parts(o); } catch (e) { console.warn('asset', a, e.message); }
      step(++n, names.length);
    }));
  }
  const has = a => !!kept[a];
  // Respray a clone. colours: {1: main, 2: second, 3: accent} as '#rrggbb'. Chips, rust and dust keep their own colour.
  // finish: 0 matt, 1 gloss. glow: colour for lamps and gauges. Each object gets its own material, so call it on change, not per frame.
  function paint(o, { colors = {}, finish = .4, glow = null } = {}) {
    const { texture, uniform, mix, vec3, float, smoothstep, step, uv, dot } = TSL, T = H(), made = new Map();
    o.traverse(m => {
      if (!m.isMesh) return; const src = stock.get(m.material) || m.material;
      if (!src.map) { if (glow && src.emissive) { m.material = src.clone(); stock.set(m.material, src); m.material.emissive.set(glow); } return; }
      if (!made.has(src)) {
        const n = new T.MeshStandardNodeMaterial(); for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'roughness', 'metalness', 'side']) n[k] = src[k]; n.normalScale.copy(src.normalScale);
        const c = texture(src.map).rgb, r = texture(src.roughnessMap), slot = r.r; let col = c, cov = float(0);
        for (const k of [1, 2, 3]) { const was = src.userData['paint' + k], want = colors[k]; if (!was) continue; const lo = .05 + (k - 1) * .33, on = step(lo - .02, slot).mul(step(slot, lo + .3)), a = on.mul(smoothstep(lo + .03, lo + .2, slot)); cov = cov.add(a); if (!want) continue;
          const w = new T.Color(was), q = new T.Color(want), lum = dot(c, vec3(.3, .59, .11)).div(w.r * .3 + w.g * .59 + w.b * .11 + .002).clamp(0, 1.8); col = mix(col, uniform(q).mul(lum), a); }
        n.colorNode = col; n.roughnessNode = mix(r.g, r.g.mul(1.35 - finish * 1.05), cov.clamp(0, 1)); made.set(src, n); stock.set(n, src);
      }
      m.material = made.get(src);
    });
    return o;
  }
  return { load, has, paint, get: a => parts(kept[a].clone()), part: (a, g) => parts(kept[a].userData.parts[g].clone()), names: a => kept[a].children.map(c => c.name),
    geo: (a, g) => { const m = g ? kept[a].userData.parts[g] : kept[a].children.find(c => c.isMesh); return { geometry: m.geometry, material: m.material }; } };
})();

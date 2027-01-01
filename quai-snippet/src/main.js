// The QUAI snippet: one pod escape, then QUAI's result screen.
{
const LIMIT = 73, films = new WeakMap(), end = document.getElementById('end');
let last = 0, t0 = 0, wonAt = 0, outAt = 0, over = false, cap = 2, slow = 0, seen = 0, out = 0;
const dpr = () => Math.min(devicePixelRatio, cap < 2 ? 1 : 1.5);
const resize = () => { RENDER.setPixelRatio(dpr()); RENDER.setSize(innerWidth, innerHeight); };
addEventListener('resize', resize); resize();
function show(v) {
  const q = Math.min(cap, v.quality ?? (innerWidth < 900 ? 0 : 2));
  let f = films.get(v.scene); if (!f || f.q !== q) films.set(v.scene, f = { q, p: Look.film(RENDER, v.scene, v.camera, { quality: q, shafts: 0 }) });
  const a = innerWidth / innerHeight; if (v.camera.aspect !== a) { v.camera.aspect = a; v.camera.updateProjectionMatrix(); }
  RENDER.toneMappingExposure = Dome.state.where === 'pod' ? 1.75 : 1.12;
  f.p.render();
}
function begin() { end.hidden = true; t0 = wonAt = outAt = out = 0; over = false; if (Dome.active) Dome.stop(); Dome.start({ save: START(), intro: true, from: 'pod', event: null, podOnly: true }, () => {}); }
function finish(score, label) {
  if (over) return; over = true;
  if (window.quai?.end) return window.quai.end({ score, label });
  document.getElementById('result').textContent = `${label}: ${score}`; end.hidden = false; // outside QUAI: offer another go
}
document.getElementById('again').onclick = begin;
addEventListener('pointerdown', () => { Snd.unlock(); Snd.music('dome'); }, { once: true, capture: true });
const loop = now => {
  requestAnimationFrame(loop);
  const real = performance.now(), dt = Math.min(.1, last ? (real - last) / 1000 : 0); last = real; if (!t0) t0 = real;
  if (!Dome.active) return;
  // under about 28 frames a second for two seconds: drop the effects a step
  if (++seen > 40) { slow = dt > .036 ? slow + dt : 0; if (slow > 2 && cap) { cap--; slow = seen = 0; resize(); } }
  let left = dt, v; do { const q = Math.min(.04, left); v = Dome.frame(q); left -= q; } while (left > .001);
  if (v) show(v);
  const t = (real - t0) / 1000, st = Dome.state;
  if (st.where === 'hub') { wonAt ||= t; out += dt; }
  if (wonAt && out > 9 && t > 22) finish(Math.max(0, Math.round(LIMIT - wonAt)), 'Seconds to spare');
  else if (t >= LIMIT) finish(wonAt ? 0 : st.p.next + (st.p.splice >= 1), wonAt ? 'Seconds to spare' : 'Wires fixed');
};
begin(); requestAnimationFrame(loop);
}

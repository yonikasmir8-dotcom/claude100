// The pod chapter on its own: pod.html runs just the opening from dome.js.
{
const films = new WeakMap(), end = document.getElementById('end'); let last = performance.now(), cap = 2, slow = 0, seen = 0;
const resize = () => { RENDER.setPixelRatio(Math.min(devicePixelRatio, cap < 1 ? 1 : innerWidth < 900 ? 1.25 : 1.5)); RENDER.setSize(innerWidth, innerHeight); };
addEventListener('resize', resize); resize();
const show = v => { const q = Math.min(cap, v.quality ?? (innerWidth < 900 ? 0 : 2)); let f = films.get(v.scene); if (!f || f.cam !== v.camera || f.q !== q) films.set(v.scene, f = { cam: v.camera, q, p: Look.film(RENDER, v.scene, v.camera, { quality: q, shafts: v.scene.userData.sun ? v.shafts ?? .5 : 0 }) }); const a = innerWidth / innerHeight; if (v.camera.aspect !== a) { v.camera.aspect = a; v.camera.updateProjectionMatrix(); } f.p.render(); };
const begin = () => { end.hidden = true; Dome.start({ save: START(), intro: true, from: 'pod', event: null, podOnly: true }, () => { end.hidden = false; document.getElementById('again').focus(); }); };
document.getElementById('again').onclick = begin;
for (const [t, d] of [['keydown', true], ['keyup', false]]) addEventListener(t, e => { Snd.unlock(); if (Dome.active) Dome.key(e, d); });
addEventListener('pointerdown', () => Snd.unlock(), true);
const loop = now => {
  requestAnimationFrame(loop); let dt = Math.min(1.5, (now - last) / 1000), v; last = now;
  // below about 28 frames a second for two seconds: step the effects down. The first frames after a change only build shaders, so skip them.
  if (++seen > 40 && !document.hidden) { slow = dt > .036 ? slow + dt : 0; if (slow > 2 && cap) { cap--; slow = seen = 0; resize(); } }
  while (dt > .001 && Dome.active) { const q = Math.min(.04, dt); v = Dome.frame(q); dt -= q; } // small steps keep the wires steady on slow machines
  if (v && Dome.active) show(v);
};
begin(); requestAnimationFrame(loop);
}

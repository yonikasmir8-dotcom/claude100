// The pod chapter on its own: pod.html runs just the opening from dome.js.
{
const films = new WeakMap(), end = document.getElementById('end'); let last = performance.now();
const resize = () => { RENDER.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 900 ? 1.25 : 1.5)); RENDER.setSize(innerWidth, innerHeight); };
addEventListener('resize', resize); resize();
const show = v => { const q = v.quality ?? (innerWidth < 900 ? 0 : 2); let f = films.get(v.scene); if (!f || f.cam !== v.camera || f.q !== q) films.set(v.scene, f = { cam: v.camera, q, p: Look.film(RENDER, v.scene, v.camera, { quality: q, shafts: v.scene.userData.sun ? v.shafts ?? .5 : 0 }) }); const a = innerWidth / innerHeight; if (v.camera.aspect !== a) { v.camera.aspect = a; v.camera.updateProjectionMatrix(); } f.p.render(); };
const begin = () => { end.hidden = true; Dome.start({ save: START(), intro: true, from: 'pod', event: null, podOnly: true }, () => { end.hidden = false; document.getElementById('again').focus(); }); };
document.getElementById('again').onclick = begin;
for (const [t, d] of [['keydown', true], ['keyup', false]]) addEventListener(t, e => { Snd.unlock(); if (Dome.active) Dome.key(e, d); });
addEventListener('pointerdown', () => Snd.unlock(), true);
const loop = now => { requestAnimationFrame(loop); const dt = Math.min(.1, (now - last) / 1000); last = now; if (Dome.active) { const v = Dome.frame(dt); if (v) show(v); } };
begin(); requestAnimationFrame(loop);
}

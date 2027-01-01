{
const $ = id => document.getElementById(id), KEY = 'bottle-to-warp';
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
let save = { open: 3, record: 0, stack: ['cap', 'bottle', 'nozzle'] };
try {
  const s = JSON.parse(localStorage.getItem(KEY));
  if (s && s.open >= 3 && s.record >= 0 && P[s.stack?.[0]]?.kind === 'pod' && s.stack.every(id => P[id])) save = s;
} catch { /* no saved game, or storage is off */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* play on without saving */ } };

const renderer = new T.WebGLRenderer({ antialias: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true;
document.body.prepend(renderer.domElement);
const scene = new T.Scene(), cam = new T.PerspectiveCamera(45, 1, .05, 12000), ground = makeGround(), marks = LANDMARKS();
const sun = new T.DirectionalLight('#fff4dd', 2.6), fill = new T.HemisphereLight('#dff1ff', '#6a8a50', 1.7);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
scene.add(sky, ground, sun, sun.target, fill, ...marks.map(l => l.o));

// exhaust puffs
const puffs = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshLambertMaterial({ emissive: '#fff', emissiveIntensity: .12 }), 260), puff = Array.from({ length: 260 }, () => ({ life: 0 }));
puffs.frustumCulled = false; scene.add(puffs); let nextPuff = 0;
for (let i = 0; i < 260; i++) puffs.setColorAt(i, new T.Color('#fff'));
// speed streaks
const streakPos = new Float32Array(240 * 6), streakAt = Array.from({ length: 240 }, () => { const a = Math.random() * 6.28, r = .7 + Math.random() * 2.2; return [Math.cos(a) * r, Math.random() * 4 - 2, Math.sin(a) * r - .6]; });
const streaks = new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(streakPos, 3)), new T.LineBasicMaterial({ color: '#fff', transparent: true, opacity: .5 }));
streaks.frustumCulled = false; scene.add(streaks);

// part pictures for the tray
const pics = (() => {
  const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }), s = new T.Scene(), c = new T.PerspectiveCamera(30, 1, .1, 50), out = {};
  r.setSize(168, 168); const l = sun.clone(); l.position.set(3, 4, 5); s.add(l, fill.clone());
  for (const p of PARTS) { const o = shape(p.id), b = new T.Sphere(); new T.Box3().setFromObject(o).getBoundingSphere(b); c.position.copy(b.center).add(new T.Vector3(.5, .45, 1).setLength(b.radius * 3.9)); c.lookAt(b.center); s.add(o); r.render(s, c); out[p.id] = r.domElement.toDataURL(); s.remove(o); }
  r.dispose(); r.forceContextLoss(); return out;
})();

let mode = 'build', sel = -1, past = [], ship, flight, flames = [], debris = [], dist = 8, yaw = .35, pitch = .08, mid = 2, keys = {}, toastAt = 0, passed = 0, shiftY = 0;
const pivot = new T.Group(); scene.add(pivot);
const free = o => o.traverse(m => { m.geometry?.dispose(); [m.material].flat().forEach(x => { x?.map?.dispose(); x?.dispose(); }); });

function rebuild() {
  if (ship) { pivot.remove(ship.root); free(ship.root); }
  ship = buildRocket(save.stack); ship.root.position.set(0, 0, 0); pivot.add(ship.root);
}
const change = f => { past.push([...save.stack]); if (past.length > 50) past.shift(); f(save.stack); store(); draw(); };

function add(id) {
  const p = P[id];
  if (p.kind === 'pod') return save.stack[0] !== id && change(s => { s[0] = id; });
  if (save.stack.length >= MAX_PARTS) return;
  change(s => { const i = sel > 0 ? sel + 1 : s.length; s.splice(i, 0, id); if (sel > 0) sel = i; });
}
const stat = p => p.kind === 'tank' ? `${fmtKg(p.fuel)} fuel, ${fmtKg(p.m)} empty` : p.kind === 'pod' ? `Lasts ${fmtTime(p.life)}, ${fmtKg(p.m)}` : p.kind === 'fins' ? `Steadier flight, ${fmtKg(p.m)}`
  : p.warp ? `${num(p.warp)} × light speed` : `Lifts ${fmtKg(p.f / 9.81)}, exhaust ${fmtSpeed(p.ve)}`;
const KINDS = { engine: 'Engines', tank: 'Tanks', pod: 'Noses', fins: 'Fins', boost: 'Boosters' };

function draw() {
  const open = PARTS.slice(0, save.open), nextP = PARTS[save.open], { stack } = save;
  if (sel >= stack.length) sel = -1;
  $('best').textContent = save.record ? `Record: ${fmtDist(save.record)}` : 'Build it, then press Launch';
  $('parts').innerHTML = Object.entries(KINDS).map(([k, title]) => { const a = open.filter(p => p.kind === k).reverse(); return a.length ? `<h3>${title}</h3>` + a.map(p => `<button class="part" data-id="${p.id}" ${k !== 'pod' && stack.length >= MAX_PARTS ? 'disabled' : ''}><img alt="" src="${pics[p.id]}"><span><b>${p.name}</b><small>${stat(p)}</small><small class="note">${p.note}</small></span></button>`).join('') : ''; }).join('');
  $('next').innerHTML = nextP ? `<b>${save.open} of ${PARTS.length} parts</b><small>${save.record ? 'Beat your record for a new one.' : 'Any launch wins a new one.'} Go past ${fmtDist(PARTS.find(p => p.at > save.record)?.at || save.record)} for more.</small>` : `<b>Every part found</b><small>${save.record < PLACES.at(-1)[0] ? 'Now reach the edge of the universe.' : 'You have seen the edge of the universe.'}</small>`;
  // stage headings
  const st = stagesOf(stack), pod = P[stack[0]]; let n = st.length, seenEngine = true, html = '';
  stack.forEach((id, i) => {
    const p = P[id];
    if (i && (i === 1 || (p.kind === 'tank' && seenEngine))) { n--; seenEngine = false; const s = st[n], tw = liftOf(s, massOf(st, n, pod)); html += `<li class="stage"><b>Stage ${n + 1}</b><small>${!s.engines.length ? 'No engine yet' : s.warp ? `Faster than light for ${fmtTime(Math.min(s.fuel / s.mdot, pod.life))}` : `Push ${num(tw)} × weight, burns ${fmtTime(s.fuel / s.mdot)}`}</small></li>`; }
    if (p.kind === 'engine') seenEngine = true;
    html += `<li class="row"><button data-i="${i}" aria-pressed="${i === sel}">${p.name}</button></li>`;
  });
  $('stack').innerHTML = html;
  const why = problem(stack); $('why').textContent = why; $('launch').disabled = !!why;
  $('up').disabled = sel < 2; $('down').disabled = sel < 1 || sel > stack.length - 2; $('del').disabled = sel < 1; $('undo').disabled = !past.length;
  rebuild();
  const pick = ship.root.children.flatMap(c => c.children).find(o => o.userData.i === sel && sel >= 0);
  pick?.traverse(m => { if (m.material?.emissive) { m.material = m.material.clone(); m.material.emissive.set('#ffb000'); m.material.emissiveIntensity = .35; } });
}
// keep keyboard focus when a list is redrawn
const refocus = (sel, f) => { f(); document.querySelector(sel)?.focus({ preventScroll: true }); };
$('parts').onclick = e => { const b = e.target.closest('[data-id]'), y = $('parts').scrollTop; if (b) { refocus(`[data-id=${b.dataset.id}]`, () => add(b.dataset.id)); $('parts').scrollTop = y; } };
const choose = i => { const y = $('stack').scrollTop; sel = sel === i ? -1 : i; draw(); $('stack').scrollTop = y; };
$('stack').onclick = e => { const b = e.target.closest('[data-i]'); if (b) refocus(`[data-i="${b.dataset.i}"]`, () => choose(+b.dataset.i)); };
const move = d => change(s => { [s[sel], s[sel + d]] = [s[sel + d], s[sel]]; sel += d; });
$('up').onclick = () => move(-1); $('down').onclick = () => move(1);
$('del').onclick = () => change(s => { s.splice(sel, 1); if (sel >= s.length) sel = s.length > 1 ? s.length - 1 : -1; });
$('undo').onclick = () => { save.stack = past.pop(); store(); draw(); };
$('launch').onclick = launch; $('again').onclick = () => { $('done').hidden = true; $('build').hidden = false; $('hud').hidden = true; mode = 'build'; clear(); draw(); $('launch').focus(); };

function clear() { for (const d of debris) { scene.remove(d.g); free(d.g); } debris = []; for (const p of puff) p.life = 0; flames = []; }
function launch() {
  sel = -1; rebuild(); clear(); keys = {}; passed = 0;
  flight = newFlight(save.stack); mode = 'fly'; light();
  $('build').hidden = true; $('hud').hidden = false; $('drop').hidden = flight.stages.length < 2; $('drop').focus();
}
function light() {
  const s = ship.stages[flight.i]; flames = [];
  for (const j of s.jets) { const f = flame(j); f.userData.main = true; s.g.add(f); flames.push(f); }
  s.boosters.forEach((b, k) => { for (const j of b.userData.jets) { const f = flame(j); f.userData.booster = k; s.g.add(f); flames.push(f); } });
}
function shed(obj, v) { // detach a piece and let it fall
  scene.attach(obj); debris.push({ g: obj, v: new T.Vector3((Math.random() - .5) * 2 + v, 0, (Math.random() - .5) * 2), r: Math.random() - .5, t: 0 });
}
let shown = 0;
function syncStages() { // the physics may drop a stage by itself
  while (shown < flight.i) { shed(ship.stages[shown].g, 0); shown++; light(); say(`Stage ${shown + 1}`); }
  const s = flight.stages[flight.i], g = ship.stages[flight.i];
  s.boosters.forEach((b, k) => { const o = g.boosters[k]; if (b.fuel <= 0 && o && !o.userData.gone) { o.userData.gone = true; for (const f of flames) if (f.userData.booster === k) f.visible = false; shed(o, k % 2 ? 3 : -3); } });
}
const say = t => { $('toast').textContent = t; $('toast').classList.add('on'); toastAt = 1.8; };

function finish() {
  const { max, end } = flight, old = save.record, was = save.open, place = PLACES.filter(p => p[0] <= max).pop(), won = max >= PLACES.at(-1)[0];
  save.open = unlockCount(save.open, max, old); save.record = Math.max(old, max); store();
  const fresh = PARTS.slice(was, save.open);
  $('cause').textContent = won ? 'There is nothing further out.' : { top: 'Out of fuel and falling back.', life: flight.pod.life < 1e5 ? 'The battery ran out, so tracking stopped.' : 'The ship ran out of supplies.', ground: 'Back on the ground.', pad: 'It never left the pad.' }[end];
  $('result').textContent = fmtDist(max);
  $('versus').textContent = (place ? `${max > 1e8 ? 'Farther' : 'Higher'} than ${place[1]}. ` : '') + (max > old ? (old ? `New record. The old one was ${fmtDist(old)}.` : 'Your first record.') : `The record is still ${fmtDist(old)}.`) + (fresh.length ? ` You won ${fresh.length === 1 ? 'a new part' : fresh.length + ' new parts'}.` : '');
  $('won').innerHTML = fresh.map(p => `<div class="won"><img alt="" src="${pics[p.id]}"><b>${p.name}</b><small>${p.note}</small></div>`).join('');
  $('pads').hidden = true; $('done').hidden = false; $('done').scrollTop = 0; $('again').focus(); mode = 'done'; shown = 0; $('toast').classList.remove('on');
}

// input
const press = (k, on) => { keys[k] = on; };
const MAP = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', f: 'fast', F: 'fast' };
addEventListener('keydown', e => { if (mode !== 'fly') return; if (MAP[e.key]) { press(MAP[e.key], true); e.preventDefault(); } if (e.key === ' ') { e.preventDefault(); if (!e.repeat) dropStage(flight); } });
addEventListener('keyup', e => { if (MAP[e.key]) press(MAP[e.key], false); if (e.key === ' ' && mode === 'fly') e.preventDefault(); });
addEventListener('blur', () => { keys = {}; });
for (const k of ['left', 'right', 'fast']) { const b = $(k); b.onpointerdown = e => { b.setPointerCapture(e.pointerId); press(k, true); }; b.onpointerup = b.onpointercancel = () => press(k, false); b.oncontextmenu = e => e.preventDefault(); }
$('drop').onclick = () => mode === 'fly' && dropStage(flight);
let drag = null; const cv = renderer.domElement;
cv.onpointerdown = e => { drag = { x: e.clientX, y: e.clientY, far: 0 }; cv.setPointerCapture(e.pointerId); };
cv.onpointermove = e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.far += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY; yaw -= dx * .008; pitch = Math.max(.02, Math.min(1.2, pitch + dy * .005)); };
cv.onpointercancel = () => { drag = null; };
cv.onpointerup = e => {
  if (drag && drag.far < 6 && mode === 'build') { // click a part on the rocket to select it
    const r = new T.Raycaster(); r.setFromCamera(new T.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam);
    let o = r.intersectObject(pivot, true)[0]?.object; while (o && o.userData.i === undefined) o = o.parent;
    if (o) choose(o.userData.i); else if (sel >= 0) choose(sel);
  }
  drag = null;
};
const resize = () => { renderer.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); };
addEventListener('resize', resize); resize();

const V = new T.Vector3(), M = new T.Matrix4(), Q = new T.Quaternion(), K = new T.Color(), ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
function emit(dt, h) {
  const size = ship.H * .03 + .1, smoke = h < 4e4;
  for (const f of flames) if (f.visible && Math.random() < dt * 90 / Math.sqrt(flames.length)) {
    const p = puff[nextPuff++ % puff.length]; f.getWorldPosition(V); p.x = V.clone();
    p.v = new T.Vector3((Math.random() - .5) * 2, -7, (Math.random() - .5) * 2).multiplyScalar(size * 2).applyQuaternion(pivot.quaternion); p.life = p.full = smoke ? 1.1 : .5; p.size = size * (smoke ? 1.5 : .8);
    p.color = Math.random() < .3 || !smoke ? f.children[0].material.color : K.set('#f3f1ec').clone(); puffs.setColorAt((nextPuff - 1) % puff.length, p.color); puffs.instanceColor.needsUpdate = true;
  }
}

let lastT = performance.now(), acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.1, (now - lastT) / 1000); lastT = now;
  if (mode === 'fly') {
    acc += dt * (keys.fast ? 4 : 1);
    while (acc > 1 / 60) { acc -= 1 / 60; step(flight, 1 / 60, (keys.right ? 1 : 0) - (keys.left ? 1 : 0)); syncStages(); }
    if (flight.end) finish();
  }
  const flying = mode !== 'build', f = flight, h = flying ? f.h : 0, s = flying && f.stages[f.i], burning = mode === 'fly' && f.burning;
  const narrow = innerWidth <= 900, lowY = flying ? ship.stages[f.i].jets.reduce((m, j) => Math.min(m, j.y), 0) + ship.H : 0, len = ship.H - lowY;

  // the ship turns about the middle of what is left of it
  mid = ease(mid, lowY + len / 2, 4, dt); pivot.position.y = mid; ship.root.position.y = -mid; pivot.quaternion.setFromAxisAngle(V.set(Math.sin(yaw), 0, Math.cos(yaw)), flying ? -f.tilt : 0); // lean is always left or right on screen
  const fit = Math.max(len * 1.15, 3.5) + (flying ? len * .6 : .6), frac = narrow && !flying ? .40 : flying ? .85 : .78;
  dist = ease(dist, fit / frac / 2 / Math.tan(Math.PI / 8) * (narrow ? Math.max(1, .55 / cam.aspect) : 1), 3, dt);
  if (!flying && !drag && !calm) yaw += dt * .06;
  const shake = burning && !calm ? Math.exp(-h / 2e4) * dist * .0025 : 0;
  cam.position.set(Math.sin(yaw) * Math.cos(pitch) * dist, Math.max(.3, mid + Math.sin(pitch) * dist), Math.cos(yaw) * Math.cos(pitch) * dist);
  cam.position.x += (Math.random() - .5) * shake; cam.position.y += (Math.random() - .5) * shake;
  cam.lookAt(0, mid, 0);
  shiftY = narrow && !flying ? innerHeight * .26 : mode === 'done' ? innerHeight * .2 : 0; cam.setViewOffset(innerWidth, innerHeight, 0, shiftY, innerWidth, innerHeight);

  // surroundings; everything that passes is placed relative to the camera's heading so it stays in view
  const near = h < 6000; ground.visible = near; ground.position.y = -h;
  const u = sky.material.uniforms, lg = Math.log10(h + 1), cl = (a, b) => Math.max(0, Math.min(1, (lg - a) / (b - a))), lean = cl(5, 6.8);
  sky.position.copy(cam.position); u.air.value = Math.exp(-h / 16e3); u.sinA.value = R / (R + h); u.land.value = cl(4, 5.2); u.deep.value = cl(14, 18); u.blue.value = flying && f.ftl ? 1 : 0;
  const back = V.set(-Math.sin(yaw), 0, -Math.cos(yaw)), side = new T.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  u.down.value.set(0, -1, 0).addScaledVector(back, lean * 2.2).addScaledVector(side, -lean * .7).normalize();
  for (const l of marks) {
    const y = flying && h > 1 ? Math.log(l.at / h) : 9; l.o.visible = Math.abs(y) < 2.6; if (!l.o.visible) continue;
    const far = dist * 1.2; l.o.position.set(0, mid + y * 1.6 * far, 0).addScaledVector(side, l.x * far * Math.min(1, .45 + cam.aspect * .4)).addScaledVector(back, -l.z * far); l.o.scale.setScalar(l.s * far * .6); if (!l.tilt) l.o.rotation.y += dt * .15; else l.o.rotation.z += dt * .08;
  }
  // shadows cover the rocket only
  const sh = Math.max(12, ship.H * 1.1); sun.position.set(sh * .9, mid + sh * 1.4, sh); sun.target.position.set(0, mid, 0); const sc = sun.shadow.camera;
  if (sc.right !== sh) { sc.left = sc.bottom = -sh; sc.right = sc.top = sh; sc.far = sh * 5; sc.updateProjectionMatrix(); }
  fill.intensity = .7 + u.air.value;

  // exhaust
  for (const j of flames) {
    const k = j.userData.booster; j.visible = burning && (k === undefined ? s.fuel > 0 && (!s.warp || f.ftl) : s.boosters[k].fuel > 0);
    j.scale.set(1, (.75 + Math.random() * .35) * (f?.ftl ? 2.5 : 1), 1);
  }
  if (burning) emit(dt, h);
  puff.forEach((p, i) => {
    if (p.life > 0) { p.life -= dt; p.x.addScaledVector(p.v, dt); if (p.x.y < .2 - h) { p.x.y = .2 - h; p.v.x = (p.v.x || .1) + Math.sign(p.v.x) * dt * 20; p.v.y = 0; } }
    const k = p.life > 0 ? p.life / p.full : 0; M.compose(p.life > 0 ? p.x : V.set(0, 0, 0), Q, new T.Vector3().setScalar(k ? p.size * Math.sin(Math.min(1, 1.15 - k) * 2.6) * Math.min(1, k * 2.5) : 0)); puffs.setMatrixAt(i, M);
  });
  puffs.instanceMatrix.needsUpdate = true;
  for (const d of debris) { d.t += dt; d.v.y -= ship.H * .7 * dt; d.g.position.addScaledVector(d.v, dt); d.g.rotation.x += d.r * dt; d.g.rotation.z += d.r * dt; d.g.visible = d.t < 5; }

  // streaks: length follows the log of speed
  const sp = flying && mode === 'fly' ? Math.max(0, Math.log10(Math.abs(f.v) + 1) - 1.3) : 0; streaks.visible = sp > 0 && !calm;
  if (streaks.visible) {
    const len2 = Math.min(1.6, sp * sp * .012) * (f.ftl ? 1.8 : 1), vel = Math.min(9, sp * .7) * (f.ftl ? 2 : 1);
    streakAt.forEach((p, i) => { p[1] -= vel * dt; if (p[1] < -2.4) p[1] += 4.8; const o = i * 6; streakPos[o] = streakPos[o + 3] = p[0] * dist * .6; streakPos[o + 2] = streakPos[o + 5] = p[2] * dist * .6; streakPos[o + 1] = mid + p[1] * dist * .5; streakPos[o + 4] = streakPos[o + 1] + len2 * dist * .5; });
    streaks.geometry.attributes.position.needsUpdate = true; streaks.material.color.set(f.ftl ? s.engines[0].jet : '#ffffff'); streaks.material.opacity = f.ftl ? .9 : .4;
  }

  if (mode === 'fly') {
    while (passed < PLACES.length && f.h >= PLACES[passed][0]) { if (PLACES[passed][0] >= 90) say(`Passed ${PLACES[passed][1]}`); passed++; }
    if ((toastAt -= dt) < 0) $('toast').classList.remove('on');
    $('alt').textContent = fmtDist(f.h); $('speed').textContent = fmtSpeed(f.v) + (Math.abs(f.tilt) > .35 ? `, leaning ${f.tilt > 0 ? 'right' : 'left'}` : '');
    $('clock').textContent = `Flight time ${fmtTime(f.T)}` + (f.warp > 1.5 ? `, sped up ${num(Math.round(f.warp))} ×` : '');
    $('fuel').firstChild.style.width = s.fuel / s.fuel0 * 100 + '%';
    $('stg').textContent = s.warp && s.fuel > 0 && !f.ftl ? 'Engine starts past 1 million km' : `Stage ${f.i + 1} of ${f.stages.length}${s.fuel > 0 ? '' : ', empty'}`;
    $('goal').textContent = `${passed < PLACES.length ? `Next: ${PLACES[passed][1]}, ${fmtDist(PLACES[passed][0])}` : 'Nothing left to pass'}${save.record ? `\nRecord: ${fmtDist(save.record)}` : ''}`;
    $('drop').disabled = f.i >= f.stages.length - 1; $('pads').hidden = false;
  }
  renderer.render(scene, cam);
}
draw(); requestAnimationFrame(frame);
}

// The shed, the rocket flight, and the glue between the other modes.
(() => {
const $ = id => document.getElementById(id), KEY = 'savior', calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

// ---- saved game ----
const fresh = () => { const s = { ...START(), ...Bench.starter(), garage: Garage.starter() }; return s; };
let save = fresh();
try {
  const s = JSON.parse(localStorage.getItem(KEY)), old = JSON.parse(localStorage.getItem('bottle-to-warp'));
  if (s?.v === 2 && s.stack.every(id => P[id]) && P[s.stack[0]].kind === 'pod') save = { ...save, ...s };
  else if (old?.record > 0) { save.record = old.record; save.open = Math.max(3, PARTS.filter(p => p.at <= old.record).length); } // the first version of the game: keep its record and blueprints
} catch { /* no saved game, or storage is off */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* play on without saving */ } };

// ---- rendering ----
const renderer = RENDER, envMap = (() => { const g = new T.PMREMGenerator(renderer), t = g.fromScene(new T.RoomEnvironment(), .04).texture; g.dispose(); return t; })();
Look.preset('desert'); const LIGHT = [5.5, 0, 1.25];
const scene = Look.makeScene(), indoors = new T.Scene(), cam = new T.PerspectiveCamera(42, 1, .05, 12000); scene.environment = indoors.environment = envMap; scene.environmentIntensity = .35; indoors.environmentIntensity = .5; indoors.background = new T.Color('#0a0806');
Look.lights(scene, 'desert'); const sun = scene.userData.sun, fill = scene.userData.sky, airFog = scene.fogNode;
const films = new WeakMap(), quality = () => innerWidth < 900 ? 0 : save.quality ?? 2;
// One film chain per scene and camera, built the first time it is shown.
function show(sc, c, o = {}) { const q = o.quality ?? quality(); let f = films.get(sc); if (!f || f.cam !== c || f.q !== q) { if (!sc.environment) { sc.environment = envMap; sc.environmentIntensity = .35; } f = { cam: c, q, p: Look.film(renderer, sc, c, { quality: q, shafts: sc.userData.sun ? o.shafts ?? .5 : 0 }) }; films.set(sc, f); } f.p.render(); }
const resize = () => { renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 900 ? 1.25 : 1.5)); renderer.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); };
addEventListener('resize', resize); resize();

const ground = makeGround(), shed = makeShed(), marks = LANDMARKS(), rock = rockModel(3), skyM = makeSky();
scene.add(skyM, ground, rock, ...marks.map(l => l.o)); indoors.add(shed.group);

// smoke and fire: soft sprites with their own noise, premultiplied so one draw mixes glow and smoke
const N = 700, puff = Array.from({ length: N }, () => ({ life: 0, x: new T.Vector3(), v: new T.Vector3(), c: new T.Color() })); let nextPuff = 0;
const pPos = new Float32Array(N * 4), pCol = new Float32Array(N * 4), pA = new T.InstancedBufferAttribute(pPos, 4), pC = new T.InstancedBufferAttribute(pCol, 4); pA.setUsage(T.DynamicDrawUsage); pC.setUsage(T.DynamicDrawUsage);
const pMat = new T.SpriteNodeMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor });
{ const { Fn, instancedBufferAttribute, uv, length, texture, smoothstep, vec2, vec4, mix, float, instanceIndex, hash, sign, abs } = TSL, a = instancedBufferAttribute(pA), c = instancedBufferAttribute(pC);
  pMat.positionNode = a.xyz; pMat.scaleNode = a.w;
  pMat.outputNode = Fn(() => { const q = uv().sub(.5).mul(2), m = texture(Look.tex()[0], uv().mul(.35).add(vec2(hash(instanceIndex), hash(instanceIndex.add(50))))).x, al = smoothstep(1, .15, length(q).add(m.mul(.9)).sub(.35)).mul(abs(c.w)).toVar(), glow = smoothstep(0, -.0001, c.w); const k = c.xyz.mul(mix(smoothstep(-.9, .9, q.y.sub(q.x.mul(.3))).mul(.5).add(.62).add(m.mul(.15)), float(1), glow)); return vec4(k.mul(al), al.mul(float(1).sub(glow))); })(); }
const puffs = new T.Sprite(pMat); puffs.count = N; puffs.frustumCulled = false; puffs.renderOrder = 5; scene.add(puffs);
function spray(x, v, size, life, color, add = 0, alpha = .55, grow = 2) { const p = puff[nextPuff++ % N]; p.x.copy(x); p.v.copy(v); p.size = size; p.life = p.full = life; p.c.set(color); p.add = add; p.alpha = alpha; p.grow = grow; }
const R3 = k => new T.Vector3((Math.random() - .5) * k, (Math.random() - .5) * k, (Math.random() - .5) * k);
function blast(x, s) { for (let i = 0; i < 130; i++) { const hot = i < 70; spray(x, R3(s * (hot ? 5 : 3)), s * (.3 + Math.random() * .5), .5 + Math.random() * (hot ? .8 : 2), hot ? ['#ffb050', '#ff6a20', '#fff0c0'][i % 3] : '#4a423c', hot ? 1 : 0, hot ? 1 : .5); } shake = 1; }
// speed streaks
const streakPos = new Float32Array(240 * 6), streakAt = Array.from({ length: 240 }, () => { const a = Math.random() * 6.28, r = .7 + Math.random() * 2.2; return [Math.cos(a) * r, Math.random() * 4 - 2, Math.sin(a) * r - .6]; });
const streaks = new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(streakPos, 3)), new T.LineBasicMaterial({ color: '#fff', transparent: true, opacity: .5, fog: false }));
streaks.frustumCulled = false; scene.add(streaks);

// part pictures, drawn by the main renderer and copied out
const pics = (() => {
  const s = new T.Scene(), c = new T.PerspectiveCamera(30, 1, .1, 80), out = {}, cv = document.createElement('canvas'), x = cv.getContext('2d'), size = new T.Vector2(), pr = renderer.getPixelRatio(); renderer.getSize(size); cv.width = cv.height = 150;
  renderer.setPixelRatio(1); renderer.setSize(150, 150, false); s.background = new T.Color('#123440'); s.environment = envMap; const l = new T.DirectionalLight('#fff0dd', 2.5); l.position.set(3, 4, 5); s.add(l);
  for (const p of PARTS) { const o = shape(p.id), b = new T.Sphere(); new T.Box3().setFromObject(o).getBoundingSphere(b); c.position.copy(b.center).add(new T.Vector3(.5, .45, 1).setLength(b.radius * 3.9)); c.lookAt(b.center); s.add(o); renderer.render(s, c); x.drawImage(renderer.domElement, 0, 0, 150, 150); out[p.id] = cv.toDataURL('image/webp'); s.remove(o); }
  renderer.setPixelRatio(pr); renderer.setSize(size.x, size.y); return out;
})();

// ---- shared state ----
let mode = 'build', sel = -1, past = [], tab = 'engine', ship, noseLow = 0, flight, flames = [], debris = [], dist = 8, yaw = .3, pitch = .06, mid = 2, keys = {}, toastAt = 0, passed = 0, shown = 0, shake = 0, chute = null, countT = 0, countN = 0, sub = null, endT = 0;
const pivot = new T.Group(), glowS = shockglow(); indoors.add(pivot); scene.add(glowS); glowS.visible = false;
const free = o => o.traverse(m => m.geometry?.dispose()); // materials and textures are shared and kept
const busy = () => !$('box').hidden || !$('talk').hidden || Bench.active || Garage.active || mode !== 'build';

function rebuild() {
  if (ship) { pivot.remove(ship.root); free(ship.root); }
  if (chute) { pivot.remove(chute); chute = null; }
  ship = buildRocket(save.stack); pivot.add(ship.root); pivot.quaternion.identity(); ship.root.position.set(0, 0, 0); ship.root.visible = true;
  noseLow = new T.Box3().setFromObject(ship.nose).min.y;
}
const change = f => { past.push([...save.stack]); if (past.length > 50) past.shift(); f(save.stack); store(); draw(); };
function add(id) {
  const p = P[id]; Snd.click();
  if (p.kind === 'pod') return save.stack[0] !== id && change(s => { s[0] = id; });
  if (save.stack.length >= MAX_PARTS) return Snd.deny();
  change(s => { const i = sel > 0 ? sel + 1 : PAY.includes(p.kind) ? 1 : s.length; s.splice(i, 0, id); if (sel > 0) sel = i; });
}
const stat = p => ({
  tank: () => `${fmtKg(p.fuel)} fuel, ${fmtKg(p.m)} empty`, pod: () => `Lasts ${fmtTime(p.life)}, ${fmtKg(p.m)}${p.crew ? `, seats ${p.crew}` : ''}`, fins: () => `Steadier flight, ${fmtKg(p.m)}`,
  chute: () => `Opens below ${p.vmax} m/s, ${fmtKg(p.m)}`, shield: () => `Heat rating ${p.heat}, ${fmtKg(p.m)}`, rover: () => fmtKg(p.m), sci: () => `Data × ${p.mult}, ${fmtKg(p.m)}`,
}[p.kind] || (() => p.warp ? `${num(p.warp)} × light speed` : `Lifts ${fmtKg(p.f / 9.81)}, exhaust ${fmtSpeed(p.ve)}${p.solid ? ', no throttle' : ''}`))();
const TABS = { engine: ['Engines', ['engine']], tank: ['Tanks', ['tank']], pod: ['Noses', ['pod']], fins: ['Fins, boosters', ['fins', 'boost']], chute: ['Recovery', ['chute', 'shield']], rover: ['Payload', ['rover', 'sci']] };
const guideStats = () => save.rigs.guide ? Bench.stats(save.rigs.guide, 'guide') : null;

function draw() {
  const { stack, stock } = save, nextP = PARTS[save.open], g = STORY[save.track], th = save.threat && THREATS.find(t => t.id === save.threat.id);
  if (sel >= stack.length) sel = -1;
  $('cash').textContent = fmtCash(save.cash); $('people').textContent = save.people; $('days').textContent = save.domeUp ? 'not needed' : save.days + ' days'; $('day').textContent = save.day;
  $('wind').textContent = Math.abs(save.wind) > 8 ? `Storm, ${Math.abs(save.wind)} m/s` : Math.abs(save.wind) > 4 ? `Windy, ${Math.abs(save.wind)} m/s` : 'Calm air';
  const fc = filterCost(save); $('filters').hidden = save.domeUp; $('filters').textContent = `5 more days of air, ${fmtCash(fc)}`; $('filters').disabled = save.cash < fc; $('mute').textContent = Snd.muted ? 'Sound off' : 'Sound on';
  $('aim').textContent = g ? `${Story.missions[save.track]}: ${g.goal}` : save.ended ? 'Mankind is safe. Go wherever you like.' : 'Choose a mission';
  $('threat').hidden = !th; if (th) $('threat').textContent = `${th.name}: ${save.threat.left} day${save.threat.left === 1 ? '' : 's'} left. ${th.goal}.`;
  $('tabs').innerHTML = Object.entries(TABS).map(([k, [n]]) => `<button data-tab="${k}" aria-pressed="${k === tab}">${n}</button>`).join('');
  const list = PARTS.filter((p, i) => TABS[tab][1].includes(p.kind) && (i < save.open || stock[p.id])).reverse();
  $('parts').innerHTML = list.map(p => `<button class="part" data-id="${p.id}" ${p.kind !== 'pod' && stack.length >= MAX_PARTS ? 'disabled' : ''}><img alt="" src="${pics[p.id]}"><span><b>${p.name}</b><small><i>${fmtCash(p.cost)}</i>${stock[p.id] ? `, ${stock[p.id]} in stock` : ''}</small><small>${stat(p)}</small><small class="note">${p.note}</small></span></button>`).join('') || '<p>No blueprints here yet.</p>';
  $('next').innerHTML = nextP ? `<small>${save.open} of ${PARTS.length} blueprints. Every new height record wins one${save.record ? `. Record: ${fmtDist(save.record)}` : ''}.</small>` : `<small>Every blueprint found. Record: ${fmtDist(save.record)}.</small>`;
  const st = stagesOf(stack), pm = payMass(stack), pay = payloadOf(stack).length, left = { ...stock }; let n = st.length, seen = true, html = '';
  stack.forEach((id, i) => {
    const p = P[id];
    if (i === 1 && pay) html += '<li class="stage"><b>Packed under the nose</b></li>';
    if (i > pay && (i === pay + 1 || (p.kind === 'tank' && seen))) { n--; seen = false; const s = st[n], tw = liftOf(s, massOf(st, n, pm)); html += `<li class="stage"><b>Stage ${n + 1}</b><small>${!s.engines.length ? 'No engine yet' : s.warp ? `Faster than light for ${fmtTime(Math.min(s.fuel / s.mdot, P[stack[0]].life))}` : `Push ${num(tw)} × weight, burns ${fmtTime(s.fuel / s.mdot)}`}</small></li>`; }
    if (p.kind === 'engine') seen = true;
    const own = left[id] > 0; if (own) left[id]--;
    html += `<li class="row"><button data-i="${i}" aria-pressed="${i === sel}"><span>${p.name}</span><small>${own ? 'in stock' : fmtCash(p.cost)}</small></button></li>`;
  });
  $('stack').innerHTML = html;
  const why = missionProblem(save), c = needs(save).cost, pod = P[stack[0]], all = pod.crew === 120;
  $('crewl').hidden = !pod.crew || all; $('crew').checked = save.crew; $('crewl').lastChild.textContent = `Send ${Math.min(pod.crew || 0, save.people)} people: grants × 1.5`;
  $('loadl').hidden = !payloadOf(stack).some(p => p.moon) || !Object.values(save.mats).some(Boolean); $('load').checked = !!save.load;
  $('why').textContent = why || (all ? 'Everyone alive is aboard this rocket.' : ''); $('launch').disabled = !!why; $('launch').textContent = c ? `Launch, ${fmtCash(c)}` : 'Launch';
  $('up').disabled = sel < 2; $('down').disabled = sel < 1 || sel > stack.length - 2; $('del').disabled = sel < 1; $('undo').disabled = !past.length;
  $('ship').hidden = !save.done.includes(5) && !save.ship; $('ship').textContent = save.ship ? `Fly the ${SHIPS[save.ship].name}` : 'Build a spaceship';
  $('drone').textContent = save.drop ? 'Go outside, fetch your crate' : 'Go outside';
  rebuild(); shed.setScale(Math.max(1, ship.H * 1.35 / 10));
  ship.root.traverse(o => { if (sel >= 0 && o.userData.i === sel) o.traverse(m => { if (m.material?.emissive) { m.material = m.material.clone(); m.material.emissive.set('#ff6a2b'); m.material.emissiveIntensity = .45; } }); });
}
const refocus = (q, f) => { f(); document.querySelector(q)?.focus({ preventScroll: true }); };
$('tabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) { Snd.click(); tab = b.dataset.tab; refocus(`[data-tab=${tab}]`, draw); $('parts').scrollTop = 0; } };
$('parts').onclick = e => { const b = e.target.closest('[data-id]'), y = $('parts').scrollTop; if (b) { refocus(`#parts [data-id=${b.dataset.id}]`, () => add(b.dataset.id)); $('parts').scrollTop = y; } };
const choose = i => { const y = $('stack').scrollTop; Snd.click(); sel = sel === i ? -1 : i; draw(); $('stack').scrollTop = y; };
$('stack').onclick = e => { const b = e.target.closest('[data-i]'); if (b) refocus(`[data-i="${b.dataset.i}"]`, () => choose(+b.dataset.i)); };
const move = d => change(s => { [s[sel], s[sel + d]] = [s[sel + d], s[sel]]; sel += d; });
$('up').onclick = () => move(-1); $('down').onclick = () => move(1);
$('del').onclick = () => { Snd.clunk(); change(s => { s.splice(sel, 1); if (sel >= s.length) sel = s.length > 1 ? s.length - 1 : -1; }); };
$('undo').onclick = () => { save.stack = past.pop(); store(); draw(); };
$('crew').onchange = e => { save.crew = e.target.checked; store(); draw(); }; $('load').onchange = e => { save.load = e.target.checked; store(); };
$('filters').onclick = () => { save.cash -= filterCost(save); save.days += 5; Snd.buy(); store(); draw(); };
$('mute').onclick = () => { Snd.unlock(); Snd.toggle(); draw(); };
$('bench').onclick = () => { Snd.click(); $('build').hidden = true; Bench.open(save, { onChange: () => { store(); if (!Bench.active) { $('build').hidden = false; draw(); } } }); };

$('home').onclick = () => { Snd.click(); hub('shed'); };

// ---- boxes and talk ----
let onBox = null, lastFocus = null;
function box(html, pick) { $('box').innerHTML = html; $('box').hidden = false; $('box').scrollTop = 0; onBox = pick; $('box').querySelector('button:not(:disabled)')?.focus(); }
$('box').onclick = e => { const b = e.target.closest('[data-do]'); if (!b) return; Snd.click(); $('box').hidden = true; const f = onBox; onBox = null; f?.(b.dataset.do); };
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('box').hidden) $('box').querySelector('[data-do=close]')?.click(); });
const CLOSE = '<button data-do="close">Close</button>';
let lines = [], line = null, typed = 0, afterTalk = null, face = null, faceKind = '', blipAt = 0;
const plain = l => typeof l === 'string' ? { who: 'pell', t: l } : l;
function talk(ls, mood, then) { lines = (ls || []).map(l => ({ mood, ...plain(l) })); afterTalk = then; lines.length ? nextLine() : then?.(); }
function nextLine() {
  line = lines.shift(); if (!line) { $('talk').hidden = true; face?.talk(false); const f = afterTalk; afterTalk = null; return f?.(); }
  const k = line.who === 'firsts' ? 'firsts' : 'pell', mute = line.who === 'dome' || line.who === 'raider' || line.who === 'bot';
  if (k !== faceKind) { $('face').innerHTML = ''; face = k === 'firsts' ? Story.firsts($('face')) : Story.portrait($('face'), save.ai); faceKind = k; }
  face.mood?.(line.mood || 'calm'); face.talk?.(true); $('who').textContent = { firsts: 'Speaker of the Firsts', dome: 'The dome', raider: 'Raider radio', bot: 'You' }[line.who] || 'Your memory'; $('face').style.visibility = mute ? 'hidden' : '';
  typed = calm ? 1e4 : 0; $('said').textContent = calm ? line.t : ''; $('talk').hidden = false; $('more').focus();
}
$('more').onclick = () => { Snd.unlock(); if (typed < line.t.length) { typed = 1e4; $('said').textContent = line.t; face.talk?.(false); } else nextLine(); };
$('skip').onclick = () => { lines = []; nextLine(); };
const KEYS = [['Steer', 'A, D or arrows'], ['Throttle', 'W and S'], ['Cut engines', 'X'], ['Drop stage', 'Space'], ['Drop boosters', 'B'], ['Parachute', 'P'], ['Lander, interceptor or hold orbit', 'L'], ['Read science', 'E'], ['Speed up time', 'hold F'], ['End the mission', 'T']];
$('ask').onclick = () => { Snd.unlock(); talk(save.track === null ? ['You did it. Everything from here is for the joy of it.'] : Story.brief(save.track, save), 'calm', () => box(`<h2>Flight controls</h2><table>${KEYS.map(k => `<tr><td>${k[0]}</td><td>${k[1]}</td></tr>`).join('')}</table><p>Recovered parts go back into stock, so a rocket that lands softly flies again for free. Put a parachute under the nose, or on a stage to save that stage when you drop it.</p>${CLOSE}`)); };
// The mission board: everything open right now, in any order.
function board(back) {
  const open = openMissions(save), t = save.threat && THREATS.find(x => x.id === save.threat.id);
  box(`<h2>Missions</h2>${t ? `<p><b>${t.name}, ${save.threat.left} days left.</b> ${t.goal}.</p>` : ''}${open.map(i => `<button class="pick" data-do="${i}" aria-pressed="${save.track === i}"><b>${Story.missions[i]}</b><small>${STORY[i].goal}. ${STORY[i].pay ? `Pays ${fmtCash(STORY[i].pay)}` : ''}</small></button>`).join('')}
   <h3>Side jobs outside</h3>${save.jobs.map(j => `<p><b>${Story.side[j.kind].name}</b>, ${fmtCash(j.pay)}. ${Story.side[j.kind].brief}</p>`).join('') || '<p>Nothing on the radio today.</p>'}<p>${save.done.length} of ${STORY.length} missions done.</p>${CLOSE}`, d => { if (STORY[d]) { save.track = +d; store(); draw(); return talk(Story.brief(+d, save), 'calm', back); } back?.(); });
}
$('board').onclick = () => { Snd.click(); board(); }; $('aim').onclick = () => { Snd.click(); board(); };
// Your core: repairing memory, and installing programs from the shards you find
function aiBox(back) { const n = AI[save.ai + 1], why = aiProblem(save); box(`<h2>Your core</h2><p>Memory: ${AI[save.ai].name.toLowerCase()}. Memory shards: ${save.shards}.</p>${n ? `<h3>Next: ${n.name}</h3><p>${n.gives}. Costs ${fmtCash(n.cash)}, ${Object.entries(n.mats).map(([k, v]) => `${v} ${k}`).join(', ')}.</p>${why ? `<p>${why}</p>` : ''}<button class="go" data-do="up" ${why ? 'disabled' : ''}>Repair memory</button>` : ''}<h3>Programs</h3>${PROGRAMS.map(p => { const w = programProblem(save, p.id); return `<button class="pick" data-do="${p.id}" ${w ? 'disabled' : ''} aria-pressed="${save.programs.includes(p.id)}"><b>${p.name}</b><small>${p.gives}. ${w || `Install for ${p.shards} shard${p.shards > 1 ? 's' : ''}`}</small></button>`; }).join('')}${CLOSE}`, d => { if (install(save, d)) { Snd.data(); store(); const l = Story.program?.[d]; return l ? talk(l, 'calm', () => aiBox(back)) : aiBox(back); } if (d === 'up' && upgradeAI(save)) { Snd.craft(); store(); return talk(Story.ai[save.ai], 'glad', back); } back?.(); }); }
$('log').onclick = () => { const got = Story.ACHIEVEMENTS.filter(a => save.ach.includes(a.id)); box(`<h2>Logbook</h2><p>${got.length} of ${Story.ACHIEVEMENTS.length} achievements. Mars is ${Math.round(save.terra)}% terraformed${save.forms ? ` with ${save.forms} terraformer${save.forms > 1 ? 's' : ''} running` : ''}.</p><p>Stores: ${Object.entries(save.mats).filter(m => m[1]).map(m => `${m[1]} ${m[0]}`).join(', ') || 'nothing yet'}.</p>${Object.values(save.mats).some(Boolean) ? '<button data-do="sell">Sell some materials</button>' : ''}<div class="cards">${Story.ACHIEVEMENTS.map(a => `<div class="won" ${save.ach.includes(a.id) ? '' : 'style="opacity:.45"'}><b>${esc(a.name)}</b><small>${save.ach.includes(a.id) ? esc(a.text) : 'Not yet'}</small></div>`).join('')}</div>${CLOSE}<button data-do="reset">Start the story again</button>`, d => {
  if (d === 'sell') sell(); if (d === 'reset') box(`<h2>Start again?</h2><p>This clears your cash, parts, rigs and story progress.</p><button data-do="yes">Yes, start again</button><button class="go" data-do="close">Keep my game</button>`, k => { if (k === 'yes') restart(); }); }); };
function sell() { box(`<h2>Sell materials</h2>${Object.keys(save.mats).filter(k => save.mats[k]).map(k => `<button data-do="${k}">10 ${k} (${save.mats[k]} held), ${fmtCash(MATS[k] * Math.min(10, save.mats[k]))}</button>`).join('')}${CLOSE}`, k => { if (!MATS[k]) return draw(); const n = Math.min(10, save.mats[k]); save.mats[k] -= n; save.cash += n * MATS[k]; Snd.buy(); store(); draw(); if (Object.values(save.mats).some(Boolean)) sell(); }); }
function restart() { save = fresh(); past = []; sel = -1; store(); draw(); hub('pod', true); }

// ---- after every trip ----
function report(r, title, cause) {
  while ((save.garageDay ??= save.day - 1) < save.day) { save.garageDay++; Garage.tick(save); }
  const won = advance(save, r), th = threats(save, r); r.threatWon = th.won?.id; const ach = Story.ACHIEVEMENTS.filter(a => { try { return !save.ach.includes(a.id) && a.test(save, r); } catch { return false; } }); save.ach.push(...ach.map(a => a.id)); store();
  if (won.length || th.won || ach.length) Snd.win();
  const got = {}; for (const id of r.f?.got || []) got[id] = (got[id] || 0) + 1;
  const m = Object.entries(r.mats || {}).filter(x => x[1]), parts = (r.items || []).filter(i => i.t === 'part'), days = (r.items || []).filter(i => i.t === 'days').reduce((t, i) => t + i.v, 0);
  box(`<p>${cause}</p><h2>${title}</h2>
    ${won.map(w => `<p><b>Goal reached: ${w.goal}.</b>${w.pay ? ` The dome pays ${fmtCash(w.pay)}.` : ''}</p>`).join('')}${th.won ? `<p><b>${th.won.name}: stopped.</b> Reward ${fmtCash(th.won.pay)}.</p>` : ''}
    <table>${r.lines.map(([n, v]) => `<tr><td>${n}</td><td>${v < 0 ? '−' : ''}${fmtCash(Math.abs(v))}</td></tr>`).join('')}<tr><td>Cash now</td><td>${fmtCash(save.cash)}</td></tr></table>
    ${Object.keys(got).length ? `<p>Recovered: ${Object.entries(got).map(([id, n]) => (n > 1 ? n + ' × ' : '') + P[id].name.toLowerCase()).join(', ')}.</p>` : r.kind === 'fly' ? '<p>No parts came back.</p>' : ''}
    ${m.length ? `<p>Brought in: ${m.map(([k, n]) => `${n} ${k}`).join(', ')}.</p>` : ''}${parts.length ? `<p>Found: ${parts.map(i => P[i.id].name.toLowerCase()).join(', ')}.</p>` : ''}${days ? `<p>Air filters found: ${days} days.</p>` : ''}
    ${r.saved ? `<p>${r.saved.length ? `Surviving modules recovered: ${r.saved.length}.` : 'No modules survived.'}</p>` : ''}
    ${r.fresh.length ? `<h3>New blueprints</h3><div class="cards">${r.fresh.map(id => `<div class="won"><img alt="" src="${pics[id]}"><b>${P[id].name}</b><small>${P[id].note}</small></div>`).join('')}</div>` : ''}
    ${ach.length ? `<p>${ach.map(a => `Achievement: <b>${esc(a.name)}</b>. ${esc(a.text)}`).join('<br>')}</p>` : ''}
    ${r.dead ? `<p><b>${r.dead} people were lost with the ship.</b></p>` : ''}${r.starved ? `<p><b>${r.starved} people died. The air filters have run out.</b></p>` : ''}
    <button class="go" data-do="close">Continue</button>`, () => {
    const say = []; const push = (l, mood) => (l || []).forEach(x => say.push({ mood, ...plain(x) })), react = k => { const t = Story.react(k); if (t) push([t], 'worried'); };
    if (r.dead) react('crewlost'); else if (['break', 'burn', 'crash'].includes(r.f?.end)) react(r.f.end); else if (r.f?.chute === 'ripped') react('rip'); else if (r.kind === 'drone' && r.lost) react('drone-lost');
    if (r.rebooted) push(Story.reboot(save.reboots), 'worried');
    if (r.starved) react('starve');
    if (th.won) push(Story.threat[th.won.id]?.won, 'glad'); if (th.lost) { push(Story.threat[th.lost.id]?.lost, 'worried'); push([{ who: 'dome', t: `${th.toll} people were lost.` }]); }
    for (const k of th.twists) push(Story.twist[k], k === 'C' ? 'glitch' : 'worried');
    if (th.now) { Snd.siren(); push(Story.threat[th.now.id]?.warn, 'worried'); }
    enter(say, r.go === 'pad' ? 'pad' : r.kind === 'fly' ? 'shed' : r.kind === 'ship' ? 'ship' : r.kind === 'wait' ? 'sleep' : 'outside');
  });
}
// Where the player lands after anything ends. `from` is the door they come back through.
function enter(say = [], from = 'shed') {
  mode = 'build'; indoors.add(pivot); shown = 0; clear(); $('hud').hidden = true; flight = null; sub = null; fillJobs(save); store();
  Snd.engine(0, 0); Snd.wind(0); Snd.motor(0, 0); Look.preset('wilds');
  if (save.people <= 0) { $('build').hidden = true; return box('<h2>The dome is silent</h2><p>No pods are left to open.</p><button class="go" data-do="again">Wake up again</button>', restart); }
  if (save.done.includes(STORY.length - 1) && !save.ended) { save.ended = true; store(); Snd.music('ark'); $('build').hidden = true; return talk([...say, ...Story.ending(save.people, save)], 'glad', () => hub('shed')); }
  const go = () => from === 'pad' || from === 'launch' ? workshop() : hub(from);
  if (say.length) { $('build').hidden = true; talk(say, 'calm', go); } else go();
}
function workshop() { mode = 'build'; $('build').hidden = false; Snd.music('shed'); draw(); $('launch').focus(); }
// The biodome. Every door in it leads to one of the other modes.
function hub(from, intro = false) {
  $('build').hidden = true; store();
  startSub(Dome, { save, intro, from, event: !intro && from !== 'shed' && Math.random() < .3 ? EVENTS[Math.floor(Math.random() * EVENTS.length)] : null }, r => {
    store(); const go = r?.go, again = () => hub(go);
    if (save.people <= 0) return enter();
    if (go === 'shed') return workshop();
    if (go === 'bench') return Bench.open(save, { onChange: () => { store(); if (!Bench.active) again(); } });
    if (go === 'garage') return openGarage(again); if (go === 'missions') return board(again); if (go === 'ai') return aiBox(again);
    if (go === 'outside') return outside(again); if (go === 'ship') return hangar(again);
    if (go === 'sleep') { const starved = nextDay(save); return report({ kind: 'wait', bodies: [], lines: [], starved, fresh: [], dead: 0 }, `Day ${save.day}`, save.forms ? `Mars is ${Math.round(save.terra)}% terraformed.` : 'You slept. Nothing broke in.'); }
    again();
  }, 'dome');
}

// ---- drone, spaceship, waiting ----
const lostBits = (type, res) => { if (res.lost && save.rigs[type]) Bench.repair(save, type, Bench.stats(save.rigs[type], type).modules.filter((id, i, a) => { const k = (res.saved || []).filter(x => x === id).length; return a.slice(0, i).filter(x => x === id).length >= k; })); };
// A rig is its electronics (bench) times its mechanics (garage).
const BODY = { drone: 'drone', rover: 'buggy', exo: 'exosuit' };
function rigOf(type) { const r = { ...Bench.stats(save.rigs[type], type), type }, m = Garage.stats(save, BODY[type]); for (const k in m) r[k] = typeof r[k] === 'number' ? r[k] * m[k] : r[k] ?? m[k]; return r; }
const openGarage = back => Garage.open(save, { vehicle: 'buggy', onChange: () => { store(); if (!Garage.active) back(); } });
$('garage').onclick = () => { Snd.click(); $('build').hidden = true; openGarage(workshop); };
function startSub(M, opts, done, music) { $('build').hidden = true; $('hud').hidden = true; $('box').hidden = true; sub = M; mode = 'sub'; Snd.engine(0, 0); Snd.wind(0); Snd.music(music); M.start(opts, r => { sub = null; Snd.motor(0, 0); Snd.laser(false); done(r); }); }
// Out through the airlock into the wasteland, in any rig that works.
const MARK = { 1: 'scrap', 4: 'complex' };
function outside(back) {
  const all = ['drone', 'rover', 'exo'].filter(t => save.rigs[t]).map(t => rigOf(t)), names = { drone: 'Drone', rover: 'Buggy', exo: 'Heavy frame' }, storm = Math.abs(save.wind) > 8;
  box(`<h2>Go outside</h2><p>${storm ? 'A sandstorm is blowing. ' : ''}One trip takes a day. What you bring home is yours.</p>${all.map(r => `<button class="pick" data-do="${r.type}" ${r.ok ? '' : 'disabled'}><b>${names[r.type]}</b><small>${r.ok ? `Carries ${Math.round(r.lift)}, runs ${Math.round(r.battery)} s, armour ${Math.round(r.armour)}${r.weapon ? `, weapon ${Math.round(r.weapon)}` : ''}` : `Will not start. ${esc(r.faults[0] || '')}`}</small></button>`).join('')}${save.drop ? `<p>Your ${P[save.drop].name.toLowerCase()} is lying out there.</p><button data-do="cancel">Give up on the crate for half your money</button>` : ''}${CLOSE}`, d => {
    if (d === 'cancel') { cancelDrop(save); store(); draw(); return outside(back); }
    const rig = all.find(r => r.type === d); if (!rig) return back?.();
    if (has(save, 'guard')) { rig.weapon *= 1.3; rig.armour *= 1.3; }
    if (knows(save, 'defence')) rig.weapon *= 1.25; if (knows(save, 'armour')) rig.armour *= 1.25; if (knows(save, 'power')) rig.battery *= 1.2;
    const rigs = Object.fromEntries(all.filter(r => r.ok).map(r => [r.type, r]));
    startSub(Field, { save, world: 'earth', spawn: 'home', site: { id: 'earth' }, rig, rigs, wind: save.wind, level: save.rigs.drone.level || 1, raiders: save.threat?.id === 'raiders' ? 4 : save.ch > 4 ? 2 : 0, drop: save.drop ? { id: save.drop, name: P[save.drop].name } : null, domeUp: save.domeUp, seen: save.seen, jobs: save.jobs, track: MARK[save.track] || null, launchReady: !missionProblem(save), ai: save.ai }, res => {
      lostBits(res.rigType || rig.type, res); const n = Object.values(res.mats || {}).reduce((a, b) => a + b, 0) + (res.items || []).length + (res.jobsDone || []).length;
      if (res.lost && rig.type !== 'drone') save.reboots = (save.reboots || 0) + 1;
      report({ ...settleTrip(save, 'drone', res), rebooted: res.lost && rig.type !== 'drone' }, res.lost ? 'Left in the sand' : n ? 'Good haul' : 'Empty hands', res.lost ? rig.type === 'drone' ? 'The drone is gone.' : 'Your body is gone. The dome woke you from backup.' : 'Back through the airlock.');
    }, storm || save.threat?.id === 'raiders' ? 'battle' : 'desert');
  });
}
$('drone').onclick = () => { Snd.click(); outside(); };
$('ship').onclick = () => hangar();
function hangar(back) {
  const next = SHIPS[save.ship + 1], why = shipProblem(save), t = save.threat?.id, fight = t === 'swarm' || t === 'warden';
  box(`<h2>${save.ship ? SHIPS[save.ship].name : 'Build a spaceship'}</h2>${save.ship ? `<p>You fly it yourself. Dock at the station, mine asteroids, or land on the Moon or Mars with up to ${SHIPS[save.ship].hold} units aboard.</p>${fight ? `<button class="go" data-do="fight">Fly out to fight: ${save.threat.id === 'swarm' ? 'three asteroids' : 'the Warden'}</button>${t === 'warden' && save.ship < 2 ? '<p><b>The Swift is too small for this fight. Upgrade first.</b></p>' : ''}` : ''}<button class="${fight ? '' : 'go'}" data-do="fly">Fly with an empty hold</button><button data-do="load">Load building materials and fly</button>` : '<p>Rockets throw things. This one you fly, there and back, as often as you like.</p>'}
   ${next ? `<h3>${save.ship ? 'Upgrade to the ' : 'The '}${next.name}</h3><p>${fmtCash(next.cost)}, ${Object.entries(next.mats).map(([k, n]) => `${n} ${k}`).join(', ')}. Hold ${next.hold}.</p>${why ? `<p>${why}</p>` : ''}<button data-do="build" ${why ? 'disabled' : ''}>Build the ${next.name}</button>` : ''}${CLOSE}`, d => {
    if (d === 'build') { buildShip(save); Snd.craft(); store(); draw(); return hangar(back); }
    if (!['fly', 'load', 'fight'].includes(d)) return back?.();
    const cap = SHIPS[save.ship].hold, hold = d === 'load' ? loadHold(save, cap) : {};
    startSub(Ship, { save, mods: Garage.stats(save, ['', 'swift', 'heron', 'albatross'][save.ship]), level: save.ship, terra: save.terra, domeInSpace: save.domeUp, hold, holdCap: cap, mission: d === 'fight' ? t : null, hostiles: save.twists.includes('B') ? 2 + save.ship : 0, wind: save.wind }, res => {
      if (res.domeLost && save.threat) save.threat.left = 1; // the Warden got through: the deadline is now
      if (res.lost || !['moon', 'mars'].includes(res.dest)) return shipHome(res, null, hold);
      const type = save.rigs.exo && Bench.stats(save.rigs.exo, 'exo').ok ? 'exo' : 'rover', b = BODIES.find(x => x.id === res.dest);
      startSub(Field, { save, site: b, rig: rigOf(type), lander: false, carry: res.mats, terra: save.terra, built: save.worlds[b.id] || null, wind: b.id === 'mars' ? save.wind : 0, raiders: save.twists.includes('B') && b.id === 'mars' ? 2 : 0 }, g => { keepWorld(save, b.id, g); lostBits(type, g); shipHome({ ...res, items: g.items, mats: g.mats, rigLost: g.lost, exo: type === 'exo' && !g.lost, kills: (res.kills || 0) + (g.kills || 0), saved: g.saved }, b); }, 'field');
    }, fight && d === 'fight' ? 'battle' : 'space');
  });
}
const shipHome = (res, b) => report(settleTrip(save, 'ship', res), res.lost ? 'Ship crippled' : b ? `Home from ${b.name}` : res.boss ? 'The Warden is gone' : 'Safe in the hangar', res.lost ? 'A tug dragged what was left of the ship home.' : res.docked ? 'Docked at the station and flown home.' : 'The ship is back.');

// ---- rocket flight ----
function clear() { for (const d of debris) { scene.remove(d.g); free(d.g); } debris = []; for (const p of puff) p.life = 0; flames = []; glowS.visible = false; }
$('launch').onclick = () => {
  Snd.unlock(); if (missionProblem(save)) return;
  const down = order(save); store();
  if (down) { Snd.siren(); draw(); return box(`<h2>Your order came down short</h2><p>The supply drop missed. The ${P[down].name.toLowerCase()} is lying in the scrapyard under its parachute, and raiders can see it too.</p><p>Everything else you bought is in stock. Send the drone to bring the crate in.</p>${CLOSE}`); }
  sel = -1; rebuild(); clear(); keys = {}; passed = shown = 0;
  flight = startMission(save, guideStats()); flight.hold = save.load && flight.rovers.some(r => r.moon) ? loadHold(save, 40) : {}; flight.mats = {};
  Look.preset('desert'); scene.add(pivot); mode = 'count'; countT = 3; countN = 4; yaw = .5; pitch = .05; light(); pads();
  $('build').hidden = true; $('hud').hidden = false; Snd.music('');
};
function light() {
  const s = ship.stages[flight.i]; flames = []; if (!s) return;
  for (const j of s.jets) { const f = flame(j); f.userData.color = j.color; s.g.add(f); flames.push(f); }
  s.boosters.forEach((b, k) => { for (const j of b.userData.jets) { const f = flame(j); f.userData.color = j.color; f.userData.booster = k; s.g.add(f); flames.push(f); } });
}
function shedPiece(obj, v) { scene.attach(obj); debris.push({ g: obj, v: new T.Vector3((Math.random() - .5) * 2 + v, 0, (Math.random() - .5) * 2), r: Math.random() - .5, t: 0 }); }
function syncStages() {
  const g = ship.stages[shown], s = flight.stages[shown];
  if (g && s && !s.boosters.length && g.boosters.length) { for (const f of flames) if (f.userData.booster !== undefined) f.visible = false; flames = flames.filter(f => f.userData.booster === undefined); g.boosters.forEach((o, k) => shedPiece(o, k % 2 ? 3 : -3)); g.boosters = []; }
  if (shown < flight.i) { shedPiece(g.g, 0); shown++; light(); }
}
const say = t => { $('toast').textContent = t; $('toast').classList.add('on'); toastAt = 2; };
const EV = { rip: ['The parachute ripped', 'rip'], chute: ['Parachute open', 'chute'], stage: ['Stage dropped', 'clunk'], booster: ['Boosters away', 'clunk'], saved: ['Dropped parts will be recovered', 'pick'], data: ['Data recorded', 'data'], rockhit: ['Direct hit. Asteroid destroyed', 'explode'], rockmiss: ['Missed. It was not level with you', 'deny'] };

// On-screen buttons double as the key list. Each: id, label, key, handler, when it is shown.
const hold = k => on => { keys[k] = on; };
const act = { left: hold('left'), right: hold('right'), more: hold('more'), less: hold('less'), fast: hold('fast'), cut: on => on && (flight.throttle = flight.throttle ? 0 : 1), drop: on => on && dropStage(flight), boost: on => on && dropBoosters(flight), para: on => on && openChute(flight), sci: on => on && readScience(flight), land: on => on && special(), end: on => on && endMission() };
const PADS = [['left', '◀ Steer', 'A'], ['right', 'Steer ▶', 'D'], ['more', 'Throttle up', 'W'], ['less', 'Throttle down', 'S'], ['cut', 'Cut engines', 'X'], ['drop', 'Drop stage', 'Space'], ['boost', 'Drop boosters', 'B'], ['para', 'Parachute', 'P'], ['sci', 'Read science', 'E'], ['land', 'Lander', 'L'], ['fast', 'Hold: faster', 'F'], ['end', 'End mission', 'T']];
const MAPK = { arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right', w: 'more', arrowup: 'more', s: 'less', arrowdown: 'less', x: 'cut', ' ': 'drop', b: 'boost', p: 'para', e: 'sci', l: 'land', f: 'fast', t: 'end' };
function pads() {
  $('pads').innerHTML = PADS.map(([id, n, k]) => `<button data-p="${id}"><span>${n}</span><small>${k}</small></button>`).join('');
  for (const b of $('pads').children) { const f = on => { if (mode === 'fly') act[b.dataset.p](on); }; b.onpointerdown = e => { b.setPointerCapture(e.pointerId); f(true); }; b.onpointerup = b.onpointercancel = () => f(false); b.oncontextmenu = e => e.preventDefault(); b.onkeydown = e => { if (e.key === 'Enter' && !e.repeat) f(true); }; b.onkeyup = e => { if (e.key === 'Enter') f(false); }; }
}
function padState() {
  const f = flight, s = stageNow(f), b = canLand(f), rk = rockNear(f), orb = canOrbit(f), throttled = f.stages.slice(f.i).some(x => !x.solid && !x.warp), on = { more: throttled, less: throttled, cut: throttled, drop: f.i < f.stages.length, boost: s.boosters.length, para: f.cda && !f.chute, sci: f.sci.length, land: b || rk || orb, end: !f.crew || f.h < 1 };
  for (const el of $('pads').children) { const k = el.dataset.p; el.hidden = k in on && !on[k]; }
  const q = k => $('pads').querySelector(`[data-p=${k}]`), set = (k, v) => { if (q(k).firstChild.textContent !== v) q(k).firstChild.textContent = v; };
  q('land').className = 'hot'; set('land', rk ? 'Fire interceptor' : orb ? 'Hold orbit' : b ? `Land on ${b.name}` : ''); set('cut', f.throttle ? 'Cut engines' : 'Relight engines');
  q('sci').disabled = !canRead(f).length; q('sci').className = canRead(f).length ? 'hot' : ''; q('para').className = f.v < 0 && Math.hypot(f.v, f.vx) < f.vmax ? 'hot' : ''; q('drop').className = s.fuel <= 0 && f.i < f.stages.length - 1 ? 'hot' : ''; q('boost').className = s.boosters.length && s.boosters.every(x => x.fuel <= 0) ? 'hot' : '';
}
function special() {
  const f = flight; if (rockNear(f)) return intercept(f); if (canOrbit(f)) { f.end = 'orbit'; return; }
  const b = canLand(f); if (!b) return; const ark = f.pod.id === 'ark';
  startSub(Field, { save, site: b, rig: rigOf('rover'), lander: true, ark, carry: f.hold, terra: b.id === 'mars' ? save.terra : 0, built: save.worlds[b.id] || null, wind: 0, raiders: 0 }, g => {
    mode = 'fly'; $('hud').hidden = false; keys = {}; Snd.music('space');
    if (ark) { save.people = Math.round(save.people * (g.survivors ?? 1)); f.end = 'ark'; f.bodies.push(b.id); return; }
    const k = f.rovers.findIndex(r => r.moon), p = f.rovers.splice(k, 1)[0]; f.pay.splice(f.pay.indexOf(p), 1); f.payM -= p.m; f.hold = {};
    if (!g.crash) f.bodies.push(b.id); if (!g.lost && !g.crash) { f.cargo.push(...g.items); addMats(f.mats, g.mats); keepWorld(save, b.id, g); } lostBits('rover', g); say(g.crash ? 'The lander crashed' : g.lost ? 'Lost contact with the rover' : 'Lander back aboard');
  }, 'field');
}
function endMission() { const f = flight; if (f.crew && f.h > 1) return say('There are people aboard. Bring them home.'); f.end = 'lost'; }

const CAUSE = { land: 'A soft landing.', hard: 'A hard landing. Some of it is bent for good.', crash: 'It hit the ground hard.', break: 'The air tore it apart. Too fast, or turned too far into the wind.', burn: 'It burned up in the air.', life: 'The ship ran out of power. Its last signal got through.', lost: 'You let it go and kept the signal.', pad: 'It never left the pad.', ark: 'The Ark is down.', orbit: 'The dome is holding orbit.' };
function endFlight() {
  const f = flight; endT = 1.6; mode = 'ending'; Snd.engine(0, 0); Snd.wind(0); V.set(0, mid, 0);
  if (['crash', 'break', 'burn'].includes(f.end)) { blast(V, Math.max(2, ship.H * .35)); Snd.explode(); ship.root.visible = false; if (chute) chute.visible = false; }
  else if (f.end === 'land' || f.end === 'hard') { Snd.clunk(); for (let i = 0; i < 40; i++) spray(new T.Vector3((Math.random() - .5) * 3, .2, (Math.random() - .5) * 3), R3(5).setY(.5), 1 + ship.H * .08, 1.8, '#b58a68', 0, .4); }
  if (f.site) say(`Down beside the ${f.site.name.toLowerCase()}`);
}
function afterFlight() {
  const f = flight, done = () => { const r = settle(save, f); store(); const pl = PLACES.filter(p => p[0] <= f.max).pop(); report(r, f.end === 'orbit' ? 'A dome among the stars' : f.end === 'ark' ? 'Haven' : fmtDist(f.max), `${CAUSE[f.end]}${f.hit ? ` Touchdown at ${f.hit.toFixed(1)} m/s.` : ''}${pl && f.max < 1e9 * LY * 1e9 ? ` Reached ${pl[1]}.` : ''}`); };
  if (!f.site) return done();
  startSub(Field, { save, world: 'earth', spawn: f.site.id, site: f.site, rig: rigOf('rover'), lander: false, carry: {}, terra: 0, built: null, wind: save.wind, raiders: save.ch > 4 ? 2 : 0, seen: save.seen, jobs: [], track: null, domeUp: save.domeUp, ai: save.ai }, g => {
    mode = 'ending'; lostBits('rover', g); if (!g.lost) { f.cargo.push(...g.items, ...(Object.keys(g.mats || {}).length && !g.items.length ? [{ t: 'cash', v: 0 }] : [])); addMats(f.mats, g.mats); } else { const k = f.got.indexOf('skate'); if (k >= 0) f.got.splice(k, 1); } done();
  }, 'field');
}

// ---- input ----
addEventListener('keydown', e => { Snd.unlock(); if (sub) { if ($('talk').hidden && $('box').hidden) sub.key?.(e, true); return; } if (mode !== 'fly' || e.ctrlKey || e.metaKey) return; const k = MAPK[e.key.toLowerCase()]; if (k) { e.preventDefault(); if (!e.repeat) act[k](true); } });
addEventListener('keyup', e => { if (sub) return sub.key?.(e, false); const k = MAPK[e.key.toLowerCase()]; if (k && mode === 'fly') { e.preventDefault(); act[k](false); } });
addEventListener('blur', () => { keys = {}; }); addEventListener('pointerdown', () => Snd.unlock(), true);
let drag = null; const cv = renderer.domElement;
cv.addEventListener('pointerdown', e => { if (sub) return; drag = { x: e.clientX, y: e.clientY, far: 0 }; cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', e => { if (!drag || sub) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.far += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY; yaw -= dx * .007; pitch = Math.max(.02, Math.min(1.2, pitch + dy * .005)); });
cv.addEventListener('pointercancel', () => { drag = null; });
cv.addEventListener('pointerup', e => {
  if (drag && drag.far < 6 && !busy()) { const r = new T.Raycaster(); r.setFromCamera(new T.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam); let o = r.intersectObject(pivot, true)[0]?.object; while (o && o.userData.i === undefined) o = o.parent; if (o) choose(o.userData.i); else if (sel >= 0) choose(sel); }
  drag = null;
});

// ---- the frame ----
const V = new T.Vector3(), W = new T.Vector3(), ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
function exhaust(dt, f, s) {
  const size = ship.H * .05 + .15, smoky = f.h < 4e4, lit = flames.filter(x => x.visible);
  for (const j of lit) { const want = dt * 120 / Math.sqrt(lit.length); for (let k = want > Math.random() ? 1 + (want > 1) : 0; k--;) { j.getWorldPosition(V); W.set((Math.random() - .5) * 1.6, -8, (Math.random() - .5) * 1.6).multiplyScalar(size * 1.6).applyQuaternion(pivot.quaternion); spray(V.addScaledVector(W, .09), W, size * (smoky ? .9 : .5), smoky ? 1.9 : .35, smoky ? (Math.random() < .5 ? '#cbbfb4' : '#a8978a') : j.userData.color, smoky ? 0 : 1, smoky ? .42 : .8, smoky ? 3.2 : 1.5); } }
}
let lastT = performance.now(), acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.1, (now - lastT) / 1000); lastT = now;
  if (!$('talk').hidden && typed < line.t.length) { typed += dt * 42; $('said').textContent = line.t.slice(0, typed); if ((blipAt -= dt) < 0) { blipAt = .085; Snd.blip(line.who); } if (typed >= line.t.length) face.talk?.(false); }
  if (Bench.active) return; // the bench draws itself
  if (Garage.active) { const v = Garage.frame(dt); if (v) { if (v.camera.aspect !== cam.aspect) { v.camera.aspect = cam.aspect; v.camera.updateProjectionMatrix(); } show(v.scene, v.camera, v); } return; }
  if (sub) { const v = sub.frame($('talk').hidden && $('box').hidden ? dt : 0); if (v && sub) { if (v.camera.aspect !== cam.aspect) { v.camera.aspect = cam.aspect; v.camera.updateProjectionMatrix(); } show(v.scene, v.camera, v); } return; }

  const f = flight, out = mode !== 'build'; let s = f ? stageNow(f) : null;
  if (mode === 'count') { countT -= dt; const n = Math.ceil(countT); if (n !== countN) { countN = n; Snd.beep(n <= 0); } $('count').textContent = n > 0 ? n : ''; if (countT <= 0) { mode = 'fly'; $('count').textContent = ''; Snd.clunk(); } }
  if (mode === 'fly') {
    f.throttle = Math.max(0, Math.min(1, f.throttle + ((keys.more ? 1 : 0) - (keys.less ? 1 : 0)) * dt * .9));
    acc += dt * (keys.fast ? 4 : 1);
    while (acc > 1 / 60) { acc -= 1 / 60; step(f, 1 / 60, (keys.right ? 1 : 0) - (keys.left ? 1 : 0)); syncStages(); }
    for (const e of f.ev.splice(0)) { const [t, snd] = EV[e] || []; if (t) { say(t); Snd[snd]?.(); } if (e === 'rockhit') { blast(rock.position, dist * .35); rock.visible = false; } }
    if (f.end) endFlight();
  } else if (mode === 'ending' && endT > 0 && (endT -= dt) <= 0) { afterFlight(); if (sub || mode !== 'ending') return; }
  s = f ? stageNow(f) : null;
  const h = f ? f.h : 0, burning = mode === 'fly' && f.burning, narrow = innerWidth <= 900;
  const lowY = f ? (ship.stages[f.i] ? ship.stages[f.i].jets.reduce((m, j) => Math.min(m, j.y), 0) + ship.H : noseLow) : 0, len = Math.max(.5, ship.H - lowY);

  mid = ease(mid, lowY + len / 2, 4, dt); pivot.position.y = mid; ship.root.position.y = -mid;
  pivot.quaternion.setFromAxisAngle(V.set(Math.sin(yaw), 0, Math.cos(yaw)), f ? -f.tilt : 0); // lean is always left or right on screen
  if (f?.chute === 'open' && !chute) { chute = canopy(f.pay.find(p => p.cda)?.id); chute.userData.k = .1; pivot.add(chute); }
  if (chute) { chute.userData.k = ease(chute.userData.k, 1, 3, dt); chute.position.y = ship.H - mid; chute.scale.setScalar(Math.max(1.4, len * .55) * chute.userData.k); if (f?.chute !== 'open') chute.visible = false; }
  const fit = Math.max(len * 1.15, 3.2) + (f ? len * .6 + (f.chute === 'open' ? len * 1.6 : 0) : .5), frac = narrow && !f ? .36 : f ? .82 : .74;
  dist = ease(dist, fit / frac / 2 / Math.tan(T.MathUtils.degToRad(21)) * (narrow ? Math.max(1, .55 / cam.aspect) : 1), 3, dt);
  let yw = yaw; if (!f) { yaw = Math.max(-.75, Math.min(.75, yaw)); yw = yaw + (calm ? 0 : Math.sin(now / 9000) * .12); }
  shake = Math.max(0, shake - dt * 1.4); const sh0 = calm ? 0 : ((burning ? Math.exp(-h / 2e4) * .003 : 0) + (f ? Math.min(1, f.stress * .6 + f.heat * .5) * .004 : 0) + shake * .03) * dist;
  cam.position.set(Math.sin(yw) * Math.cos(pitch) * dist, Math.max(.35, mid + Math.sin(pitch) * dist), Math.cos(yw) * Math.cos(pitch) * dist);
  cam.position.x += (Math.random() - .5) * sh0; cam.position.y += (Math.random() - .5) * sh0; cam.lookAt(0, mid + (chute?.visible ? len * .5 : 0), 0);
  cam.setViewOffset(innerWidth, innerHeight, 0, narrow && !f ? innerHeight * .2 : 0, innerWidth, innerHeight);

  // places
  if (!out) shed.tick?.(now / 1000); ground.visible = out && h < 6000; ground.position.y = -h; if (ground.userData.dome) ground.userData.dome.visible = !save.domeUp && !(f && f.pod.id === 'biodome'); if (ground.userData.gantry) ground.userData.gantry.scale.setScalar(Math.max(.35, ship.H / 10));
  const thin = Math.exp(-h / 16e3); Look.U.base.value = -h; scene.fogNode = h < 2e4 ? airFog : null; fill.intensity = .25 + LIGHT[2] * thin; scene.environmentIntensity = .35;
  const u = skyM.userData.uniforms || skyM.material.uniforms, lg = Math.log10(h + 1), cl = (a, b) => Math.max(0, Math.min(1, (lg - a) / (b - a))), lean = cl(5, 6.8);
  skyM.position.copy(cam.position); u.air.value = Math.exp(-h / 16e3); u.sinA.value = R / (R + h); u.land.value = cl(4, 5.2); u.deep.value = cl(14, 18); u.blue.value = f?.ftl ? 1 : 0; if (u.time) u.time.value = now / 1000;
  const back = V.set(-Math.sin(yw), 0, -Math.cos(yw)).clone(), side = new T.Vector3(Math.cos(yw), 0, -Math.sin(yw));
  u.down.value.set(0, -1, 0).addScaledVector(back, lean * 2.2).addScaledVector(side, -lean * .7).normalize();
  const place = (o, at, x, z, s0) => { const y = f && h > 1 ? Math.log(at / h) : 9; o.visible = Math.abs(y) < 2.6; if (!o.visible) return false; const far = dist * 1.2; o.position.set(0, mid + y * 1.6 * far, 0).addScaledVector(side, x * far * Math.min(1, .45 + cam.aspect * .4)).addScaledVector(back, -z * far); o.scale.setScalar(s0 * far * .6); return true; };
  for (const l of marks) if (place(l.o, l.at, l.x, l.z, l.s)) { if (!l.tilt) l.o.rotation.y += dt * .15; else l.o.rotation.z += dt * .08; }
  if (f?.rock === 'coming') { place(rock, ROCK, .75, -.5, .45); rock.rotation.x += dt * .3; } else rock.visible = false;
  const sh = Math.max(12, ship.H * 1.1); sun.position.copy(Look.U.sun.value).multiplyScalar(Math.max(sh, 45) * 2.2); sun.position.y += mid; sun.target.position.set(0, mid, 0); const sc = sun.shadow.camera;
  const reach = Math.max(sh, 45); if (sc.right !== reach) { sc.left = sc.bottom = -reach; sc.right = sc.top = reach; sc.far = reach * 5; sc.updateProjectionMatrix(); }

  // fire
  for (const j of flames) { const k = j.userData.booster; j.visible = burning && (k === undefined ? s.fuel > 0 && (s.warp ? f.ftl : s.solid || f.throttle > 0) : s.boosters[k]?.fuel > 0); j.scale.set(1, (.8 + Math.random() * .3) * (f?.ftl ? 2.5 : k === undefined && !s?.solid ? .3 + .7 * f.throttle : 1), 1); j.userData.tick?.(now / 1000); }
  if (burning) exhaust(dt, f, s);
  glowS.visible = !!f && f.heat > .05 && mode === 'fly'; if (glowS.visible) { glowS.userData.set(Math.min(1, f.heat)); const up = f.v > 0; glowS.position.set(0, mid + (up ? len / 2 : -len / 2), 0); glowS.scale.setScalar(Math.max(.8, len * .35)); glowS.rotation.x = up ? Math.PI : 0; if (Math.random() < f.heat * .8) spray(V.set((Math.random() - .5) * len * .3, mid, (Math.random() - .5) * len * .3), W.set(0, up ? -14 : 14, 0), len * .09, .5, '#ff8a3a', 1, .7, 1); }
  for (let i = 0; i < N; i++) { const p = puff[i]; if (p.life > 0) { p.life -= dt; p.x.addScaledVector(p.v, dt); p.v.multiplyScalar(1 - Math.min(.9, dt * 1.1)); if (out && p.x.y < .15 - h) { p.x.y = .15 - h; p.v.x = (p.v.x || .1) * 1 + Math.sign(p.v.x || 1) * dt * 26; p.v.z += Math.sign(p.v.z || 1) * dt * 26; p.v.y = 0; } } const k = p.life > 0 ? p.life / p.full : 0; const b = p.add ? 2.4 : 1; pPos.set([p.x.x, p.x.y, p.x.z, k > 0 ? 2 * p.size * (1 + (1 - k) * p.grow) : 0], i * 4); pCol.set([p.c.r * b, p.c.g * b, p.c.b * b, (k > 0 ? p.alpha * Math.min(1, k * 2) : 0) * (p.add ? -1 : 1)], i * 4); }
  pA.needsUpdate = pC.needsUpdate = true;
  for (const d of debris) { d.t += dt; d.v.y -= ship.H * .7 * dt; d.g.position.addScaledVector(d.v, dt); d.g.rotation.x += d.r * dt; d.g.rotation.z += d.r * dt; d.g.visible = d.t < 5; }

  const sp = mode === 'fly' ? Math.max(0, Math.log10(Math.abs(f.v) + 1) - 1.3) : 0; streaks.visible = sp > 0 && !calm;
  if (streaks.visible) {
    const len2 = Math.min(1.6, sp * sp * .012) * (f.ftl ? 1.8 : 1), vel = Math.min(9, sp * .7) * (f.ftl ? 2 : 1) * Math.sign(f.v);
    streakAt.forEach((p, i) => { p[1] -= vel * dt; if (p[1] < -2.4) p[1] += 4.8; if (p[1] > 2.4) p[1] -= 4.8; const o = i * 6; streakPos[o] = streakPos[o + 3] = p[0] * dist * .6; streakPos[o + 2] = streakPos[o + 5] = p[2] * dist * .6; streakPos[o + 1] = mid + p[1] * dist * .5; streakPos[o + 4] = streakPos[o + 1] + len2 * dist * .5; });
    streaks.geometry.attributes.position.needsUpdate = true; streaks.material.color.set(f.ftl ? s.engines[0].jet : '#ffffff'); streaks.material.opacity = f.ftl ? .9 : .3;
  }
  if (mode === 'fly') {
    Snd.engine(burning ? (.35 + .65 * Math.exp(-h / 3e4)) * (s.boosters.some(b => b.fuel > 0) ? 1 : s.solid ? .7 : .25 + .75 * f.throttle) : 0, Math.min(1, Math.log10(s.ve + 10) / 6));
    Snd.wind(Math.min(1, Math.exp(-h / 9e3) * Math.hypot(f.v, f.vx) / 400)); if ((f.stress > .85 || f.heat > .85) && now % 500 < 20) Snd.alarm();
    while (passed < PLACES.length && h >= PLACES[passed][0]) { if (PLACES[passed][0] >= 90) say(`Passed ${PLACES[passed][1]}`); passed++; }
    hud(f, s);
  }
  if ((toastAt -= dt) < 0) $('toast').classList.remove('on');
  show(out ? scene : indoors, cam, out && h > 2e4 ? { shafts: 0 } : {});
}
function hud(f, s) {
  const pct = (id, v, bad) => { $(id).style.width = Math.max(0, Math.min(1, v)) * 100 + '%'; $(id).style.background = bad ? '#ff4b2b' : ''; };
  $('alt').textContent = fmtDist(f.h); $('speed').textContent = f.v < -1 ? `Falling at ${fmtSpeed(Math.hypot(f.v, f.vx))}` : fmtSpeed(f.v);
  const pk = peakOf(f); $('clock').textContent = `${fmtTime(f.T)}${f.warp > 1.5 ? `, sped up ${num(Math.round(f.warp))} ×` : ''}${f.v > 0 && f.h > 50 && !f.ftl ? pk === Infinity ? ', leaving Earth for good' : f.guide.peakReadout || save.ai >= 3 ? `, coasts to ${fmtDist(pk)}` : `, coasts to about ${fmtDist(+pk.toPrecision(1))}` : ''}`;
  pct('mf', s.fuel / s.fuel0); pct('mt', s.solid ? 1 : f.throttle); pct('ms', f.stress, f.stress > .8); pct('mh', f.heat, f.heat > .8);
  $('stg').textContent = f.i >= f.stages.length ? 'Nose only' : s.warp && s.fuel > 0 && !f.ftl ? 'Warp engine starts past 1 million km' : `Stage ${f.i + 1} of ${f.stages.length}${s.fuel > 0 ? '' : ', empty'}${s.solid && s.fuel > 0 ? ', no throttle' : ''}`;
  const skate = f.rovers.find(r => !r.moon && !r.rock), fx = fallPoint(f), rows = [passed < PLACES.length ? `Next: ${PLACES[passed][1]}, ${fmtDist(PLACES[passed][0])}` : ''];
  if (f.rock === 'coming') rows.push(`Asteroid at ${fmtDist(ROCK)}`); if (f.h > 20 && f.h < 2e5 && Math.abs(f.x) > 50 || skate) rows.push(`Coming down ${fmtDist(Math.abs(fx))} ${fx < 0 ? 'west' : 'east'}`); if (skate) rows.push(...SITES.map(x => `${x.name}: ${fmtDist(x.x)} east, give or take ${fmtDist(x.tol)}`));
  if (f.v < 0 && f.cda && !f.chute) rows.push(`Parachute opens below ${f.vmax} m/s`); if (f.data.length) rows.push(`${f.data.length} science reading${f.data.length > 1 ? 's' : ''} aboard`);
  $('goal').textContent = rows.filter(Boolean).join('\n'); $('dial').firstChild.style.transform = `rotate(${f.tilt}rad)`; padState();
}
$('goal').insertAdjacentHTML('afterend', '<div id="dial" aria-hidden="true"><i></i></div>');
$('goal').parentNode.style.cssText = 'position:absolute;top:14px;right:18px;max-width:46vw'; $('goal').style.cssText = 'position:static;max-width:none';
window.Savior = { get save() { return save; }, get flight() { return flight; }, get mode() { return sub === Field ? 'field' : sub === Ship ? 'ship' : mode; }, store };
draw(); hub('shed', !save.woke); requestAnimationFrame(frame);
})();

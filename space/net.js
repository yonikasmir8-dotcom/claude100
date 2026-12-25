// Online play. One side runs the world (the Node server, or a player hosting a room) and sends only what changed.
// shortcut: every client receives the whole world, so a modified client could look behind closed borders; filter chunks per player if play becomes competitive.
const GROUP = 8, slim = v => JSON.stringify(v, (k, x) => typeof x === 'number' && !Number.isInteger(x) ? +x.toPrecision(4) : x);
// A cheap fingerprint of a strip of land, so that only strips that changed are written out again.
// shortcut: 53 bits of hash; two different strips could in theory look alike, and the change would then wait for the next one.
function stamp(l, a, z) {
  let h = 7, g = 11; const add = n => { h = Math.imul(h ^ n, 16777619); g = Math.imul(g, 31) + n | 0; };
  for (let i = a; i < z; i++) { const t = l[i]; for (const k in t) { const v = t[k]; add(k.charCodeAt(0) * 256 + k.charCodeAt(k.length - 1)); if (typeof v === 'number') add(v * 1024 | 0); else if (v) { const s = typeof v === 'string' ? v : JSON.stringify(v); for (let x = 0; x < s.length; x++) add(s.charCodeAt(x)); } } add(-1); }
  return (h >>> 0) * 2097152 + (g >>> 11);
}
const strips = new WeakMap();
// One chunk per field of the world and of each people, per army list and per strip of land, so a quiet second costs almost nothing.
function chunks(W) {
  const out = new Map(), { sys, civs, armies, fleets, ...meta } = W, put = (k, v) => { if (v !== undefined) out.set(k, slim(v)); };
  for (const k in meta) put('m' + k, meta[k]); out.set('mt', String(W.t)); put('a', armies); put('f', fleets); put('o', sys.map(s => [s.o, s.an ? 1 : 0]));
  civs.forEach((c, i) => { for (const k in c) put(`c${i}.${k}`, c[k]); });
  sys.forEach((s, p) => { const { tiles, o, an, ...info } = s; put('s' + p, [info, tiles.length]); 
    let old = strips.get(tiles); if (!old) strips.set(tiles, old = []);
    for (let g = 0; g * GROUP < tiles.length; g++) { const z = Math.min(tiles.length, (g + 1) * GROUP), h = stamp(tiles, g * GROUP, z); if (!old[g] || old[g][0] !== h) old[g] = [h, slim(tiles.slice(g * GROUP, z))]; out.set(`t${p}.${g}`, old[g][1]); }
  });
  put('z', out.size); return out;
}
// Returns the chunks this receiver has not seen yet, and remembers them as sent.
function changes(W, sent, all) { const d = []; for (const [k, v] of all || chunks(W)) if (sent.get(k) !== v) { sent.set(k, v); d.push([k, v]); } return d; }
// The receiving side: collects chunks and offers a world once every piece has arrived.
class Mirror {
  constructor() { this.W = { sys: [], civs: [] }; this.got = new Set(); this.ready = false; }
  put(k, json) {
    const v = JSON.parse(json), W = this.W, [a, b] = k.slice(1).split('.'), n = +a, land = () => W.sys[n] ||= { tiles: [] }; if (k !== 'z') this.got.add(k);
    if (k === 'z') this.need = v; else if (k === 'a') W.armies = v; else if (k === 'f') W.fleets = v; else if (k === 'o') this.o = v; else if (k[0] === 'm') W[k.slice(1)] = v;
    else if (k[0] === 'c') { (W.civs[n] ||= {})[b] = v; if (b === 's') this.index(n); } else if (k[0] === 's') Object.assign(land(), v[0]); else if (k[0] === 't') v.forEach((t, i) => { land().tiles[b * GROUP + i] = t; });
    if (this.o && (k === 'o' || !this.ready)) this.o.forEach((x, i) => { if (W.sys[i]) { W.sys[i].o = x[0]; W.sys[i].an = !!x[1]; } });
    return this.ready ||= !!this.need && this.got.size >= this.need;
  }
  // c.s.at, who holds which territories, is not sent: it is worked out here the first time somebody asks.
  index(n) { const W = this.W; let at; Object.defineProperty(W.civs[n].s, 'at', { configurable: true, get() { if (!at) { at = new Map(); W.sys.forEach((s, p) => { const l = []; if (s && s.o >= -1 && (s.o >= 0 || s.home)) s.tiles.forEach((t, i) => { if (t.o === n) l.push(i); }); if (l.length) at.set(p, l); }); } return at; } }); }
}

// ---- Browser transports. Each offers: me, code, send(name, args) → error or null, close(). ----
const post = async (url, body) => { const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }), d = await r.json().catch(() => ({})); if (!r.ok) throw Error(d.error || 'The server did not answer'); return d; };
async function joinServer({ code, name, make }, on) {
  const s = await post(code ? 'api/join' : 'api/create', { code, name, ...make }), M = new Mirror(), es = new EventSource(`api/stream?room=${s.code}&token=${s.token}`); let lost = false;
  es.onmessage = e => { if (lost) { lost = false; on.link?.(true); } for (const [k, v] of JSON.parse(e.data)) M.put(k, v); if (M.ready) on.world(M.W); };
  es.addEventListener('gone', () => { es.close(); on.ended?.('This room has closed.'); });
  es.onerror = () => { if (es.readyState === 2) on.ended?.('The connection to this room was lost.'); else if (!lost) { lost = true; on.link?.(false); } };
  return { me: s.me, code: s.code, send: (n, a) => post('api/cmd', { room: s.code, token: s.token, n, a }).then(r => r.error || null, e => e.message), close() { es.close(); navigator.sendBeacon?.('api/leave', JSON.stringify({ room: s.code, token: s.token })); } };
}
// A world of one's own, run by simworker.js so that the page never waits for it. start: { W } for a saved world, or { make } with newWorld() options.
// Answers null where workers are not allowed (a page opened from disk, very old browsers): then run tick() on the page as before.
// Beyond the other links it has: W, speed(v), hold(why, on), save() → JSON text, settle(battleReport(B, fled)) → what happened. on.error(text, stopped) hears of faults.
async function localLink(start, on, me = 0) {
  if (typeof Worker === 'undefined') return null; const base = new URL('.', document.baseURI).href;
  const open = url => new Promise(ok => { let w; try { w = new Worker(url); } catch { return ok(null); } const no = () => { w.terminate(); ok(null); }, t = setTimeout(no, 15000); w.onerror = e => { e.preventDefault?.(); clearTimeout(t); no(); }; w.onmessage = e => { if (e.data.k === 'up') { clearTimeout(t); ok(w); } }; });
  let w = location.protocol === 'file:' ? null : await open(base + 'simworker.js');
  if (!w && location.protocol !== 'file:') { const b = URL.createObjectURL(new Blob([`self.BASE=${JSON.stringify(base)};importScripts(self.BASE+'simworker.js')`], { type: 'text/javascript' })); w = await open(b); URL.revokeObjectURL(b); } // a sandboxed frame has no origin, but may start a blob
  return w && linkWorker(w, start, on, me);
}
function linkWorker(w, start, on, me = 0) {
  const M = new Mirror(), waits = new Map(); let id = 0, whole = null, shut = false;
  const ask = m => new Promise(done => { if (shut) return done(m.k === 'save' ? null : 'This world is closed'); waits.set(++id, done); w.postMessage({ ...m, id }); });
  const unseen = () => w.postMessage({ k: 'hold', why: 'hidden', on: document.hidden });
  const link = { me, local: true, W: M.W, send: (n, a) => ask({ k: 'cmd', who: me, n, a }), speed: v => w.postMessage({ k: 'speed', v }), hold: (why, on) => w.postMessage({ k: 'hold', why, on }), settle: r => ask({ k: 'settle', who: me, r }), save: () => ask({ k: 'save' }), close() { shut = true; w.terminate(); for (const f of waits.values()) f(null); waits.clear(); if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', unseen); } };
  return new Promise((ok, no) => {
    w.onmessage = ({ data: m }) => {
      if (shut) return;
      if (m.k === 'd') { for (const [k, v] of m.d) M.put(k, v); if (m.end && M.ready) { if (!whole) { whole = link; ok(link); } on.world?.(M.W); } }
      else if (m.k === 're') { const f = waits.get(m.id); waits.delete(m.id); f?.(m.out); }
      else if (m.k === 'error') { if (whole) console.error(m.text); else { link.close(); no(Error('That world could not be opened.')); } on.error?.(m.text, m.stop); }
    };
    w.onerror = e => { const t = e.message || 'The world stopped'; if (!whole) no(Error(t)); on.error?.(t, true); for (const f of waits.values()) f(t); waits.clear(); };
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', unseen);
    w.postMessage(start.make ? { k: 'new', o: start.make } : { k: 'load', W: start.W, me });
  });
}
// Rooms on a hosted page: the host's device runs the world. Once a second it packs what changed into one squeezed batch and sends it in
// numbered pieces. Messages may drop: a guest who misses one says hello again and gets the whole world.
const PART = 3600, RATE = 6, roomCode = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 24)]).join('');
const through = async (data, s) => new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(s)).arrayBuffer());
const pack = async v => { const u = await through(JSON.stringify(v), new CompressionStream('deflate-raw')); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
const unpack = async s => JSON.parse(new TextDecoder().decode(await through(Uint8Array.from(atob(s), c => c.charCodeAt(0)), new DecompressionStream('deflate-raw'))));
async function hostRoom(lobby, W) {
  if (typeof CompressionStream === 'undefined') throw Error('This browser is too old to host a world.');
  const code = roomCode(), room = await lobby.join('t3-' + code.toLowerCase()), seats = new Map(), sent = new Map(), strikes = new Map(); let turn = 0, v = 0, line = [], busy = false;
  room.presence({ host: true });
  room.on('hello', m => { if (m.sameTab) return; let i = seats.get(m.peer); if (i === undefined) { i = seats.size < 15 ? takeSeat(W, m.data && m.data.name) : -1; if (i >= 0) seats.set(m.peer, i); } room.emit('seat', { to: m.peer, me: i }); if (i >= 0) sent.clear(); });
  room.on('cmd', async m => { const i = seats.get(m.peer), d = m.data || {}, n = (strikes.get(m.peer) || 0) + 1; strikes.set(m.peer, n); if (i === undefined || n > 40) return; const error = cmd(W, i, d.n, d.a); if (error) room.emit('no', { to: m.peer, id: d.id, error }); });
  room.onPeers(c => { for (const p of c.left) if (seats.has(p.peer)) { leaveSeat(W, seats.get(p.peer)); seats.delete(p.peer); } });
  const pump = setInterval(async () => {
    if (!seats.size) return; if (++turn % 5 === 0) strikes.clear();
    for (const p of line.splice(0, RATE)) room.emit('st', p).catch(() => {});
    if (line.length || busy || turn % 5) return; busy = true; const s = await pack(changes(W, sent)), n = Math.ceil(s.length / PART); v++; line = Array.from({ length: n }, (_, i) => ({ v, i, n, d: s.slice(i * PART, (i + 1) * PART) })); busy = false;
  }, 200);
  return { me: 0, code, host: true, seats, send: async (n, a) => cmd(W, 0, n, a), close() { clearInterval(pump); room.emit('bye', {}); room.leave(); } };
}
async function joinRoom(lobby, { code, name }, on) {
  const room = await lobby.join('t3-' + code.toLowerCase().replace(/[^a-z]/g, '')), M = new Mirror(), waits = new Map(); let me = null, id = 0, heard = Date.now(), batch = null, last = 0, asked = 0;
  const host = () => room.peers().find(p => p.presence.host), mine = () => room.peers().find(p => p.sameTab)?.peer;
  room.on('no', m => { const f = waits.get(m.data.id); if (m.data.to === mine() && f) { waits.delete(m.data.id); f(String(m.data.error)); } });
  room.on('bye', m => { if (m.peer === host()?.peer || !host()) on.ended?.('The host has closed this world.'); });
  const lost = () => { if (me !== null && Date.now() - asked > 6000) { asked = Date.now(); room.emit('hello', { name }).catch(() => {}); } };
  room.on('st', async m => {
    if (m.peer !== host()?.peer) return; heard = Date.now(); const d = m.data; if (!batch || batch.v !== d.v) { if (batch && batch.n) lost(); batch = { v: d.v, l: [], n: d.n }; } if (batch.l[d.i] === undefined) { batch.l[d.i] = d.d; batch.n--; } if (batch.n) return;
    if (last && d.v > last + 1) lost(); last = d.v; try { for (const [k, j] of await unpack(batch.l.join(''))) M.put(k, j); } catch { return lost(); } if (M.ready && me !== null) on.world(M.W);
  });
  await new Promise((ok, no) => { let tries = 0; const t = setInterval(() => { if (++tries > 14) { clearInterval(t); room.leave(); no(Error('No open world answers to that code.')); } else if (host()) room.emit('hello', { name }).catch(() => {}); }, 900); room.on('seat', m => { if (m.data.to !== mine() || me !== null) return; clearInterval(t); if (m.data.me < 0) { room.leave(); return no(Error('That world is full.')); } me = m.data.me; ok(); }); });
  const watch = setInterval(() => on.link?.(Date.now() - heard < 8000), 2000);
  return { me, code, send: (n, a) => new Promise(done => { const k = ++id; waits.set(k, done); setTimeout(() => { if (waits.delete(k)) done(null); }, 1500); room.emit('cmd', { n, a, id: k }).catch(e => { waits.delete(k); done(e.code === 'not_permitted' ? 'Ask the owner of this page for contributor access to play here' : 'Not sent. Try again'); }); }), close() { clearInterval(watch); room.leave(); } };
}
if (typeof module !== 'undefined') module.exports = { chunks, changes, Mirror, linkWorker, hostRoom, joinRoom };

// Online server for Type Three. Run: node space/server.js, then open http://localhost:8080
// No dependencies. It serves the game and runs every room's world; clients only send commands, which sim.js validates.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), zlib = require('zlib'), S = require('./sim.js'), N = require('./net.js');
const PORT = +process.env.PORT || 8080, MAX_ROOMS = +process.env.MAX_ROOMS || 40, IDLE = 10 * 60e3, AWAY = 45e3;
const KINDS = { html: 'text/html', css: 'text/css', js: 'text/javascript', webmanifest: 'application/manifest+json', svg: 'image/svg+xml', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', json: 'application/json', woff2: 'font/woff2' };
const FILES = ['index.html', 'style.css', 'kit.css', 'screens.css', 'data.js', 'paths.js', 'more.js', 'tales.js', 'saga.js', 'fate.js', 'war.js', 'sim.js', 'battle.js', 'net.js', 'simworker.js', 'models.js', 'gfx.js', 'flags.js', 'people.js', 'panels.js', 'tutorial.js', 'ui.js', 'three.min.js', 'sw.js', 'manifest.webmanifest', 'icon.svg'];
// Pictures: any plain name under art/. The pattern has no room for a dot outside the ending, so nobody climbs out of the folder.
const served = f => FILES.includes(f) || /^art(\/[\w-]+)+\.(webp|png|jpg|svg|json|woff2)$/.test(f);
const rooms = new Map(), joins = new Map();
const reply = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };
const oops = (code, text) => Object.assign(Error(text), { code });
const body = req => new Promise((ok, no) => { let s = ''; req.on('data', d => { s += d; if (s.length > 4096) { no(oops(413, 'Too large')); req.destroy(); } }); req.on('end', () => { try { const v = JSON.parse(s); v && typeof v === 'object' ? ok(v) : no(oops(400, 'Bad request')); } catch { no(oops(400, 'Bad request')); } }); req.on('error', no); });
const seatIn = (r, me) => { const token = crypto.randomBytes(16).toString('hex'); r.seats.set(token, { me, res: null, sent: new Map(), left: Date.now(), n: 0 }); return token; };
// At most 12 rooms made or joined a minute from one address.
const limit = req => { const k = req.socket.remoteAddress, n = (joins.get(k) || 0) + 1; joins.set(k, n); if (n > 12) throw oops(429, 'Too many tries. Wait a minute'); };
setInterval(() => joins.clear(), 60e3).unref();

const api = {
  async create(req, b) {
    limit(req); if (rooms.size >= MAX_ROOMS) throw oops(503, 'The server is full. Try again later');
    const f = Number.isInteger(b.f) && b.f >= 0 && b.f < FACTIONS.length ? b.f : 0, size = [150, 400, 1000].includes(b.size) ? b.size : 400, diff = level(b.diff), speed = [1, 2, 4].includes(b.speed) ? b.speed : 1, pace = [1, 3, 8, 20].includes(b.pace) ? b.pace : 3;
    const W = S.newWorld({ seats: [{ n: '', f }], size, diff, pace }); W.civs[0].ai = true; const me = S.takeSeat(W, b.name);
    let code; do code = Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[crypto.randomInt(24)]).join(''); while (rooms.has(code));
    const r = { W, speed, seats: new Map(), seen: Date.now() }; rooms.set(code, r); return { code, me, token: seatIn(r, me) };
  },
  async join(req, b) {
    limit(req); const code = String(b.code || '').toUpperCase(), r = rooms.get(code); if (!r) throw oops(404, 'No open world answers to that code.');
    const me = S.takeSeat(r.W, b.name); if (me < 0) throw oops(409, 'That world is full.'); return { code, me, token: seatIn(r, me) };
  },
  async cmd(req, b) { const s = rooms.get(b.room)?.seats.get(b.token); if (!s) throw oops(403, 'You are not in this room'); if (++s.n > 30) throw oops(429, 'Slow down'); return { error: S.cmd(rooms.get(b.room).W, s.me, b.n, b.a) }; },
  async leave(req, b) { const r = rooms.get(b.room), s = r?.seats.get(b.token); if (s) { s.res?.end(); r.seats.delete(b.token); S.leaveSeat(r.W, s.me); } return {}; },
};
function stream(req, res, q) {
  const r = rooms.get(q.get('room')), s = r?.seats.get(q.get('token'));
  const gz = /\bgzip\b/.test(req.headers['accept-encoding'] || '');
  res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-accel-buffering': 'no', ...(gz && { 'content-encoding': 'gzip' }) });
  if (gz) { const z = zlib.createGzip({ flush: zlib.constants.Z_SYNC_FLUSH }); z.pipe(res); z.on('error', () => {}); res = z; }
  if (!s) { res.write('event: gone\ndata: {}\n\n'); return res.end(); }
  s.res?.end(); s.res = res; s.sent = new Map(); s.left = 0; req.on('close', () => { if (s.res === res) { s.res = null; s.left = Date.now(); } });
}
const server = http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, 'http://x'), p = decodeURIComponent(u.pathname);
    if (req.method === 'POST' && p.startsWith('/api/') && Object.hasOwn(api, p.slice(5))) return reply(res, 200, await api[p.slice(5)](req, await body(req)));
    if (req.method !== 'GET') return reply(res, 405, { error: 'Not allowed' });
    if (p === '/api/stream') return stream(req, res, u.searchParams);
    if (p === '/api/ping') return reply(res, 200, { type3: true });
    const f = p === '/' ? 'index.html' : p.slice(1); if (!served(f)) return reply(res, 404, { error: 'Not found' });
    fs.createReadStream(path.join(__dirname, f)).on('open', function () { res.writeHead(200, { 'content-type': KINDS[f.split('.').pop()], 'cache-control': f.startsWith('art/') ? 'max-age=3600' : 'no-cache', 'x-content-type-options': 'nosniff' }); this.pipe(res); }).on('error', () => res.headersSent ? res.destroy() : reply(res, 404, { error: 'Not found' }));
  } catch (e) { if (!e.code || e.code > 599 || typeof e.code !== 'number') console.error(e); if (!res.headersSent) reply(res, typeof e.code === 'number' ? e.code : 500, { error: typeof e.code === 'number' ? e.message : 'Something went wrong' }); }
});
let n = 0;
setInterval(() => {
  n++;
  for (const [code, r] of rooms) {
    try {
      const live = [...r.seats.values()].some(s => s.res); if (live) r.seen = Date.now(); else if (Date.now() - r.seen > IDLE) { rooms.delete(code); continue; }
      if (live) for (let i = 0; i < r.speed; i++) S.tick(r.W);
      for (const [t, s] of r.seats) { if (n % 4 === 0) s.n = 0; if (!s.res && s.left && Date.now() - s.left > AWAY) { r.seats.delete(t); S.leaveSeat(r.W, s.me); } }
      if (n % 2 || !live) continue;
      const all = N.chunks(r.W);
      for (const s of r.seats.values()) if (s.res && s.res.writableLength < 2e6) { const d = N.changes(r.W, s.sent, all); if (d.length) s.res.write(`data: ${JSON.stringify(d)}\n\n`); }
    } catch (e) { console.error('Room', code, 'closed after an error:', e); for (const s of r.seats.values()) s.res?.end('event: gone\ndata: {}\n\n'); rooms.delete(code); }
  }
}, 250);
server.listen(PORT, () => console.log(`Type Three is running on http://localhost:${PORT}`));

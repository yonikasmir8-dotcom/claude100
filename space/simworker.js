// The single player's world, run off the main thread. localLink() in net.js is the page's side of this.
//
// Protocol. Every message is a plain object with a kind k.
//   page → worker
//     { k: 'load', W, me }          take over a saved world (object or JSON text). Old saves are brought up to date here.
//     { k: 'new', o }               make a world: o are the options of newWorld()
//     { k: 'cmd', id, who, n, a }   carry out command n with arguments a for people number who. Works while time stands still.
//     { k: 'speed', v }             0 stands still, 1, 3, 8 … times normal
//     { k: 'hold', why, on }        stop time for a reason ('battle', 'dialog', 'hidden'); it runs again when no reason is left
//     { k: 'settle', id, who, r }   write a battle fought by hand back to the world. r comes from battleReport() in battle.js
//     { k: 'save', id }             ask for the whole world as JSON text, at full precision
//   worker → page
//     { k: 'up' }                   scripts are in, send 'load' or 'new'
//     { k: 'd', d, end }            changed chunks [[key, json], …] for Mirror.put(). end: the last piece of this update, so the world is whole again
//     { k: 're', id, out }          the one answer to 'cmd' (null or what went wrong), 'settle' (what happened) or 'save' (text). Always after the update it caused
//     { k: 'error', text, stop }    something threw. stop: time has been stopped because it keeps happening
{
  const FILES = ['data.js', 'paths.js', 'more.js', 'tales.js', 'saga.js', 'people.js', 'fate.js', 'war.js', 'sim.js', 'battle.js', 'net.js'], node = typeof importScripts !== 'function';
  if (node) { for (const f of ['./sim.js', './battle.js', './net.js']) Object.assign(globalThis, require(f)); const p = require('worker_threads').parentPort; globalThis.postMessage = m => p.postMessage(m); p.on('message', m => onmessage({ data: m })); }
  else importScripts(...FILES.map(f => (self.BASE || '') + f)); // BASE: set when this file was started from a blob, which has no folder of its own
  const PIECE = 60000, holds = new Set(); let W = null, speed = 1, owed = 0, last = 0, sent = new Map(), next = 0, faults = 0;
  // Sends what changed, in pieces small enough that the page never stops to read one.
  function show() {
    const t = performance.now(), d = changes(W, sent); let l = [], n = 0;
    for (const x of d) { l.push(x); if ((n += x[1].length) > PIECE) { postMessage({ k: 'd', d: l }); l = []; n = 0; } }
    if (d.length) postMessage({ k: 'd', d: l, end: true });
    next = performance.now() + Math.max(230, (performance.now() - t) * 6); // never more than a seventh of this thread's time
  }
  const oops = e => { faults++; if (faults === 5) speed = 0; if (faults < 6) postMessage({ k: 'error', text: String(e && e.stack || e), stop: faults === 5 }); };
  function begin(w) { W = enlistWorld(w); census(W); sent = new Map(); owed = faults = 0; show(); }
  const doing = {
    load(m) { begin(typeof m.W === 'string' ? JSON.parse(m.W) : m.W); }, new(m) { begin(newWorld(m.o)); },
    cmd(m) { return cmd(W, m.who, m.n, m.a); }, settle(m) { return settleBattle(W, m.who, m.r); }, save() { return JSON.stringify(W); },
    speed(m) { speed = Math.max(0, Math.min(20, +m.v || 0)); owed = 0; faults = 0; }, hold(m) { m.on ? holds.add(m.why) : holds.delete(m.why); owed = 0; },
  };
  globalThis.onmessage = e => {
    const m = e.data; if (!Object.hasOwn(doing, m.k)) return; let out = null;
    try { out = doing[m.k](m); if (W && /^(cmd|settle|speed|hold)$/.test(m.k)) show(); } catch (x) { oops(x); out = m.k === 'save' ? null : 'Something went wrong'; }
    if (m.id !== undefined) postMessage({ k: 're', id: m.id, out: out === undefined ? null : out });
  };
  setInterval(() => {
    const now = performance.now(), dt = Math.min(1, (now - last) / 1000); last = now; if (!W || !speed || holds.size) return;
    owed += dt * speed; try { while (owed >= STEP && performance.now() - now < 90) { owed -= STEP; tick(W); } if (now >= next) show(); } catch (x) { owed = 0; oops(x); }
    if (owed > STEP * 2) owed = STEP * 2; // a slow device runs behind the clock rather than building up a debt
  }, 20);
  postMessage({ k: 'up' });
}

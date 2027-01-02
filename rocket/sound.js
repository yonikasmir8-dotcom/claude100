// All game audio, synthesised with WebAudio. Every call is a no-op until unlock() runs from a click or key press.
const Snd = (() => {
  const KEY = 'btw-mute'; let muted = false, ctx, out, sfx, tunes, hall, noise, loops, mode = '', timer, next = 0, bar = 0;
  try { muted = localStorage.getItem(KEY) === '1'; } catch { /* storage is off */ }
  const rand = (a, b) => a + Math.random() * (b - a), hz = n => 440 * 2 ** ((n - 69) / 12);

  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  const filter = (type, f, q, to) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(to); return n; };
  // attack, then exponential fall to silence
  const env = (t, peak, a, d, to) => { const g = gain(0, to); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); return g; };
  function tone(type, f1, f2, at, a, d, peak, to = sfx) {
    const t = ctx.currentTime + at, o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f1, t); if (f2 !== f1) o.frequency.exponentialRampToValueAtTime(f2, t + a + d);
    o.connect(env(t, peak, a, d, to)); o.start(t); o.stop(t + a + d + .05);
  }
  function hiss(type, f1, f2, q, at, a, d, peak, to = sfx) {
    const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = filter(type, f1, q, env(t, peak, a, d, to)); s.buffer = noise; s.loop = true;
    f.frequency.setValueAtTime(f1, t); f.frequency.exponentialRampToValueAtTime(f2, t + a + d); s.connect(f); s.start(t, rand(0, 3)); s.stop(t + a + d + .05);
  }

  function build() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const limit = ctx.createDynamicsCompressor(); limit.threshold.value = -16; limit.knee.value = 10; limit.ratio.value = 10; limit.attack.value = .003; limit.release.value = .2;
    out = gain(muted ? 0 : .7, limit); limit.connect(ctx.destination);
    sfx = gain(.8, out); tunes = gain(.34, out);
    noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // room echo, a decaying noise tail
    const rev = ctx.createConvolver(), ir = ctx.createBuffer(2, Math.round(ctx.sampleRate * 2.6), ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const b = ir.getChannelData(c); for (let i = 0; i < b.length; i++) b[i] = (Math.random() * 2 - 1) * (1 - i / b.length) ** 3; }
    rev.buffer = ir; rev.connect(gain(.5, out)); hall = gain(1, rev); sfx.connect(gain(.1, hall)); tunes.connect(gain(.8, hall));

    const src = (rate, to) => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.playbackRate.value = rate; s.connect(to); s.start(); return s; };
    const osc = (type, f, to) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); o.start(); return o; };
    // engine: sub thump, rolling low noise with a slow flutter, and a bright roar on top
    const eng = gain(0, out), low = filter('lowpass', 130, 1.2, gain(2.6, eng)), flutter = gain(1, low), roarG = gain(.1, eng), roar = filter('bandpass', 500, .5, roarG);
    src(.45, flutter); src(.9, roar); osc('sine', 38, gain(.5, eng)); osc('triangle', 57, gain(.16, eng)); osc('sine', 11, gain(.3, flutter.gain)); osc('sine', 6.3, gain(.25, flutter.gain));
    const wnd = gain(0, out), wf = filter('bandpass', 420, 1.1, wnd); src(.6, wf); osc('sine', .17, gain(160, wf.frequency)); osc('sine', .43, gain(70, wf.frequency));
    const mot = gain(0, out), mf = filter('lowpass', 1100, 2, mot), m1 = osc('sawtooth', 90, gain(.5, mf)), m2 = osc('sawtooth', 91, gain(.4, mf)), m3 = osc('square', 180, gain(.12, mf));
    const las = gain(0, out), lf = filter('bandpass', 1400, 3, las); osc('sawtooth', 220, lf); osc('sawtooth', 331, lf); osc('square', 27, gain(500, lf.frequency)); src(1, filter('highpass', 3500, .5, gain(.25, las)));
    // welding arc: mains buzz chopping bright noise, so it spits rather than hums
    const arc = gain(0, out), chop = gain(.35, arc); osc('square', 100, gain(.35, chop.gain)); osc('sawtooth', 23, gain(.25, chop.gain)); src(1.3, filter('bandpass', 4200, .7, chop)); osc('sawtooth', 100, filter('lowpass', 700, 1, gain(.18, arc)));
    // desert: a hollow moan with grit hissing over it, and a storm that adds a low roar
    const gst = gain(0, out), gf = filter('bandpass', 260, 4, gain(1.6, gst)); src(.5, gf); src(1, filter('highpass', 4200, .5, gain(.07, gst))); osc('sine', .11, gain(110, gf.frequency)); osc('sine', .29, gain(45, gf.frequency));
    const sto = gain(0, out), sway = gain(.8, sto); src(.35, filter('lowpass', 190, .8, gain(1.7, sway))); src(.8, filter('bandpass', 950, .6, gain(.55, sway))); src(1.2, filter('highpass', 3800, .5, gain(.18, sway))); osc('sine', .37, gain(.25, sway.gain)); osc('sine', .9, gain(.12, sway.gain));
    // piston engines: a pulse at firing rate chops both tone and exhaust noise; war machines add a lumpy half-beat and clatter
    const motorcar = (f, cut, grit, lump) => { const g = gain(0, out), lp = filter('lowpass', cut, 1.5, g), chop = gain(.5, lp), o = osc('sawtooth', f, gain(.5, chop)), p = osc('square', f / 2, gain(.35, chop)), fire = osc('sawtooth', f / 4, gain(.45, chop.gain)), l = osc('sine', f / 8, gain(lump, chop.gain)); src(.5, gain(grit, chop)); return { g, lp, cut, f, o: [[o, 1], [p, .5], [fire, .25], [l, .125]] }; };
    const buggy = motorcar(72, 900, .5, .1), war = motorcar(40, 520, .9, .4); src(.7, filter('bandpass', 2100, 6, gain(.35, war.g)));
    // small geared joint: two whining tones and a little tooth noise
    const srv = gain(0, out), teeth = gain(.75, srv), vf = filter('bandpass', 1300, 1.2, teeth), s1 = osc('sawtooth', 240, gain(.5, vf)), s2 = osc('triangle', 723, gain(.5, vf)); osc('square', 46, gain(.22, teeth.gain)); src(1, filter('bandpass', 3100, 5, gain(.3, vf)));
    const sv = [[s1, 1], [s2, 3.01]];
    // fabricator: a print head sweeping back and forth over a bed hum, with a fan
    const fab = gain(0, out), ff = filter('bandpass', 900, 2, fab), f1 = osc('square', 392, gain(.16, ff)), f2 = osc('sawtooth', 588, gain(.14, ff)), stepLfo = osc('square', 1.6, gain(95, f1.frequency)); stepLfo.connect(gain(140, f2.frequency)); osc('triangle', .45, gain(420, ff.frequency)); osc('sine', 60, gain(.3, fab)); src(.9, filter('bandpass', 1500, .6, gain(.16, fab)));
    const spr = gain(0, out); src(1, filter('highpass', 3000, .6, gain(.5, spr))); src(.8, filter('bandpass', 7200, 2, gain(.7, spr))); osc('sine', 38, gain(.12, spr));
    const leak = gain(0, out), lh = filter('bandpass', 5200, 1.4, leak); src(1, lh); osc('sine', 7.1, gain(260, lh.frequency));
    loops = { eng, low, roar, roarG, wnd, wf, mot, mf, m: [[m1, 1], [m2, 1.013], [m3, 2]], las, arc, leak, lh, beat: 0, gst, gf, sto, buggy, war, srv, sv, fab, spr };
  }
  const glide = (p, v, k = .08) => p.setTargetAtTime(v, ctx.currentTime, k);

  // Music is written a bar at a time: a slow pad, a soft bass and sparse notes picked from the chord. Songs with `drum` get a beat.
  const SONGS = {
    shed: { len: 6, chords: [[45, 52, 57, 60, 64], [41, 48, 57, 60, 65], [48, 52, 55, 62, 64], [43, 50, 55, 59, 62]], wave: 'triangle', cut: 750, pluck: .55, up: 12 },
    space: { len: 9, chords: [[38, 50, 57, 62, 64], [36, 48, 55, 59, 64], [41, 48, 55, 57, 64], [45, 52, 55, 59, 62]], wave: 'sine', cut: 1300, pluck: .35, up: 24 },
    field: { len: 5, chords: [[40, 47, 52, 55, 59], [36, 48, 52, 55, 59], [43, 50, 55, 59, 62], [38, 50, 54, 57, 64]], wave: 'triangle', cut: 900, pluck: .7, up: 12 },
    ark: { len: 5, chords: [[36, 48, 55, 60, 64], [43, 50, 55, 59, 67], [45, 52, 57, 60, 69], [41, 53, 57, 60, 65]], wave: 'sawtooth', cut: 1500, pluck: .9, up: 12 },
    dome: { len: 8, chords: [[41, 53, 57, 60, 67], [38, 50, 57, 60, 65], [46, 50, 53, 58, 65], [36, 48, 55, 60, 64]], wave: 'sine', cut: 900, pluck: .28, up: 12, hum: true },
    wilds: { len: 10, chords: [[37, 49, 56, 63, 68], [40, 52, 56, 59, 66], [33, 45, 52, 59, 64], [42, 49, 54, 61, 68]], wave: 'sine', cut: 1600, pluck: .3, up: 24, life: true },
    desert: { len: 3.2, chords: [[38, 45, 50, 53, 57], [38, 46, 50, 53, 58], [36, 43, 48, 51, 55], [38, 45, 50, 51, 57]], wave: 'sawtooth', cut: 480, pluck: .12, up: 12, tribal: true },
    battle: { len: 2, chords: [[38, 50, 53, 57, 62], [38, 50, 53, 58, 62], [34, 46, 53, 58, 62], [33, 45, 49, 55, 61]], wave: 'sawtooth', cut: 700, pluck: 0, up: 12, drum: true },
  };
  function voice(type, f, t, a, d, peak, to) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = rand(-7, 7); o.connect(env(t, peak, a, d, to)); o.start(t); o.stop(t + a + d + .1); }
  function compose() {
    const s = SONGS[mode]; if (!s) return;
    if (next < ctx.currentTime) next = ctx.currentTime + .05; // also catches up after a hidden tab
    while (next < ctx.currentTime + 1.5) {
      const ch = s.chords[bar++ % 4], f = filter('lowpass', s.cut, .4, tunes); f.frequency.setValueAtTime(s.cut * .5, next); f.frequency.linearRampToValueAtTime(s.cut, next + s.len * .5);
      for (const n of ch.slice(1)) { voice(s.wave, hz(n), next, s.len * .4, s.len * .9, s.wave === 'sawtooth' ? .045 : .09, f); voice('sine', hz(n) * 1.003, next, s.len * .4, s.len * .9, .05, f); }
      if (s.drum) { const at = next - ctx.currentTime, b = s.len / 8; for (let i = 0; i < 8; i++) { voice('sawtooth', hz(ch[0] + (i % 4 === 3 ? 12 : 0)), next + i * b, .006, b * .7, .2, f); if (i % 2 === 0) tone('sine', 120, 42, at + i * b, .003, .22, .5, tunes); if (i % 4 === 2) hiss('bandpass', 1900, 900, .8, at + i * b, .002, .16, .4, tunes); hiss('highpass', 7000, 7000, 1, at + i * b + b / 2, .001, .04, .12, tunes); } }
      else if (s.tribal) { // big skin drums in twelve, low strings sawing underneath, metal hit at the turn
        const at = next - ctx.currentTime, b = s.len / 12;
        for (let i = 0; i < 12; i++) {
          voice('sawtooth', hz(ch[0] - (i % 6 === 5 ? 2 : 0)), next + i * b, .03, b * .9, i % 3 ? .1 : .19, f);
          if ('x..x.xx..x.x'[i] === 'x') { tone('sine', i % 6 ? 92 : 110, i % 6 ? 50 : 38, at + i * b, .004, .34, i % 6 ? .45 : .8, tunes); hiss('lowpass', 700, 160, 1, at + i * b, .002, .09, .4, tunes); }
          if (i % 2) hiss('bandpass', 5200, 4200, 2, at + i * b, .004, .05, .1, tunes);
        }
        if (bar % 2 === 0) { hiss('bandpass', 1300, 800, 9, at + 10 * b, .002, .5, .7, tunes); tone('square', 233, 228, at + 10 * b, .002, .4, .04, tunes); }
      } else voice('sine', hz(ch[0]), next, .3, s.len, .2, tunes);
      if (s.hum) { voice('triangle', 60, next, 1.5, s.len, .1, tunes); voice('sine', 120, next, 2, s.len, .05, tunes); hiss('lowpass', 380, 240, .5, next - ctx.currentTime, s.len * .4, s.len * .8, .09, tunes); } // air plant
      if (s.life) { hiss('bandpass', 300, 620, .8, next - ctx.currentTime, s.len * .5, s.len * .6, .14, tunes); for (let i = 0; i < 2; i++) if (Math.random() < .7) call(next - ctx.currentTime + rand(0, s.len), .22, tunes); }
      for (let i = 0; i < 8; i++) if (Math.random() < s.pluck * (i % 2 ? .45 : .8)) { const n = ch[1 + Math.floor(Math.random() * 4)] + s.up; voice('sine', hz(n), next + i * s.len / 8, .012, 1.6, rand(.05, .11), tunes); voice('triangle', hz(n) * 2, next + i * s.len / 8, .008, .5, .018, tunes); }
      next += s.len;
    }
  }

  // one creature voice: a gliding, wavering note with a second throat a fifth above
  function call(at, peak, to = sfx) {
    const t = ctx.currentTime + at, f = rand(170, 620), d = rand(.7, 1.8), bendy = rand(.6, 1.7), g = env(t, peak, d * .3, d * .7, to), w = ctx.createOscillator(), wg = ctx.createGain(); w.frequency.value = rand(5, 11); wg.gain.value = f * .05; w.connect(wg); w.start(t); w.stop(t + d + .1);
    for (const k of [1, 1.5]) { const o = ctx.createOscillator(); o.type = k === 1 ? 'triangle' : 'sine'; o.frequency.setValueAtTime(f * k, t); o.frequency.exponentialRampToValueAtTime(f * k * bendy, t + d * .6); o.frequency.exponentialRampToValueAtTime(f * k * .8, t + d); wg.connect(o.frequency); o.connect(g); o.start(t); o.stop(t + d + .1); }
  }

  const fx = {
    click() { tone('triangle', 900, 500, 0, .002, .05, .3); hiss('highpass', 3000, 3000, .5, 0, .001, .02, .06); },
    buy() { [76, 83, 88].forEach((n, i) => tone('triangle', hz(n), hz(n), i * .06, .004, .28, .16)); hiss('highpass', 6000, 8000, 1, .1, .003, .18, .05); },
    deny() { tone('square', 150, 110, 0, .005, .12, .12); tone('square', 120, 85, .13, .005, .18, .12); },
    clunk() { tone('sine', 130, 48, 0, .002, .28, .6); hiss('bandpass', 1700, 500, 2, 0, .001, .09, .5); tone('triangle', 520, 480, .01, .002, .35, .07); hiss('lowpass', 900, 200, 1, .06, .02, .5, .22); },
    boom() { hiss('lowpass', 2600, 60, .8, 0, .004, 2.6, 1.3); hiss('bandpass', 700, 120, .6, .03, .01, 1.2, .8); tone('sine', 95, 24, 0, .003, 1.7, .9); for (let i = 0; i < 9; i++) hiss('bandpass', rand(900, 3500), 500, 4, rand(.2, 1.8), .002, .08, .18); },
    chute() { hiss('bandpass', 500, 1600, .8, 0, .16, .18, .5); tone('sine', 110, 50, .3, .004, .3, .6); hiss('lowpass', 1500, 300, 1, .3, .004, .9, .5); },
    rip() { for (let i = 0; i < 12; i++) hiss('bandpass', rand(1500, 4200), 1100, 2, i * .035 + rand(0, .02), .002, .05, .4); hiss('lowpass', 900, 250, 1, .35, .02, .6, .35); },
    beep(hi) { const f = hi ? 1180 : 590; tone('sine', f, f, 0, .005, hi ? .55 : .16, .25); tone('triangle', f * 2, f * 2, 0, .005, hi ? .3 : .08, .05); },
    ping() { for (let i = 0; i < 3; i++) tone('sine', 1320, 1180, i * .34, .004, .5, .26 / (1 + i * 1.6)); },
    pick() { [72, 79, 84].forEach((n, i) => tone('sine', hz(n), hz(n) * 1.01, i * .055, .004, .2, .2)); },
    mine() { hiss('bandpass', rand(500, 1100), 260, 1.4, 0, .002, .12, .6); tone('triangle', rand(150, 210), 70, 0, .002, .1, .3); },
    place() { tone('sine', 210, 95, 0, .002, .11, .5); hiss('lowpass', 1400, 400, 1, 0, .001, .06, .3); },
    craft() { for (let i = 0; i < 3; i++) { tone('square', 640 + i * 90, 600 + i * 90, i * .12, .002, .07, .07); hiss('bandpass', 2600, 1800, 5, i * .12, .001, .06, .3); } tone('triangle', hz(79), hz(79), .38, .005, .5, .2); },
    alarm() { tone('square', 740, 740, 0, .01, .14, .09); tone('square', 560, 560, .17, .01, .14, .09); },
    win() { [60, 64, 67, 72, 76, 79].forEach((n, i) => { tone('triangle', hz(n), hz(n), i * .1, .01, .9, .17); tone('sine', hz(n + 12), hz(n + 12), i * .1, .01, .6, .07); }); [48, 60, 64, 67].forEach(n => tone('sawtooth', hz(n), hz(n), .62, .05, 1.6, .045)); },
    data() { for (let i = 0; i < 7; i++) { const f = hz(84 + [0, 3, 7, 10, 12][Math.floor(Math.random() * 5)]); tone('square', f, f, i * .05, .002, .035, .06); } tone('sine', 1560, 1560, .38, .004, .25, .14); },
    // pass 'firsts', 'raider' or 'bot' for a voice other than the robot's own memory
    blip(who) { const f = who === 'pell' || !who ? [175, 196, 220, 262][Math.floor(Math.random() * 4)] : who === 'firsts' ? rand(84, 100) : who === 'raider' ? rand(105, 150) : who === 'bot' ? rand(520, 760) : rand(165, 230); tone('triangle', f, f * rand(.8, 1.15), 0, .006, .06, .4); tone('sawtooth', f * 2.02, f * 1.8, 0, .006, who === 'firsts' ? .16 : .045, .035); if (who === 'raider') hiss('bandpass', 1800, 1300, 2, 0, .004, .07, .5); },
// no argument: exosuit. 'metal' and 'grass' are boots on deck plate and undergrowth
    step(on) {
      if (on === 'metal') { tone('sine', rand(120, 150), 60, 0, .002, .08, .35); tone('triangle', rand(420, 540), 390, 0, .001, .16, .1); hiss('bandpass', 1500, 700, 2, 0, .001, .05, .3); }
      else if (on === 'grass') { hiss('bandpass', rand(1600, 2600), 900, .9, 0, .03, .1, .42); hiss('lowpass', 420, 160, 1, 0, .006, .08, .6); hiss('highpass', 4200, 3600, 1, .05, .02, .07, .12); }
      else { tone('sine', rand(72, 88), 34, 0, .003, .2, .75); hiss('lowpass', 1100, 180, 1, 0, .002, .14, .5); tone('sawtooth', 190, 320, .1, .03, .16, .035); hiss('bandpass', 2400, 1700, 3, .24, .004, .06, .12); }
    },
    pod() { tone('sine', 90, 42, 0, .003, .3, .6); hiss('highpass', 5200, 1500, .7, .08, .05, 1.7, .5); hiss('bandpass', 700, 260, 1, .1, .2, 1.6, .5); tone('sawtooth', 62, 105, .5, .35, 1.1, .07); tone('sine', hz(76), hz(76), 2, .01, .5, .12); tone('sine', hz(81), hz(81), 2.16, .01, .7, .12); },
    spark() { for (let i = 0; i < 4; i++) { const t = i * .045 + rand(0, .03); hiss('highpass', rand(3000, 6000), 2500, 1, t, .001, .025, .6); tone('sawtooth', rand(900, 2600), 140, t, .001, .03, .12); } hiss('bandpass', 6000, 3000, 2, .15, .01, .3, .1); },
    wire() { tone('triangle', 1500, 1100, 0, .001, .03, .3); hiss('bandpass', 3800, 3000, 4, 0, .001, .025, .5); tone('sine', 660, 660, .05, .004, .12, .14); },
    breaker() { tone('sine', 150, 40, 0, .002, .35, .9); hiss('bandpass', 1900, 600, 2, 0, .001, .1, .9); tone('triangle', 310, 290, .005, .001, .3, .15); tone('sawtooth', 50, 100, .18, .35, .9, .09); [64, 71, 76].forEach((n, i) => tone('sine', hz(n), hz(n), .5 + i * .12, .02, .7, .09)); },
    airAlarm() { tone('triangle', 880, 830, 0, .02, .22, .2); tone('triangle', 660, 620, .3, .02, .3, .2); tone('sine', 110, 110, 0, .05, .5, .1); },
    thunder() { hiss('lowpass', 900, 50, .8, 0, .02, 3, .9); hiss('bandpass', 260, 70, .7, .25, .3, 2.4, .7); for (let i = 0; i < 4; i++) tone('sine', rand(45, 70), 26, rand(0, 1.2), .03, .8, .35); },
    relay() { hiss('bandpass', 3300, 2600, 5, 0, .001, .018, .7); tone('triangle', 1250, 900, 0, .001, .02, .25); hiss('bandpass', 2300, 1900, 5, .045, .001, .014, .35); },
    // coil hum rises, drives tick over, then three tones and the status light
    boot() { tone('sine', 48, 120, 0, .5, 1.4, .3); tone('sawtooth', 60, 480, .1, .9, .7, .05); for (let i = 0; i < 9; i++) hiss('bandpass', rand(2200, 3600), 2000, 6, .25 + i * .11 + rand(0, .03), .001, .02, .4); [69, 64, 76].forEach((n, i) => { tone('triangle', hz(n), hz(n), 1.5 + i * .17, .008, .4, .22); tone('sine', hz(n + 12), hz(n + 12), 1.5 + i * .17, .008, .5, .08); }); },
    breath() { hiss('bandpass', 900, 1500, 1.2, 0, .75, .3, .3); hiss('bandpass', 1100, 480, 1, 1.25, .25, 1, .36); },
    creature() { call(0, .5); if (Math.random() < .5) call(rand(.5, 1.1), .3); },
    zap() { for (let i = 0; i < 6; i++) { const t = i * .03 + rand(0, .02); hiss('highpass', rand(2500, 5000), 1800, 1, t, .001, .035, .4); tone('sawtooth', rand(600, 1800), 90, t, .001, .05, .12); } tone('square', 100, 60, .2, .004, .16, .1); },
    solder() { hiss('highpass', 5200, 3200, .8, 0, .03, .42, .13); hiss('bandpass', 7000, 4500, 3, .05, .01, .12, .12); tone('sine', 1900, 1900, .3, .003, .09, .07); },
    shot() { const k = rand(.92, 1.08); tone('sawtooth', 1500 * k, 170, 0, .002, .13, .16); tone('sine', 420 * k, 70, 0, .002, .12, .3); hiss('bandpass', 2800, 900, 1, 0, .001, .06, .2); },
    hit() { tone('triangle', 320, 90, 0, .001, .13, .35); hiss('bandpass', 3200, 1200, 3, 0, .001, .09, .5); tone('square', 1250, 1180, 0, .001, .18, .035); },
    explode() { hiss('lowpass', 3200, 90, .8, 0, .003, 1.1, 1.1); tone('sine', 130, 30, 0, .002, .7, .8); hiss('highpass', 2500, 1500, .7, 0, .001, .25, .25); for (let i = 0; i < 5; i++) hiss('bandpass', rand(1200, 4000), 700, 5, rand(.12, .8), .001, .06, .2); },
    missile() { hiss('bandpass', 500, 3400, 1, 0, .12, .75, .5); tone('sawtooth', 90, 420, 0, .06, .7, .09); tone('sine', 140, 60, 0, .003, .16, .4); },
    shield() { [310, 466, 622].forEach((f, i) => tone('sine', f, f * .7, 0, .004, .5 - i * .1, .16)); hiss('bandpass', 1400, 2600, 6, 0, .004, .3, .4); },
    siren() { for (let i = 0; i < 2; i++) { const t = i * 2; tone('sawtooth', 210, 500, t, .7, .25, .11); tone('sawtooth', 212, 503, t, .7, .25, .08); tone('sawtooth', 500, 205, t + .85, .03, 1, .11); } },
    glitch() { for (let i = 0; i < 14; i++) { const t = i * .055 + rand(0, .03), f = [55, 110, 1760, 740, 3520, 220][Math.floor(Math.random() * 6)]; tone('square', f, f * rand(.5, 2), t, .001, rand(.01, .06), .07); if (i % 3 === 0) hiss('bandpass', rand(800, 6000), 900, 6, t, .001, .03, .35); } tone('sawtooth', 220, 38, .75, .01, .7, .1); },
  };
  const drive = (e, level, speed, rev) => { glide(e.g.gain, level); glide(e.lp.frequency, e.cut * (.6 + 1.3 * rev)); for (const [o, k] of e.o) glide(o.frequency, e.f * speed * k); };
  const safe = Object.fromEntries(Object.entries(fx).map(([k, f]) => [k, a => { if (ctx && !muted) f(a); }]));
  const clamp = v => Math.max(0, Math.min(1, +v || 0));
  return {
    ...safe,
    get muted() { return muted; },
    unlock() { try { if (!ctx) { build(); timer = setInterval(compose, 400); compose(); } if (ctx.state === 'suspended') ctx.resume().catch(() => {}); } catch { clearInterval(timer); ctx = null; /* no audio device: the game stays silent */ } },
    toggle() { muted = !muted; try { localStorage.setItem(KEY, muted ? '1' : '0'); } catch { /* not remembered */ } if (ctx) glide(out.gain, muted ? 0 : .7, .03); return muted; },
    engine(level, bright = .5) { if (!ctx) return; const l = clamp(level), b = clamp(bright); glide(loops.eng.gain, l * .42); glide(loops.low.frequency, 90 + 150 * l + 120 * b); glide(loops.roar.frequency, 350 + 1500 * b); glide(loops.roarG.gain, .08 + .5 * b); },
    wind(level) { if (!ctx) return; const l = clamp(level); glide(loops.wnd.gain, l * .3, .3); glide(loops.wf.frequency, 300 + 500 * l, .4); },
    motor(level, pitch = .5) { if (!ctx) return; const l = clamp(level), p = clamp(pitch); glide(loops.mot.gain, l * .13); glide(loops.mf.frequency, 500 + 1500 * p); for (const [o, k] of loops.m) glide(o.frequency, (55 + 130 * p) * k); },
    laser(on) { if (ctx) glide(loops.las.gain, on ? .12 : 0, .025); },
    // joints moving: 0 still, 1 fast
    servo(level) { if (!ctx) return; const l = clamp(level); glide(loops.srv.gain, l && .05 + l * .13, .03); for (const [o, k] of loops.sv) glide(o.frequency, (170 + 330 * l) * k, .05); },
    fab(level) { if (ctx) glide(loops.fab.gain, clamp(level) * .22, .2); },
    spray(level) { if (ctx) glide(loops.spr.gain, clamp(level) * .22, .03); },
    gust(level) { if (!ctx) return; const l = clamp(level); glide(loops.gst.gain, l * .5, .5); },
    sandstorm(level) { if (ctx) glide(loops.sto.gain, clamp(level) * .5, .6); },
    buggy(level, rev = .3) { rev = clamp(rev); if (ctx) drive(loops.buggy, clamp(level) * .32, 1 + 2.2 * rev, rev); },
    warmachine(level, rev = .3) { rev = clamp(rev); if (ctx) drive(loops.war, clamp(level) * .42, 1 + 1.3 * rev, rev); },
    hiss(level) { if (!ctx) return; const l = clamp(level); glide(loops.leak.gain, l * .15); glide(loops.lh.frequency, 3600 + 2400 * l, .2); },
    // call every frame; higher means louder and faster, 0 stops it
    heartbeat(level) { const l = clamp(level); if (!ctx || muted || !l || ctx.currentTime < loops.beat) return; for (const [at, k] of [[0, 1], [.16, .7]]) { tone('sine', 78, 38, at, .006, .15, .9 * l * k); tone('triangle', 130, 60, at, .003, .05, .22 * l * k); } loops.beat = ctx.currentTime + 1.15 - .65 * l; },
    weld(on) { if (ctx) glide(loops.arc.gain, on ? .3 : 0, .02); },
    music(m = '') { if (m === mode) return; mode = m; bar = 0; if (ctx) { const old = tunes; glide(old.gain, 0, .5); tunes = gain(.34, out); tunes.connect(gain(.8, hall)); setTimeout(() => old.disconnect(), 4000); next = ctx.currentTime + .4; compose(); } },
  };
})();
if (typeof module !== 'undefined') module.exports = Snd;

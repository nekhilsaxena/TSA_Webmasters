// The Expedition's score in the Auditorium: a small WebAudio synth, no audio files. A low drone under everything,
// drum hits, filtered-noise rumble, stone grinding, a rolling stone and a rising chase.
// The context starts on the visitor's first click or key (browsers block sound before that).
export function createScore({ muted = false, volume = 0.8 } = {}) {
  let ac = null, master = null, noiseBuf = null, drone = null, muffler = null;
  let on = !muted, vol = volume;
  const level = () => (on ? 0.7 * vol : 0);
  const queue = [];

  function boot() {
    if (ac) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = level();
    const comp = ac.createDynamicsCompressor();
    // muffler: a low-pass the slow-motion beat closes, as if heard under water
    muffler = ac.createBiquadFilter(); muffler.type = 'lowpass'; muffler.frequency.value = 20000;
    // a short stone-hall echo under everything
    const delay = ac.createDelay(1); delay.delayTime.value = 0.23;
    const fb = ac.createGain(); fb.gain.value = 0.32;
    const wet = ac.createGain(); wet.gain.value = 0.35;
    master.connect(muffler).connect(comp).connect(ac.destination);
    master.connect(delay).connect(fb).connect(delay); delay.connect(wet).connect(muffler);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    queue.splice(0).forEach(([n, o]) => cue(n, o));
  }
  const wake = () => { boot(); ac?.resume?.(); };
  window.addEventListener('pointerdown', wake, { once: true, capture: true });
  window.addEventListener('keydown', wake, { once: true, capture: true });

  const now = () => ac.currentTime;
  function env(g, t0, a, peak, rel) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + rel);
  }
  function noise(len, type, freq, q = 1, peak = 0.5, a = 0.01) {
    const t0 = now();
    const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ac.createGain(); env(g, t0, a, peak, len);
    src.connect(f).connect(g).connect(master);
    src.start(t0); src.stop(t0 + a + len + 0.1);
    return { f, g, t0 };
  }
  function tone(freq, len, { type = 'sine', peak = 0.4, a = 0.005, to = null } = {}) {
    const t0 = now();
    const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + len);
    const g = ac.createGain(); env(g, t0, a, peak, len);
    o.connect(g).connect(master); o.start(t0); o.stop(t0 + a + len + 0.1);
  }

  const CUES = {
    drone() {
      if (drone) return;
      const g = ac.createGain(); g.gain.value = 0.0001;
      g.gain.exponentialRampToValueAtTime(0.16, now() + 4);
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320;
      const oscs = [55, 55.4, 82.4].map((f, i) => { const o = ac.createOscillator(); o.type = i === 2 ? 'triangle' : 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(); return o; });
      const lfo = ac.createOscillator(); lfo.frequency.value = 0.07;
      const depth = ac.createGain(); depth.gain.value = 140;
      lfo.connect(depth).connect(lp.frequency); lfo.start();
      lp.connect(g).connect(master);
      drone = { g, stop() { g.gain.setTargetAtTime(0.0001, now(), 0.6); setTimeout(() => { oscs.forEach((o) => o.stop()); lfo.stop(); }, 3000); } };
    },
    hit() { tone(70, 0.7, { peak: 0.9, to: 38 }); noise(0.12, 'lowpass', 900, 0.7, 0.3); },
    thud() { tone(52, 1.1, { peak: 1, to: 30 }); noise(0.5, 'lowpass', 300, 0.8, 0.5); },
    stamp() { [0, 90, 180, 270, 360].forEach((ms) => setTimeout(() => { tone(220, 0.08, { type: 'square', peak: 0.12 }); noise(0.05, 'highpass', 2400, 1, 0.15); }, ms)); },
    chisel() { noise(0.04, 'bandpass', 3800 + Math.random() * 1500, 6, 0.25, 0.002); },
    crack() { noise(0.35, 'highpass', 1600, 0.7, 0.8, 0.002); tone(140, 0.25, { type: 'square', peak: 0.2, to: 60 }); },
    flare() { noise(1.2, 'bandpass', 700, 0.6, 0.25, 0.08); },
    knock() { tone(150 + Math.random() * 60, 0.14, { peak: 0.3, to: 80 }); noise(0.05, 'bandpass', 900, 2, 0.25, 0.002); },
    piano() { // a rolled chord from one of four, as if someone tried the keys
      const chords = [[261.6, 329.6, 392, 523.3], [220, 261.6, 329.6, 440], [174.6, 220, 261.6, 349.2], [196, 246.9, 293.7, 392]];
      chords[(Math.random() * 4) | 0].forEach((f, i) => setTimeout(() => { tone(f, 2.2, { type: 'triangle', peak: 0.16 }); tone(f * 2, 0.8, { peak: 0.04 }); }, i * 70));
    },
    bell({ f = 440 } = {}) { tone(f, 2.4, { type: 'triangle', peak: 0.16, a: 0.003 }); tone(f * 2.76, 1.2, { peak: 0.05, a: 0.003 }); tone(f * 5.4, 0.5, { peak: 0.02 }); },
    harp() { [0, 2, 4, 7, 9, 12, 14, 16, 19, 21].forEach((n, i) => setTimeout(() => tone(392 * 2 ** (n / 12), 1.4, { type: 'triangle', peak: 0.1, a: 0.003 }), i * 45)); },
    chime() { [523.3, 784, 1046.5].forEach((f, i) => setTimeout(() => tone(f, 2.6, { peak: 0.14, a: 0.02 }), i * 140)); },
    rumble({ len = 4 } = {}) { const n = noise(len, 'lowpass', 120, 0.9, 0.7, Math.min(2, len / 3)); n.f.frequency.linearRampToValueAtTime(260, n.t0 + len); },
    grind({ len = 3 } = {}) {
      const n = noise(len, 'bandpass', 260, 3, 0.45, 0.3);
      for (let t = 0; t < len; t += 0.18) n.f.frequency.setValueAtTime(200 + Math.random() * 260, n.t0 + t);
    },
    roll({ len = 6 } = {}) { const n = noise(len, 'lowpass', 90, 1.5, 0.8, 1.5); n.f.frequency.linearRampToValueAtTime(200, n.t0 + len); },
    rise({ len = 4 } = {}) { tone(110, len, { type: 'sawtooth', peak: 0.08, a: len * 0.8, to: 220 }); },
    chase({ len = 12 } = {}) {
      // a pulse that quickens as the stone closes in
      let t = 0, gap = 0.5;
      const beat = () => { if (t > len) return; tone(65, 0.18, { peak: 0.6, to: 45 }); t += gap; gap = Math.max(0.2, gap * 0.95); setTimeout(beat, gap * 1000); };
      beat();
      tone(98, len, { type: 'sawtooth', peak: 0.06, a: len * 0.9, to: 196 });
    },
  };

  function cue(name, opts = {}) {
    if (!ac) { if (queue.length < 4 && name === 'drone') queue.push([name, opts]); return; }
    if (ac.state === 'suspended') ac.resume?.();
    try { CUES[name]?.(opts); } catch { /* a missed sound is not worth an error */ }
  }

  return {
    cue,
    get on() { return on; },
    setOn(v) { on = !!v; if (master) master.gain.setTargetAtTime(level(), now(), 0.05); },
    get volume() { return vol; },
    setVolume(v) { vol = Math.max(0, Math.min(1, v)); if (master) master.gain.setTargetAtTime(level(), now(), 0.05); },
    muffle(v) { if (muffler) muffler.frequency.setTargetAtTime(v ? 380 : 20000, now(), v ? 0.15 : 0.4); },
    start: wake,
    stop() {
      window.removeEventListener('pointerdown', wake, { capture: true });
      window.removeEventListener('keydown', wake, { capture: true });
      drone?.stop(); drone = null;
      if (ac) { const a = ac; master.gain.setTargetAtTime(0.0001, now(), 0.3); setTimeout(() => a.close?.(), 1500); }
      ac = null;
    },
  };
}

// The Expedition's director: plays data/expedition.json in the Auditorium. Cues fire on the film's
// clock (which `slow` cues stretch for bullet time), chapters hold at their end until Onward, and the
// scrubber seeks anywhere: forward by fast-forwarding cues, backward by rebuilding the stage first.
import * as THREE from 'three';
import { isCalm, speak } from '../shell.js';
import { tokenize } from '../widgets/textgen.js';
import { createTweens, createParticles } from './kit.js';
import { buildTheatre } from './theatre.js';
import { buildTemple } from './temple.js';
import { buildSky } from './sky.js';
import { buildDepths } from './depths.js';
import { runBeat, chances } from './beats.js';

const KIND = /^(why|how|what|who|when|where)$/;
const YESNO = /^(is|are|can|do|does|did|should|will|would|could|was|were|has|have)$/;
/** A stand-in token id: a hash of the word into a 50,257-word vocabulary (a real model looks it up). */
const tokenId = (w) => { let x = 2166136261; for (const c of w) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0; return x % 50257; };
const V = (a) => new THREE.Vector3(...a);

export function createDirector({ data, map, scene, camera, renderer, rig, post, score, player, prefs, pointer, onFinish }) {
  const chapters = data.chapters;
  chapters.forEach((c) => c.cues.sort((a, b) => a.at - b.at));
  const starts = chapters.map((_, i) => chapters.slice(0, i).reduce((a, c) => a + c.duration, 0));
  const total = starts.at(-1) + chapters.at(-1).duration;
  const calm = () => isCalm();
  const lean = () => !calm() && !prefs.gentle;
  const question = { text: data.fallback };
  const tw = createTweens(calm);
  const particles = createParticles(scene, calm, prefs.C);
  let quiet = false; // while a seek replays the timeline: no sound, no particles
  const S = { C: prefs.C, M: prefs.M, tw, calm, camera, renderer, question, map, rig, pointer, score: { cue: (...a) => quiet || score.cue(...a) }, emit: (...a) => quiet || particles.emit(...a), seeking: () => quiet };
  let tokens = null;
  S.tokens = () => tokens || (tokens = (tokenize(question.text).slice(0, 12).length ? tokenize(question.text).slice(0, 12) : ['?']).map((w) => ({ text: w, id: tokenId(w) })));

  /* ---------- The stage: built once, rebuilt for a backward seek ---------- */
  let world = null, sets = [];
  const keep = new Set(Object.values(prefs.M).flatMap((m) => [m, m.map]));
  function build() {
    if (world) {
      scene.remove(world);
      world.traverse((o) => { o.geometry?.dispose(); [o.material].flat().forEach((m) => { if (!m || keep.has(m)) return; m.map && !keep.has(m.map) && m.map.dispose(); m.dispose(); }); });
    }
    world = new THREE.Group(); scene.add(world);
    S.scene = world;
    S.theatre = buildTheatre(world, S);
    S.temple = buildTemple(S);
    S.sky = buildSky(S);
    S.depths = buildDepths(S);
    sets = [S.theatre, S.temple, S.sky, S.depths];
  }
  build();
  const doCue = (c, instant) => { for (const s of sets) if (s.run[c.do]) return s.run[c.do](c, instant); console.warn('No stage effect', c.do); };
  // the beats' view of the stage
  const props = {
    get tiles() { return S.temple.tiles; },
    showStar: (t) => S.sky.showStar(t), neighbours: (t) => S.sky.neighbours(t),
    aim: (i) => S.sky.aim(i), get asker() { return S.sky.asker; },
    setIdols: (c) => S.depths.setIdols(c), takeIdol: (k) => S.depths.takeIdol(k),
    setLever: (t) => S.depths.setLever(t), bindLever: (api) => S.depths.bindLever(api),
  };
  const candidates = () => {
    const first = (tokenize(question.text)[0] || '').toLowerCase();
    const kind = KIND.test(first) ? first : YESNO.test(first) ? 'yesno' : 'other';
    return { kind, words: data.candidates[kind], logits: data.candidates.logits };
  };

  /* ---------- Picture ---------- */
  let exposure = 1.15, expTo = 1.15, flash = 0, desat = 0, desatTo = 0, dark = 0;
  let tense = 0, tenseTo = 0, heart = 0; // a timed beat: the picture greys and closes in, pulsing faster as the sand runs out
  const grade = post.u;

  /* ---------- Timeline state ---------- */
  let i = 0, t = 0, k = 0, speed = 1, playing = true, held = false, waiting = false, beat = null, sand = null, done = false;
  /** mode: false plays a cue live; true jumps to its end; 'quiet' plays its motion without sound or beats (seeking). */
  function fire(c, mode) {
    const instant = mode === true;
    if (c.shot) {
      if (instant || c.shot === 'cut') { rig.set(V(c.to), V(c.target)); rig.zoom(c.fov ?? 1, 0); }
      else rig.glide({ to: V(c.to), target: V(c.target), via: (c.via || []).map(V), duration: c.duration * 1000, curve: c.curve, fovTo: c.fov });
    }
    if (c.do) doCue(c, instant);
    if (c.do === 'idols') S.depths.setIdols(chances(candidates().words, data.candidates.logits, 1));
    if (c.exposure) { expTo = c.exposure; if (instant) exposure = expTo; }
    if ('drift' in c) rig.drift(c.drift && lean());
    if ('desat' in c) { desatTo = lean() ? c.desat : 0; if (instant) desat = desatTo; }
    if ('dark' in c) { const from = dark; tw.add(instant ? 0 : c.over || 0, (p) => { dark = from + (c.dark - from) * p; }, { always: true }); }
    if ('slow' in c) speed = instant || calm() ? 1 : c.slow;
    if ('muffle' in c) score.muffle(!mode && c.muffle);
    if (mode) return;
    if (c.sound) score.cue(c.sound, { len: c.len });
    if (c.shake && lean()) rig.shake(c.shake, c.len);
    if (c.flash && !calm()) flash = Math.max(flash, c.flash * (prefs.gentle ? 0.4 : 1));
    if (c.emit) particles.emit(c.emit, V(c.pos), c.count, c.spread);
    if (c.beat) startBeat(c);
  }
  function startBeat(c) {
    beat?.stop();
    if (c.wait) waiting = true;
    if (c.len) tenseTo = 1;
    beat = runBeat(c.beat, {
      el: player.beat, status: player.status, score, fallback: data.fallback, props, claims: data.claims, candidates: candidates(),
      setQuestion: (q) => { question.text = q; tokens = null; },
      every: (fn) => { sand = { left: 1, len: c.len || 8, fn }; },
      onResult: () => setTimeout(() => { player.beat.hidden = true; tenseTo = 0; if (speed < 1) { speed = 1; desatTo = 0; score.muffle(false); } }, 2400),
    });
    beat.done.then(() => { if (c.wait) waiting = false; });
  }
  function begin(n) {
    beat?.stop(); beat = null; sand = null;
    i = n; t = 0; k = 0; speed = 1; held = false; waiting = false; desatTo = 0; tenseTo = 0; score.muffle(false);
    rig.freeLook(false); player.onward.hidden = true; player.status.textContent = '';
  }
  function hold() {
    held = true; rig.freeLook(true);
    if (i === chapters.length - 1) return finish();
    player.onward.hidden = false; player.onward.focus({ preventScroll: true });
  }
  function finish() {
    if (done) return; done = true; held = true;
    player.onward.hidden = true;
    window.dispatchEvent(new CustomEvent('glassbox:expedition', { detail: { question: question.text } }));
    onFinish?.();
  }
  /** Seek to `abs` seconds of the whole film. Earlier chapters jump to their ends; the chapter it lands in
   *  is replayed silently in film-time steps, so a glide, a flight or the chase stops exactly mid-move. */
  const STEP = 1 / 30;
  function seek(abs) {
    abs = Math.max(0, Math.min(total - 0.01, abs));
    const n = starts.findLastIndex((s) => s <= abs), at = abs - starts[n];
    beat?.stop(); beat = null; sand = null; waiting = false;
    quiet = true;
    if (n < i || (n === i && at < t)) { tw.finish(); build(); begin(0); rig.reset(); dark = flash = 0; } // back to the opening: no fade to black left over
    if (n > i) { tw.finish(); while (i < n) { for (; k < chapters[i].cues.length; k++) fire(chapters[i].cues[k], true); tw.finish(); begin(i + 1); } }
    const cues = chapters[i].cues, mode = calm() ? true : 'quiet', now = performance.now() / 1000;
    while (t < at) {
      const dt = Math.min(at - t > 1.5 ? 0.125 : STEP, at - t); t += dt; // coarse far back, fine near the landing
      for (; k < cues.length && cues[k].at <= t; k++) fire(cues[k], mode);
      tw.update(dt); rig.update(dt);
      for (const s of sets) s.update(dt, now + t);
    }
    for (; k < cues.length && cues[k].at <= at; k++) fire(cues[k], mode);
    quiet = false;
    t = at; speed = 1; desat = desatTo = 0; tense = tenseTo = 0; done = false; player.hideEnd();
    if (!playing) toggle();
  }
  const onward = () => { if (held && i < chapters.length - 1) begin(i + 1); };
  function toggle() { playing = !playing; if (!playing) player.show(); }

  /* ---------- Every frame ---------- */
  let lastCap = '';
  function tick(dt, now) {
    const advancing = playing && !held && !waiting;
    const fdt = advancing ? dt * speed : 0;
    if (advancing) {
      t += fdt;
      const cues = chapters[i].cues;
      for (; k < cues.length && cues[k].at <= t; k++) { fire(cues[k], false); if (waiting) { t = cues[k].at; k++; break; } }
      if (t >= chapters[i].duration) { t = chapters[i].duration; hold(); }
    }
    if (sand && playing) { sand.left -= dt / sand.len; sand.fn(sand.left); if (sand.left <= 0) sand = null; }
    tw.update(fdt);
    rig.update(!playing ? 0 : advancing ? fdt : dt);
    for (const s of sets) s.update(playing ? (advancing ? fdt : dt) : 0, now);
    particles.update(playing ? dt * (advancing ? speed : 1) : 0, () => (camera.position.y > -20 ? 1.2 : -62));
    // the picture
    exposure += (expTo - exposure) * Math.min(1, dt * 2);
    flash = Math.max(0, flash - dt * 1.8); desat += (desatTo - desat) * Math.min(1, dt * 3);
    tense += (tenseTo - tense) * Math.min(1, dt * 2.5);
    if (sand && playing && !calm()) heart += dt * Math.PI * 2 * (1.1 + 1.5 * (1 - sand.left));
    grade.vignette.value = 0.9 + tense * (1.1 + (calm() ? 0 : 0.5 * Math.pow(Math.max(0, Math.sin(heart)), 8)));
    grade.flash.value = flash; grade.desat.value = Math.max(desat, 0.85 * tense); grade.dark.value = post.passes ? dark : 0;
    renderer.toneMappingExposure = exposure * (post.passes ? 1 : 1 - dark);
    // titles and captions
    const ch = chapters[i];
    player.card(ch.card && t >= ch.card.at && t < ch.card.at + ch.card.hold ? ch.card.lines : null);
    const cap = ch.captions.filter((c) => c.at <= t).at(-1)?.text || '';
    if (cap !== lastCap) { lastCap = cap; player.caption(cap); if (cap && prefs.read) speak(cap); }
    player.update(starts[i] + t, i, { playing, held });
  }

  return {
    tick, seek, onward, toggle, total, starts, chapters,
    skip() { if (i < chapters.length - 1) seek(starts[i + 1]); else { seek(total - 0.02); hold(); } },
    replay() { done = false; seek(0); },
    get held() { return held; }, get playing() { return playing; }, get chapter() { return i; }, get time() { return starts[i] + t; },
    get question() { return question.text; },
    get touchable() { return sets.filter((s) => s.pickables); }, // sets whose props answer the mouse (touch.js)
  };
}

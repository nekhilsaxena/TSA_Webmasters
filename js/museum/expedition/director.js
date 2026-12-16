// The Expedition: a guided film staged inside the 3D museum. It plays data/expedition.json (the one
// timeline: chapters, captions, title cards, camera, light, sound and fx cues), pauses at the end of
// every chapter until the visitor chooses Onward (WASD looks around meanwhile), and handles skip,
// the chapter list and Esc. main.js lazy-loads this file, so the museum's first load is unchanged.
import { h, getJSON, isCalm, speak } from '../../shell.js';
import { play, sheen, EASE } from '../../motion.js';
import * as Settings from '../../settings.js';
import { tokenize } from '../../widgets/textgen.js';
import { createShots, toWorld } from './shots.js';
import { createFx, COLORS } from './fx.js';
import { createProps } from './props.js';
import { createScore } from './score.js';
import { runBeat, chances } from './beats.js';

const KIND = /^(why|how|what|who|when|where)$/;
const YESNO = /^(is|are|can|do|does|did|should|will|would|could|was|were|has|have)$/;
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch {} return null; };
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/** A stand-in token id: a hash of the word into a 50,000-word vocabulary (a real model looks it up). */
const tokenId = (w) => { let x = 2166136261; for (const c of w) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0; return x % 50257; };

let running = null;

export async function start(ctx) {
  if (running) return running;
  if (!document.querySelector('link[data-film]')) document.head.append(h('link', { rel: 'stylesheet', href: 'css/pages/film.css', 'data-film': '' }));
  const [data, map] = await Promise.all([getJSON('data/expedition.json'), getJSON('data/expedition/map.json')]);
  running = direct(ctx, data, map);
  return running;
}

function direct({ nav, camera, scene, renderer, canvas, frameFns }, data, map) {
  const chapters = data.chapters;
  const total = chapters.reduce((a, c) => a + c.duration, 0);
  const starts = chapters.map((_, i) => chapters.slice(0, i).reduce((a, c) => a + c.duration, 0));
  let gentle = store('glassbox.film.gentle') === '1', captionsOn = store('glassbox.film.captions') !== '0', readAloud = false;
  const calm = () => isCalm();
  const question = { text: data.fallback };
  const C = COLORS();
  const fx = createFx(scene, camera, { calm, question, C });
  const shots = createShots(nav, camera, { gentle: () => gentle || calm() });
  const score = createScore({ muted: Settings.get('sound') === false });
  fx.useScore(score);
  let props = null;
  const ensureProps = () => {
    if (props) return props;
    const words = tokenize(question.text).slice(0, 14);
    const tokens = (words.length ? words : ['?']).map((w) => ({ text: w, id: tokenId(w) }));
    props = createProps(scene, camera, { calm, tokens, map, C, fx });
    return props;
  };
  const candidates = () => {
    const first = tokenize(question.text)[0] || '';
    const kind = KIND.test(first) ? first : YESNO.test(first) ? 'yesno' : 'other';
    return { kind, words: data.candidates[kind], logits: data.candidates.logits };
  };
  const baseExposure = renderer.toneMappingExposure;
  let light = 1, lightFrom = 1, lightTo = 1, lightT = 1, lightLen = 1;

  /* ---------- The overlay ---------- */
  const cardEl = h('div', { class: 'film-card', 'aria-hidden': 'true' });
  const capEl = h('p', { class: 'film-cap', 'aria-live': 'polite' });
  const beatEl = h('div', { class: 'film-beat', hidden: true });
  const statusEl = h('p', { class: 'film-beat__status', role: 'status' });
  const onward = h('button', { class: 'btn film-onward', type: 'button', hidden: true, onclick: () => advance() }, 'Onward');
  const btn = (label, onclick, extra = {}) => h('button', { class: 'film-ctl', type: 'button', onclick, ...extra }, label);
  const playBtn = btn('Pause', () => setPlaying(!playing), { 'aria-label': 'Pause' });
  const timeEl = h('span', { class: 'film-time', 'aria-hidden': 'true' }, `0:00 / ${fmt(total)}`);
  const list = h('ol', { class: 'film-chapters', hidden: true, id: 'film-chapters' },
    chapters.map((c, i) => h('li', {}, h('button', { type: 'button', class: 'film-chapters__btn', onclick: () => { list.hidden = true; chapBtn.setAttribute('aria-expanded', 'false'); seek(i); } }, `${i + 1}. ${c.label}`))));
  const chapBtn = btn('Chapters', () => { list.hidden = !list.hidden; chapBtn.setAttribute('aria-expanded', String(!list.hidden)); }, { 'aria-expanded': 'false', 'aria-controls': 'film-chapters' });
  const toggle = (label, get, set) => { const b = btn(label, () => { set(!get()); b.setAttribute('aria-pressed', String(get())); }, { 'aria-pressed': String(get()) }); return b; };
  const root = h('section', { class: 'film', 'aria-label': 'The Expedition' },
    h('div', { class: 'film-bar film-bar--top', 'aria-hidden': 'true' }),
    cardEl, h('div', { class: 'film-lower' }, beatEl, statusEl, capEl, onward),
    h('div', { class: 'film-bar film-bar--bottom' },
      h('div', { class: 'film-ctls', role: 'toolbar', 'aria-label': 'Film controls' },
        playBtn, timeEl, h('div', { class: 'film-chapwrap' }, chapBtn, list),
        btn('Skip', () => skip(), { 'aria-label': 'Skip to the next chapter' }),
        toggle('Sound', () => score.on, (v) => score.setOn(v)),
        toggle('Captions', () => captionsOn, (v) => { captionsOn = v; store('glassbox.film.captions', v ? '1' : '0'); capEl.hidden = !v; }),
        toggle('Read aloud', () => readAloud, (v) => { readAloud = v; if (!v) window.speechSynthesis?.cancel(); }),
        toggle('Gentler motion', () => gentle, (v) => { gentle = v; store('glassbox.film.gentle', v ? '1' : '0'); }),
        btn('Exit', () => exit(), { class: 'film-ctl film-ctl--exit', 'aria-label': 'Exit the expedition (Esc)' }))));
  capEl.hidden = !captionsOn;
  document.body.append(root);
  document.body.dataset.film = '';
  nav.pause(true);
  play(root, [{ opacity: 0 }, { opacity: 1 }], { duration: 600 });

  /* ---------- Playing the timeline ---------- */
  let ch = -1, ct = 0, cueAt = 0, capAt = 0, playing = true, held = false, waiting = false, beat = null, ticker = null, cardShown = false, ended = false;
  const cuesOf = (c) => [...c.cues].sort((a, b) => a.at - b.at);
  let cues = [];

  function setPlaying(v) {
    playing = v;
    playBtn.textContent = v ? 'Pause' : 'Play'; playBtn.setAttribute('aria-label', v ? 'Pause' : 'Play');
  }
  function caption(text) {
    capEl.textContent = text;
    if (captionsOn) play(capEl, [{ opacity: 0, transform: 'translateY(0.4rem)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: EASE.settle });
    if (readAloud) speak(text);
  }
  function showCard(lines) {
    cardShown = true;
    cardEl.replaceChildren(h('p', { class: 'film-card__small' }, lines[0]), h('p', { class: 'film-card__big' }, lines[1]));
    cardEl.classList.add('is-on');
    play(cardEl.lastChild, [{ letterSpacing: '0.4em', opacity: 0, filter: 'blur(6px)' }, { letterSpacing: '0.06em', opacity: 1, filter: 'none' }], { duration: 1400, easing: EASE.settle });
    play(cardEl.firstChild, [{ opacity: 0 }, { opacity: 1 }], { duration: 900 });
    sheen(cardEl.lastChild, 900);
  }
  function hideCard() {
    if (!cardShown) return;
    cardShown = false;
    play(cardEl, [{ opacity: 1 }, { opacity: 0 }], { duration: 600 }).then(() => { if (!cardShown) cardEl.classList.remove('is-on'); });
  }
  function setLight(to, over) { lightFrom = light; lightTo = to; lightT = 0; lightLen = Math.max(0.01, over || 0.01); }

  function fire(c, instant = false) {
    if (c.shot) { if (!instant) shots.run(c); return; }
    if (c.light != null) { if (!instant) setLight(c.light, c.over); return; }
    if (c.sound) { if (!instant) score.cue(c.sound, { len: c.len }); return; }
    if (c.shake) { if (!instant) shots.shake(c.shake, c.len); return; }
    if (c.drift) { if (!instant) shots.drift(true); return; }
    if (c.beat) { if (!instant) startBeat(c); return; }
    if (c.fx) {
      const cue = { ...c };
      if (c.pos) cue.at = toWorld(c.pos, c.in);
      if (c.from) { cue.from3 = toWorld(c.from, c.in); cue.to3 = toWorld(c.to, c.in); }
      if (c.fx === 'land') return land(instant);
      const fn = fx.run[c.fx] || ensureProps().run[c.fx];
      fn?.(cue, instant);
      if (c.fx === 'idols') { const k = candidates(); props.setIdols(chances(k.words, k.logits, 1)); }
    }
  }
  function startBeat(c) {
    beat?.stop();
    const bctx = {
      el: beatEl, status: statusEl, fallback: data.fallback, props: c.beat === 'question' ? null : ensureProps(), score,
      claims: data.claims, candidates: candidates(),
      setQuestion: (t) => { question.text = t; fx.redraw(); },
      every: (fn) => { ticker = { fn, t0: ct, len: c.len || 8 }; },
    };
    beat = runBeat(c.beat, bctx);
    if (c.wait) { waiting = true; beat.done.then(() => { waiting = false; }); }
  }
  function land(instant) {
    fx.run.land(); props?.run.land();
    shots.drift(false);
    const below = nav.stop('undercroft');
    nav.jumpTo(below ? 'undercroft' : 'rotunda');
    if (!below) {
      // The Undercroft is not dug yet on this build: land in the rotunda and say so
      const last = chapters[chapters.length - 1];
      last.card.lines = ['Every answer', 'can be checked.'];
      last.captions = last.captions.map((c, k) => (k === last.captions.length - 1 ? { ...c, text: 'Back where you began. The Black Box still waits to be opened.' } : c));
    }
  }

  function begin(i) {
    beat?.stop(); beat = null; ticker = null; waiting = false;
    held = false; onward.hidden = true; hideCard(); capEl.textContent = '';
    ch = i; ct = 0; cueAt = 0; capAt = 0; cues = cuesOf(chapters[i]);
    shots.drift(false);
    nav.pause(true);
    list.querySelectorAll('button').forEach((b, k) => b.toggleAttribute('aria-current', k === i));
    setPlaying(true);
  }
  /** Jump to chapter i: rebuild the stage as it stands there, cut the camera, then play it. */
  function seek(i) {
    if (i >= chapters.length) return finish();
    fx.finish(); props?.finish();
    for (let k = Math.max(0, ch); k < i; k++) {
      // the rest of the current chapter, then whole chapters, all at once
      (k === ch ? cues.slice(cueAt) : cuesOf(chapters[k])).forEach((c) => fire(c, true));
      fx.finish(); props?.finish();
    }
    const before = chapters.slice(0, i).flatMap((c) => cuesOf(c));
    const shot = [...before].reverse().find((c) => c.shot && c.shot !== 'fall');
    if (shot && i > 0) shots.run(shot, { instant: true });
    const lit = [...before].reverse().find((c) => c.light != null);
    light = lightTo = lit ? lit.light : 1; lightT = 1;
    if (i > ch) begin(i); else { exitStage(false); running = null; start(ctxRef).then((d) => { if (i > 0) d.seek(i); }); } // going back: a fresh run, fast-forwarded
  }
  const skip = () => (held ? advance() : seek(ch + 1));
  function advance() {
    if (ch >= chapters.length - 1) return finish();
    begin(ch + 1);
  }
  function hold() {
    held = true; beat?.stop?.(); ticker = null;
    nav.pause(false);
    onward.hidden = false;
    onward.textContent = ch === chapters.length - 1 ? 'Leave the expedition' : `Onward: ${chapters[ch + 1].label.toLowerCase()}`;
    onward.focus({ preventScroll: true });
    if (ch === chapters.length - 1 && !ended) { ended = true; window.dispatchEvent(new CustomEvent('glassbox:expedition', { detail: { question: question.text } })); }
  }
  function finish() {
    if (!ended) window.dispatchEvent(new CustomEvent('glassbox:expedition', { detail: { question: question.text } }));
    ended = true;
    exit({ stay: true });
  }

  function tick(dt, t) {
    const run = playing && !held && !waiting;
    const d = run ? dt : 0;
    if (run) {
      ct += dt;
      while (cueAt < cues.length && cues[cueAt].at <= ct) fire(cues[cueAt++]);
      const caps = chapters[ch].captions;
      while (capAt < caps.length && caps[capAt].at <= ct) caption(caps[capAt++].text);
      const card = chapters[ch].card;
      if (card && !cardShown && ct >= card.at && ct < card.at + card.hold) showCard(card.lines);
      if (card && cardShown && ct >= card.at + card.hold) hideCard();
      if (ticker) { const left = 1 - (ct - ticker.t0) / ticker.len; ticker.fn(left); if (left <= 0) ticker = null; }
      if (ct >= chapters[ch].duration && cueAt >= cues.length) hold();
    }
    if (lightT < 1) { lightT = Math.min(1, lightT + dt / lightLen); light = lightFrom + (lightTo - lightFrom) * lightT; }
    renderer.toneMappingExposure = baseExposure * Math.max(0.02, light);
    fx.update(d, t);
    props?.update(d);
    shots.update(d || (held ? dt : 0));
    timeEl.textContent = `${fmt(starts[ch] + Math.min(ct, chapters[ch].duration))} / ${fmt(total)}`;
  }

  /* ---------- Keys, taps, exit ---------- */
  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); if (!list.hidden) { list.hidden = true; chapBtn.focus(); } else exit(); return; }
    if (e.target.closest?.('input, textarea, select')) return;
    if (held && !e.altKey && !e.ctrlKey && !e.metaKey && nav.handleKey(e)) { e.preventDefault(); return; }
    if (e.key === ' ' && !e.target.closest?.('button')) { e.preventDefault(); setPlaying(!playing); }
  }
  const onKeyUp = (e) => nav.handleKeyUp(e);
  const onTap = () => { if (held && !nav.consumeDrag()) advance(); };
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('click', onTap);
  const frame = (dt, t) => { if (ch >= 0) tick(dt, t); };
  frameFns.add(frame);

  function exitStage(restore) {
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('keyup', onKeyUp);
    canvas.removeEventListener('click', onTap);
    frameFns.delete(frame);
    beat?.stop();
    score.stop(); fx.dispose(); props?.dispose(); shots.reset();
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    renderer.toneMappingExposure = baseExposure;
    root.remove();
    if (restore) { delete document.body.dataset.film; nav.pause(false); }
  }
  function exit({ stay = false } = {}) {
    exitStage(true);
    running = null;
    if (!stay) nav.goTo('rotunda');
    document.querySelector('[data-hud="canvas"]')?.focus?.({ preventScroll: true });
  }

  const ctxRef = { nav, camera, scene, renderer, canvas, frameFns };
  const api = { seek, exit, get chapter() { return ch; } };
  begin(0);
  return api;
}

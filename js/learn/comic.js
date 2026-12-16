// Comic tab: a short story told one big panel at a time, drawn in SVG from data.
// The stage shows one panel; Prev and Next, the arrow keys, a swipe, the filmstrip or auto-play move
// through them. Words are real text over the art (comic-stage.js); motion is in comic-motion.js.
// Colors come from the --cm-* tokens in css/tokens.css (read once), plus the wing color.
import { h } from '../shell.js';
import { buildPage, layoutWords, drawArt, NAMES } from './comic-stage.js?v=20261216-1'; // ?v= matches LEARN_V in panel.js
import { turn, arrive, drift } from './comic-motion.js?v=20261216-1';

const SCENES = { classroom: 'A classroom', bedroom: 'A bedroom at night', library: 'The library', lab: 'A science lab', courtroom: 'A courtroom', phone: 'A phone screen', kitchen: 'A kitchen', museum: 'A museum gallery' };
const WHO = { maya: 'Maya', leo: 'Leo', bot: 'the chatbot', teacher: 'the teacher', parent: 'Mom' };
const MOOD_WORDS = { happy: 'looks happy', confused: 'looks confused', thinking: 'is thinking', surprised: 'looks surprised', worried: 'looks worried', proud: 'looks proud' };
const cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const ARROW = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d > 0 ? 'M9 5l7 7-7 7' : 'M15 5l-7 7 7 7'}"/></svg>`;
const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="cx-play" d="M8 5.5v13l10.5-6.5z"/><path class="cx-pause" d="M8 5v14M16 5v14"/></svg>';

/* ---------- Colors: tokens read once from the live stylesheet ---------- */
function palette(el) {
  const cs = getComputedStyle(el);
  return new Proxy({}, { get: (o, k) => (o[k] ??= (cs.getPropertyValue(k === 'wing' ? '--wing' : `--cm-${k}`).trim() || '#777')) });
}

function describe(p, i, n) {
  const cast = (p.cast || []).map((m) => `${cap1(WHO[m.who] || m.who)} ${MOOD_WORDS[m.mood] || 'is here'}`);
  const lines = (p.say || []).map((s) => `${cap1(WHO[s.who] || s.who)} ${s.kind === 'thought' ? 'thinks' : 'says'}: ${s.text}`);
  return [`Panel ${i + 1} of ${n}. ${SCENES[p.scene] || 'A scene'}.`, p.caption ? `Caption: ${p.caption}` : '', cast.join('. '), lines.join(' ')]
    .filter(Boolean).map((s) => (/[.!?"”]$/.test(s) ? s : `${s}.`)).join(' ');
}

/* ---------- Public ---------- */
export function renderComic(el, comic, { uid = 'cx' } = {}) {
  const panels = comic.panels || [];
  const n = panels.length;
  if (!n) return null;
  const c = palette(el);
  let at = -1, page = null, stopDrift = () => {}, timer = 0, auto = false, busy = Promise.resolve();

  const frame = h('div', { class: 'cx-frame' });
  const stage = h('section', { class: 'cx-stage', tabindex: '0', 'aria-roledescription': 'comic', 'aria-label': `${comic.title || 'Comic'}. Use the arrow keys to turn the panels.` }, frame);
  const prev = h('button', { class: 'cx-btn', type: 'button', html: ARROW(-1), 'aria-label': 'Previous panel' });
  const next = h('button', { class: 'cx-btn', type: 'button', html: ARROW(1), 'aria-label': 'Next panel' });
  const count = h('p', { class: 'cx-count', 'aria-live': 'polite' });
  const autoBtn = h('button', { class: 'cx-btn cx-btn--auto', type: 'button', 'aria-pressed': 'false', html: `${PLAY}<span>Auto-play</span>` });
  const strip = h('ol', { class: 'cx-strip', 'aria-label': 'All panels' },
    panels.map((p, i) => h('li', {}, h('button', { class: 'cx-thumb', type: 'button', 'aria-label': `Panel ${i + 1}`, html: drawArt(p, c, `${uid}-t${i}`), onclick: () => go(i) }))));
  const thumbs = [...strip.querySelectorAll('.cx-thumb')];

  // Show panel i. dir is 1 going forward and -1 going back; the page turns that way.
  function go(i, { animate = true } = {}) {
    i = Math.max(0, Math.min(n - 1, i));
    if (i === at) return;
    const dir = i > at ? 1 : -1;
    at = i;
    const old = page;
    const fresh = buildPage(panels[i], i, n, c, uid, describe(panels[i], i, n));
    page = fresh;
    stopDrift();
    count.textContent = `Panel ${i + 1} of ${n}`;
    prev.disabled = i === 0;
    next.disabled = i === n - 1;
    thumbs.forEach((t, j) => { if (j === i) t.setAttribute('aria-current', 'step'); else t.removeAttribute('aria-current'); });
    thumbs[i].scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    busy = busy.then(() => turn(animate ? old : null, fresh, dir, () => {
      frame.append(fresh);
      layoutWords(fresh, c);
    })).then(() => {
      if (old && old !== fresh) old.remove();
      if (page !== fresh) return;
      if (animate) arrive(fresh);
      stopDrift = drift(fresh);
      schedule();
    });
  }

  // Auto-play: each panel stays long enough to read, then the next one turns in.
  function schedule() {
    clearTimeout(timer);
    if (!auto) return;
    if (at >= n - 1) { setAuto(false); return; }
    const words = (panels[at].say || []).concat(panels[at].caption ? [{ text: panels[at].caption }] : []).reduce((s, x) => s + String(x.text).split(/\s+/).length, 0);
    timer = setTimeout(() => go(at + 1), 2600 + words * 330);
  }
  function setAuto(on) {
    auto = on;
    autoBtn.setAttribute('aria-pressed', String(on));
    autoBtn.querySelector('span').textContent = on ? 'Pause' : 'Auto-play';
    if (on && at >= n - 1) go(0); else schedule();
  }

  prev.addEventListener('click', () => go(at - 1));
  next.addEventListener('click', () => go(at + 1));
  autoBtn.addEventListener('click', () => setAuto(!auto));
  stage.addEventListener('keydown', (e) => {
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: n - 1 }[e.key];
    if (to == null) return;
    e.preventDefault();
    go(to);
  });
  // Swipe: a mostly sideways drag of 40px or more turns the page.
  let sx = null, sy = 0;
  stage.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; });
  stage.addEventListener('pointerup', (e) => {
    if (sx == null) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    sx = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.4) go(at + (dx < 0 ? 1 : -1));
  });
  stage.addEventListener('pointercancel', () => { sx = null; });

  // In the expanded panel the stage and its controls fit one view: bring the stage to the top of it.
  // Wait for the panel's entrance to settle first: only its timed animations that end (the scenery drift
  // never does, and scroll-linked ones like the page's vein drift have no time), and never past 1.5 s.
  const shown = () => document.body.hasAttribute('data-expanded') && stage.offsetParent;
  const frameUp = async () => {
    if (!shown()) return;
    const root = stage.closest('.gbp') || stage.parentElement;
    const moving = root.getAnimations({ subtree: true }).filter((a) => a.timeline === document.timeline && Number.isFinite(a.effect?.getComputedTiming().endTime));
    await Promise.race([Promise.all(moving.map((a) => a.finished.catch(() => {}))), new Promise((r) => setTimeout(r, 1500))]);
    if (shown()) stage.scrollIntoView({ block: 'start' });
  };
  const onLearn = (e) => { if (e.detail?.format === 'comic') requestAnimationFrame(frameUp); };
  window.addEventListener('glassbox:learn', onLearn);

  // When the stage changes size (the panel expands, the phone turns), set the words again.
  let lastW = 0;
  const ro = 'ResizeObserver' in window ? new ResizeObserver(() => {
    const w = frame.clientWidth;
    if (page && w && Math.abs(w - lastW) > 1) { lastW = w; layoutWords(page, c); frameUp(); }
  }) : null;
  ro?.observe(frame);

  // Text version: every panel as lines of dialogue.
  const transcript = h('ol', { class: 'lx-comic__text', id: `${uid}-text`, hidden: true },
    panels.map((p, i) => h('li', {},
      h('p', { class: 'lx-comic__scene' }, `Panel ${i + 1}. ${SCENES[p.scene] || 'A scene'}.`),
      p.caption ? h('p', { class: 'lx-comic__cap' }, p.caption) : null,
      (p.say || []).map((s) => h('p', { class: 'lx-comic__line' }, h('strong', {}, `${NAMES[s.who] || cap1(String(s.who || 'Someone'))}: `), s.text)))));
  const body = h('div', { class: 'cx-body' }, stage,
    h('div', { class: 'cx-nav' }, prev, count, next, autoBtn), strip);
  const toggle = h('button', { class: 'lx-link', type: 'button', 'aria-expanded': 'false', 'aria-controls': transcript.id }, 'Read it as text');
  toggle.addEventListener('click', () => {
    const open = transcript.hidden;
    transcript.hidden = !open;
    body.hidden = open;
    if (open) setAuto(false);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? 'Show the comic' : 'Read it as text';
  });

  el.append(h('div', { class: 'lx-comic cx' },
    h('header', { class: 'lx-comic__head' }, h('h3', { class: 'lx-comic__title' }, comic.title || 'Comic'), toggle),
    body, transcript));
  // Fonts change bubble sizes: lay out again once they are in.
  go(0, { animate: false });
  document.fonts?.ready.then(() => page && layoutWords(page, c));
  requestAnimationFrame(() => { if (page) { layoutWords(page, c); arrive(page, 150); } });

  return {
    pause: () => { setAuto(false); stopDrift(); },
    destroy: () => { setAuto(false); stopDrift(); ro?.disconnect(); window.removeEventListener('glassbox:learn', onLearn); },
  };
}

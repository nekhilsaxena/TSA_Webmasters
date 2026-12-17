// Comic tab: a short story told one panel at a time, each panel a camera shot of a 3D dig diorama
// (js/learn/dig/stage.js). Prev and Next, the arrow keys, a swipe, the filmstrip or auto-play move through
// them. Words are real text over the picture (comic-stage.js), fed the speakers' heads projected from 3D.
// No WebGL, a missing model or a comic that fails its check: the tab opens on the text version instead.
import { h } from '../shell.js';
import { buildPage, layoutWords } from './comic-stage.js?v=20261217-3'; // ?v= matches LEARN_V in panel.js
import { arrive } from './comic-motion.js?v=20261217-3';
import { CREW, SETS, setOf, castOf, wordsIn } from './dig/rules.js?v=20261217-3';

const MOOD_WORDS = { happy: 'looks happy', confused: 'looks confused', thinking: 'is thinking', surprised: 'looks surprised', worried: 'looks worried', proud: 'looks proud' };
const name = (who) => CREW[who] || String(who || 'Someone');
const ARROW = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d > 0 ? 'M9 5l7 7-7 7' : 'M15 5l-7 7 7 7'}"/></svg>`;
const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="cx-play" d="M8 5.5v13l10.5-6.5z"/><path class="cx-pause" d="M8 5v14M16 5v14"/></svg>';
const frameOf = () => new Promise(requestAnimationFrame);

function describe(comic, i, n) {
  const p = comic.panels[i];
  const cast = castOf(p).map((m) => `${name(m.who)} ${MOOD_WORDS[m.mood] || 'is here'}`);
  const lines = (p.say || []).map((s) => `${name(s.who)} ${s.kind === 'thought' ? 'thinks' : 'says'}: ${s.text}`);
  return [`Panel ${i + 1} of ${n}. ${SETS[setOf(comic, i)] || 'A dig'}.`, p.caption ? `Caption: ${p.caption}` : '', cast.join('. '), lines.join(' ')]
    .filter(Boolean).map((s) => (/[.!?"”]$/.test(s) ? s : `${s}.`)).join(' ');
}

/* ---------- Public ---------- */
export function renderComic(el, comic, { uid = 'cx' } = {}) {
  const panels = comic.panels || [];
  const n = panels.length;
  if (!n) return null;
  // at: the panel last asked for; page: the words of the panel on screen; pending: show() calls not yet back
  let at = -1, page = null, timer = 0, auto = false, stage = null, pending = 0, gone = false;

  const view = h('div', { class: 'cx-view' }); // the stage's 16:10 canvas goes in here
  const frame = h('div', { class: 'cx-frame' }, view);
  const box = h('section', { class: 'cx-stage', tabindex: '0', 'aria-roledescription': 'comic', 'aria-label': `${comic.title || 'Comic'}. Use the arrow keys to turn the panels.` }, frame);
  const prev = h('button', { class: 'cx-btn', type: 'button', html: ARROW(-1), 'aria-label': 'Previous panel' });
  const next = h('button', { class: 'cx-btn', type: 'button', html: ARROW(1), 'aria-label': 'Next panel' });
  const count = h('p', { class: 'cx-count', 'aria-live': 'polite' });
  const autoBtn = h('button', { class: 'cx-btn cx-btn--auto', type: 'button', 'aria-pressed': 'false', html: `${PLAY}<span>Auto-play</span>` });
  const strip = h('ol', { class: 'cx-strip', 'aria-label': 'All panels' },
    panels.map((p, i) => h('li', {}, h('button', { class: 'cx-thumb', type: 'button', 'aria-label': `Panel ${i + 1}`, onclick: () => go(i) }))));
  const thumbs = [...strip.querySelectorAll('.cx-thumb')];

  // Show panel i: the camera moves there, then its words come in. Words from earlier panels go at once.
  async function go(i, { animate = true } = {}) {
    i = Math.max(0, Math.min(n - 1, i));
    if (i === at) return;
    at = i;
    clearTimeout(timer);
    page?.remove();
    page = null;
    count.textContent = `Panel ${i + 1} of ${n}`;
    prev.disabled = i === 0;
    next.disabled = i === n - 1;
    thumbs.forEach((t, j) => { if (j === i) t.setAttribute('aria-current', 'step'); else t.removeAttribute('aria-current'); });
    thumbs[i].scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    if (!stage) return; // still loading: the first show() asks for whatever at is then
    pending++;
    const ok = await stage.show(i, { animate }).finally(() => pending--);
    if (!ok || i !== at || gone) return; // overtaken by a later go(): its own call lays out its words
    page = buildPage(panels[i], i, n, uid, describe(comic, i, n), stage.heads());
    frame.append(page);
    layoutWords(page, view.clientWidth);
    if (animate) arrive(page);
    schedule();
  }

  // Auto-play: each panel stays long enough to read, then the camera moves on.
  function schedule() {
    clearTimeout(timer);
    if (!auto || !page) return;
    if (at >= n - 1) { setAuto(false); return; }
    timer = setTimeout(() => go(at + 1), 2600 + wordsIn(panels[at]) * 330);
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
  box.addEventListener('keydown', (e) => {
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: n - 1 }[e.key];
    if (to == null) return;
    e.preventDefault();
    go(to);
  });
  // Swipe: a mostly sideways drag of 40px or more moves on.
  let sx = null, sy = 0;
  box.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; });
  box.addEventListener('pointerup', (e) => {
    if (sx == null) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    sx = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.4) go(at + (dx < 0 ? 1 : -1));
  });
  box.addEventListener('pointercancel', () => { sx = null; });

  // In the expanded panel the stage and its controls fit one view: bring the stage to the top of it.
  // Wait for the panel's entrance to settle first: only its timed animations that end, and never past 1.5 s.
  const shown = () => document.body.hasAttribute('data-expanded') && box.offsetParent;
  const frameUp = async () => {
    if (!shown()) return;
    const root = box.closest('.gbp') || box.parentElement;
    const moving = root.getAnimations({ subtree: true }).filter((a) => a.timeline === document.timeline && Number.isFinite(a.effect?.getComputedTiming().endTime));
    await Promise.race([Promise.all(moving.map((a) => a.finished.catch(() => {}))), new Promise((r) => setTimeout(r, 1500))]);
    if (shown()) box.scrollIntoView({ block: 'start' });
  };
  const onLearn = (e) => { if (e.detail?.format === 'comic') requestAnimationFrame(frameUp); };
  window.addEventListener('glassbox:learn', onLearn);

  // When the picture changes size (the panel expands, the phone turns), set the words again.
  let lastW = 0;
  const ro = new ResizeObserver(() => {
    const w = view.clientWidth;
    if (page && w && Math.abs(w - lastW) > 1) { lastW = w; layoutWords(page, w); frameUp(); }
  });
  ro.observe(view);

  // Text version: every panel as lines of dialogue.
  const transcript = h('ol', { class: 'lx-comic__text', id: `${uid}-text`, hidden: true },
    panels.map((p, i) => h('li', {},
      h('p', { class: 'lx-comic__scene' }, `Panel ${i + 1}. ${SETS[setOf(comic, i)] || 'A dig'}.`),
      p.caption ? h('p', { class: 'lx-comic__cap' }, p.caption) : null,
      (p.say || []).map((s) => h('p', { class: 'lx-comic__line' }, h('strong', {}, `${name(s.who)}: `), s.text)))));
  const body = h('div', { class: 'cx-body' }, box,
    h('div', { class: 'cx-nav' }, prev, count, next, autoBtn), strip);
  const note = h('p', { class: 'lx-comic__note', hidden: true }, 'This comic needs 3D, so here it is as text.');
  const toggle = h('button', { class: 'lx-link', type: 'button', 'aria-expanded': 'false', 'aria-controls': transcript.id }, 'Read it as text');
  const asText = (open) => {
    transcript.hidden = !open;
    body.hidden = open;
    if (open) setAuto(false);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? 'Show the comic' : 'Read it as text';
  };
  toggle.addEventListener('click', () => asText(transcript.hidden));

  el.append(h('div', { class: 'lx-comic cx' },
    h('header', { class: 'lx-comic__head' }, h('h3', { class: 'lx-comic__title' }, comic.title || 'Comic'), toggle),
    note, body, transcript));
  go(0, { animate: false });

  // The stage loads three.js and the models; until then the frame shows its placeholder.
  import('./dig/stage.js?v=20261217-3')
    .then(({ createDigStage }) => createDigStage(view, comic))
    .then(async (s) => {
      if (gone) { s.dispose(); return; }
      stage = s;
      const first = at;
      at = -1;
      await go(first, { animate: false });
      document.fonts?.ready.then(() => page && layoutWords(page, view.clientWidth));
      // Filmstrip: each panel's shot, small, drawn between camera moves.
      for (const [i, t] of thumbs.entries()) {
        while (pending && !gone) await frameOf();
        if (gone) return;
        t.append(h('img', { src: await stage.thumb(i), alt: '' }));
        await frameOf();
      }
    })
    .catch((err) => {
      // Also catches a stage that loaded but broke while drawing a panel.
      stage?.dispose();
      stage = null;
      if (gone) return;
      if (!['invalid', 'no-webgl', 'models'].includes(err?.message)) console.warn('The dig comic did not load.', err);
      if (err?.message !== 'no-webgl') note.textContent = 'The 3D comic did not load, so here it is as text.';
      note.hidden = false;
      toggle.hidden = true;
      asText(true);
    });

  return {
    pause: () => setAuto(false),
    destroy: () => { gone = true; setAuto(false); ro.disconnect(); window.removeEventListener('glassbox:learn', onLearn); stage?.dispose(); },
  };
}

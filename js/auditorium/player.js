// The Auditorium's player: the picture fills the window, and a movie-player bar fades in over its
// bottom edge on hover, tap, key or focus: a time scrubber with chapter marks, play and pause, skip
// to the next chapter, volume, captions (CC), more (chapters, gentler motion, read aloud) and exit.
// It shows itself while the film holds between chapters and hides again a few seconds after you stop.
import { h } from '../shell.js';
import { play, EASE } from '../motion.js';

const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const NS = 'http://www.w3.org/2000/svg';
const icon = (d) => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = d; return s; };
const I = {
  play: '<path d="M8 5v14l11-7z" fill="currentColor"/>',
  pause: '<path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor"/>',
  skip: '<path d="M5 5v14l9-7zM15 5h3v14h-3z" fill="currentColor"/>',
  vol: '<path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  mute: '<path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  cc: '<rect x="2.5" y="5" width="19" height="14" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><text x="12" y="15.6" text-anchor="middle" font-size="8" font-weight="700" font-family="Libre Franklin, sans-serif" fill="currentColor">CC</text>',
  more: '<circle cx="5" cy="12" r="2" fill="currentColor"/><circle cx="12" cy="12" r="2" fill="currentColor"/><circle cx="19" cy="12" r="2" fill="currentColor"/>',
  exit: '<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  full: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" fill="none" stroke="currentColor" stroke-width="1.8"/>',
};

export function createPlayer(root, { chapters, starts, total, state, on }) {
  const btn = (name, label, fn, extra = {}) => { const b = h('button', { class: 'au-btn', type: 'button', 'aria-label': label, title: label, onclick: fn, ...extra }); b.append(icon(I[name])); return b; };
  const setIcon = (b, name) => b.replaceChildren(icon(I[name]));

  const card = h('div', { class: 'au-card', 'aria-hidden': 'true' });
  const caption = h('p', { class: 'au-caption', 'aria-live': 'polite' });
  const beat = h('div', { class: 'au-beat film-beat', hidden: true });
  const status = h('p', { class: 'au-status', 'aria-live': 'polite' });
  const onward = h('button', { class: 'btn au-onward', type: 'button', hidden: true, onclick: () => on.onward() }, 'Onward');
  const end = h('div', { class: 'au-end', hidden: true, role: 'dialog', 'aria-label': 'The end' });

  /* ---------- Scrubber ---------- */
  const range = h('input', { class: 'au-scrub__range', type: 'range', min: '0', max: String(total), step: '0.5', value: '0', 'aria-label': 'Film time',
    oninput: () => { fill.style.width = `${(range.value / total) * 100}%`; time.textContent = `${fmt(range.value)} / ${fmt(total)}`; },
    onchange: () => on.seek(Number(range.value)) });
  const fill = h('span', { class: 'au-scrub__fill' });
  const ticks = h('span', { class: 'au-scrub__ticks', 'aria-hidden': 'true' }, starts.slice(1).map((s) => h('i', { style: `left:${(s / total) * 100}%` })));
  const tip = h('span', { class: 'au-scrub__tip', 'aria-hidden': 'true' });
  const scrub = h('div', { class: 'au-scrub' }, h('span', { class: 'au-scrub__track' }, fill, ticks), range, tip);
  scrub.addEventListener('pointermove', (e) => {
    const r = scrub.getBoundingClientRect(), x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * total;
    const k = starts.findLastIndex((s) => s <= x);
    tip.textContent = `${chapters[k].label}, ${fmt(x)}`; tip.style.left = `${((x / total) * 100).toFixed(2)}%`;
  });

  /* ---------- Buttons ---------- */
  const playBtn = btn('pause', 'Pause', () => on.toggle());
  const skipBtn = btn('skip', 'Next chapter', () => on.skip());
  const muteBtn = btn(state.muted ? 'mute' : 'vol', state.muted ? 'Sound on' : 'Mute', () => on.mute(!state.muted));
  const vol = h('input', { class: 'au-vol__range', type: 'range', min: '0', max: '1', step: '0.05', value: String(state.volume), 'aria-label': 'Volume', oninput: () => on.volume(Number(vol.value)) });
  const ccBtn = btn('cc', 'Captions', () => on.cc(!state.cc), { 'aria-pressed': String(state.cc) });
  const time = h('span', { class: 'au-time' }, `0:00 / ${fmt(total)}`);
  const chapterName = h('span', { class: 'au-chapter' });
  const toggle = (label, key, fn) => h('label', { class: 'au-menu__toggle' }, h('input', { type: 'checkbox', checked: state[key], onchange: (e) => fn(e.target.checked) }), label);
  const menu = h('div', { class: 'au-menu', hidden: true, role: 'menu' },
    h('p', { class: 'au-menu__head' }, 'Chapters'),
    h('ol', { class: 'au-menu__list' }, chapters.map((c, i) => h('li', {}, h('button', { type: 'button', class: 'au-menu__item', onclick: () => { menu.hidden = true; on.seek(starts[i]); } }, c.label)))),
    toggle('Gentler motion', 'gentle', on.gentle), toggle('Read captions aloud', 'read', on.read));
  const moreBtn = btn('more', 'More', () => { menu.hidden = !menu.hidden; moreBtn.setAttribute('aria-expanded', String(!menu.hidden)); if (!menu.hidden) menu.querySelector('button')?.focus(); }, { 'aria-expanded': 'false' });
  const fullBtn = document.fullscreenEnabled ? btn('full', 'Full screen', () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})) : null;
  const exitBtn = btn('exit', 'Leave the Auditorium', () => on.exit());
  const bar = h('div', { class: 'au-controls', role: 'group', 'aria-label': 'Film controls' }, scrub,
    h('div', { class: 'au-row' }, playBtn, skipBtn, h('div', { class: 'au-vol' }, muteBtn, vol), time, chapterName, h('span', { class: 'au-spacer' }), ccBtn, h('div', { class: 'au-more' }, moreBtn, menu), fullBtn, exitBtn));
  root.append(card, caption, beat, status, onward, end, bar);

  /* ---------- Showing and hiding the bar ---------- */
  let hideAt = 0, pinned = false;
  const show = (ms = 2600) => { root.classList.add('is-awake'); hideAt = performance.now() + ms; };
  const near = (e) => e.clientY > innerHeight - Math.max(140, innerHeight * 0.2);
  root.addEventListener('pointermove', (e) => { if (near(e)) show(); });
  root.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') show(4000); });
  bar.addEventListener('focusin', () => { pinned = true; show(); });
  bar.addEventListener('focusout', () => { pinned = false; });
  bar.addEventListener('pointerenter', () => { pinned = true; });
  bar.addEventListener('pointerleave', () => { pinned = false; show(1200); });

  let lastCap = '', lastCard = null;
  return {
    beat, status, onward, show,
    update(abs, i, { playing, held }) {
      if (document.activeElement !== range) { range.value = String(abs); fill.style.width = `${(abs / total) * 100}%`; time.textContent = `${fmt(abs)} / ${fmt(total)}`; }
      chapterName.textContent = chapters[i].label;
      const want = !playing ? 'play' : 'pause';
      if (playBtn.dataset.icon !== want) { playBtn.dataset.icon = want; setIcon(playBtn, want); playBtn.setAttribute('aria-label', want === 'play' ? 'Play' : 'Pause'); playBtn.title = playBtn.getAttribute('aria-label'); }
      if (!pinned && !held && playing && menu.hidden && performance.now() > hideAt) root.classList.remove('is-awake');
      if (held || !playing) root.classList.add('is-awake');
    },
    caption(text) {
      if (text === lastCap) return;
      lastCap = text; caption.textContent = text; caption.hidden = !text || !state.cc;
      if (text && state.cc) play(caption, [{ opacity: 0, translate: '0 0.4rem' }, { opacity: 1, translate: '0 0' }], { duration: 420, easing: EASE.settle });
      return true;
    },
    card(lines) {
      if (lines === lastCard) return;
      lastCard = lines;
      if (!lines) { card.classList.remove('is-on'); return; }
      card.replaceChildren(h('span', { class: 'au-card__small' }, lines[0]), h('span', { class: 'au-card__big' }, lines[1]));
      card.classList.add('is-on');
    },
    setMuted(m) { setIcon(muteBtn, m ? 'mute' : 'vol'); muteBtn.setAttribute('aria-label', m ? 'Sound on' : 'Mute'); muteBtn.title = muteBtn.getAttribute('aria-label'); },
    setCC(v) { ccBtn.setAttribute('aria-pressed', String(v)); caption.hidden = !v || !lastCap; },
    closeMenu() { if (menu.hidden) return false; menu.hidden = true; moreBtn.setAttribute('aria-expanded', 'false'); moreBtn.focus(); return true; },
    showEnd(title, text, actions) {
      end.replaceChildren(h('p', { class: 'au-end__title' }, title), h('p', { class: 'au-end__text' }, text),
        h('div', { class: 'au-end__actions' }, actions.map((a, k) => (a.href ? h('a', { class: `btn${k ? ' btn--ghost' : ''}`, href: a.href }, a.label) : h('button', { class: 'btn btn--ghost', type: 'button', onclick: a.onClick }, a.label)))));
      end.hidden = false; end.querySelector('a, button')?.focus({ preventScroll: true });
      play(end, [{ opacity: 0, transform: 'translate(-50%, -46%)' }, { opacity: 1, transform: 'translate(-50%, -50%)' }], { duration: 600, easing: EASE.settle });
    },
    hideEnd() { end.hidden = true; },
  };
}

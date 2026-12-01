// 2D overlay: title card, top bar, minimap, the accessible exhibit list, hover label.
import { h, isCalm, toast } from '../shell.js';
import { NUMERAL } from './scene.js';

const CALM_KEY = 'glassbox.calm'; // same key shell.js reads
const WING_NAMES = { 1: 'How It Works', 2: 'Learning With It', 3: 'Living With It', 4: 'The Lab' };
const svgNS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs = {}) => { const el = document.createElementNS(svgNS, tag); for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v); return el; };

export function createHUD({ exhibits, isDone, latchCount, onPreview, onActivate, onJump, onTour }) {
  const root = document.documentElement;
  document.querySelector('.mu-bar .mu-links')?.append(h('a', { href: 'settings.html' }, 'Settings'));
  document.querySelector('.mu-bar .mu-links')?.append(h('a', { href: 'plaques.html' }, 'Plaques')); // [achievements]

  /* ---------- Calm mode ---------- */
  const calmBtn = document.querySelector('[data-hud="calm"]');
  const syncCalm = () => calmBtn?.setAttribute('aria-pressed', String(root.hasAttribute('data-calm')));
  syncCalm();
  calmBtn?.addEventListener('click', () => {
    const on = !root.hasAttribute('data-calm');
    root.toggleAttribute('data-calm', on);
    try { localStorage.setItem(CALM_KEY, on ? '1' : '0'); } catch {}
    syncCalm();
    toast(on ? 'Calm mode on. The camera jumps instead of gliding.' : 'Calm mode off.');
  });

  /* ---------- Minimap ---------- */
  const mapEl = document.querySelector('[data-hud="map"]');
  const svg = s('svg', { viewBox: '-37 -37 74 49', role: 'group', 'aria-label': 'Floor plan. Choose an area to go there.' });
  const regions = [
    ['lobby', 'The lobby', { x: -9, y: -9, width: 18, height: 18 }, 'lobby'],
    [1, `Wing I: ${WING_NAMES[1]}`, { x: -35, y: -4, width: 26, height: 8 }, 'w1'],
    [2, `Wing II: ${WING_NAMES[2]}`, { x: -4, y: -35, width: 8, height: 26 }, 'w2'],
    [3, `Wing III: ${WING_NAMES[3]}`, { x: 9, y: -4, width: 26, height: 8 }, 'w3'],
  ];
  const regionEls = {};
  for (const [key, label, r, cls] of regions) {
    const g = s('g', { class: `mu-map__area mu-map__area--${cls}`, tabindex: '0', role: 'button', 'aria-label': `Go to ${label}` });
    g.append(s('rect', { ...r, rx: 0.6 }));
    if (key !== 'lobby') {
      const t = s('text', { x: r.x + r.width / 2, y: r.y + r.height / 2 + 1.6, 'text-anchor': 'middle' });
      t.textContent = NUMERAL[key];
      g.append(t);
    }
    const go = () => onJump(key);
    g.addEventListener('click', go);
    g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    svg.append(g);
    regionEls[key] = g;
  }
  svg.append(s('rect', { x: -1.2, y: -1.2, width: 2.4, height: 2.4, class: 'mu-map__box' }));
  const you = s('g', { class: 'mu-map__you' });
  you.append(s('path', { d: 'M0 0 L-3.2 -6.5 A7 7 0 0 1 3.2 -6.5 Z', class: 'mu-map__cone' }), s('circle', { r: 1.7 }));
  svg.append(you);
  mapEl?.append(svg);

  /* ---------- Exhibit list (Tab cycles, Enter opens) ---------- */
  const listEl = document.querySelector('[data-hud="list"]');
  const tabs = listEl.querySelector('[data-hud="tabs"]');
  const ul = listEl.querySelector('ul');
  const here = listEl.querySelector('[data-hud="here"]');
  let zone = 'lobby';

  function itemsFor(z) {
    if (z === 'lobby') {
      return [
        { key: 'blackbox', chip: '', cls: 'box', title: 'The Black Box', note: `${latchCount()} of 3 latches open` },
        { key: 'desk', chip: 'i', cls: 'desk', title: 'Visitor Desk', note: 'Sources and credits' },
        ...[1, 2, 3, 4].map((n) => ({ key: `door-${n}`, chip: NUMERAL[n], cls: `w${n}`, title: n === 4 ? 'The Lab' : `Wing ${NUMERAL[n]}`, note: n === 4 ? 'Up the grand stair' : WING_NAMES[n] })),
      ];
    }
    return [
      ...exhibits.filter((e) => e.wing === z).map((e) => ({ key: e.id, chip: e.id, cls: `w${z}`, title: e.title, done: isDone(e.id), escape: e.kind === 'escape' })),
      { key: 'lobby', chip: '', cls: 'back', title: 'Back to the lobby' },
    ];
  }
  function render() {
    here.textContent = zone === 'lobby' ? 'Lobby' : zone === 4 ? 'The Lab' : `Wing ${NUMERAL[zone]}: ${WING_NAMES[zone]}`;
    listEl.dataset.zone = String(zone);
    tabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.zone === String(zone))));
    ul.replaceChildren(...itemsFor(zone).map((it) => {
      const btn = h('button', { class: `mu-item mu-item--${it.cls}`, type: 'button', 'data-key': it.key },
        h('span', { class: 'mu-chip', 'aria-hidden': 'true' }, it.chip),
        h('span', { class: 'mu-item__text' },
          h('span', { class: 'mu-item__title' }, it.title),
          it.note ? h('span', { class: 'mu-item__note' }, it.note) : null,
          it.escape ? h('span', { class: 'mu-item__note' }, 'Escape room') : null),
        it.done ? h('span', { class: 'mu-done', title: 'Finished' }, h('span', { class: 'sr-only' }, 'Finished')) : null);
      btn.addEventListener('focus', () => onPreview(it.key));
      btn.addEventListener('mouseenter', () => onPreview(it.key, { hoverOnly: true }));
      btn.addEventListener('mouseleave', () => onPreview(null, { hoverOnly: true }));
      btn.addEventListener('click', () => onActivate(it.key));
      return h('li', {}, btn);
    }));
  }
  tabs.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-zone]');
    if (!b) return;
    const z = b.dataset.zone === 'lobby' ? 'lobby' : Number(b.dataset.zone);
    zone = z; render();
    onJump(z);
  });
  render();

  /* ---------- Hover label ---------- */
  const tip = document.querySelector('[data-hud="tip"]');
  function showTip(info, x, y) {
    if (!info) { tip.hidden = true; return; }
    tip.replaceChildren(
      info.chip != null ? h('span', { class: `mu-chip mu-chip--${info.cls}` }, info.chip) : null,
      h('span', { class: 'mu-tip__text' }, h('strong', {}, info.title), info.note ? h('span', {}, info.note) : null));
    tip.hidden = false;
    const r = tip.getBoundingClientRect();
    const px = Math.min(window.innerWidth - r.width - 12, x + 16);
    const py = Math.max(12, y - r.height - 14);
    tip.style.transform = `translate(${Math.round(px)}px, ${Math.round(py)}px)`;
  }

  /* ---------- Hint ---------- */
  const hint = document.querySelector('[data-hud="hint"]');
  if (hint) hint.textContent = 'Use the arrows or \u2190 \u2192 keys to walk. Move your mouse to look. Click an exhibit to step inside.';
  const dismissHint = () => hint?.classList.add('is-gone');

  /* ---------- Tour control: Prev / current stop / Next (styles: .mu-tour in museum.css) ---------- */
  const tourBtn = (dir, label) => h('button', { class: `mu-tour__btn mu-tour__btn--${dir}`, type: 'button', 'data-tour': dir },
    h('span', { class: 'mu-tour__arrow', 'aria-hidden': 'true' }),
    h('span', { class: 'mu-tour__label' }, label));
  const prevBtn = tourBtn('prev', 'Back');
  const nextBtn = tourBtn('next', 'Next');
  const stopName = h('strong', { class: 'mu-tour__name' }, 'Entrance');
  const tour = h('nav', { class: 'mu-tour', 'aria-label': 'Guided tour' },
    prevBtn,
    h('p', { class: 'mu-tour__stop', 'aria-live': 'polite' }, h('span', { class: 'mu-tour__kicker' }, 'You are at'), stopName),
    nextBtn);
  prevBtn.addEventListener('click', () => { dismissHint(); onTour?.(-1); });
  nextBtn.addEventListener('click', () => { dismissHint(); onTour?.(1); });
  (hint || document.body.lastElementChild).insertAdjacentElement(hint ? 'beforebegin' : 'afterend', tour);
  function setTour(name, prevName, nextName) {
    stopName.textContent = name;
    prevBtn.disabled = !prevName;
    prevBtn.setAttribute('aria-label', prevName ? `Back to ${prevName}` : 'Back');
    nextBtn.setAttribute('aria-label', nextName ? `Next: ${nextName}` : 'Next');
  }

  /* ---------- Black Box card (blackbox.js fills it) ---------- */
  let boxCard = null;
  const hideBoxCard = () => { if (boxCard && !boxCard.hidden) boxCard.hidden = true; };
  function showBoxCard({ title, text, pips = [], actions = [], tone = 'status', focus = false }) {
    if (!boxCard) {
      boxCard = h('section', { class: 'mu-boxcard', 'aria-labelledby': 'mu-boxcard-title', hidden: true });
      boxCard.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); hideBoxCard(); } });
      document.body.append(boxCard);
    }
    boxCard.className = `mu-boxcard mu-boxcard--${tone}`;
    boxCard.replaceChildren(
      h('button', { class: 'mu-boxcard__close', type: 'button', 'aria-label': 'Close', onclick: hideBoxCard }),
      h('div', { class: 'mu-boxcard__pips', 'aria-hidden': 'true' },
        pips.map((on, i) => h('span', { class: `mu-boxcard__pip w${i + 1}${on ? ' is-open' : ''}` }, NUMERAL[i + 1]))),
      h('h2', { class: 'mu-boxcard__title', id: 'mu-boxcard-title' }, title),
      h('p', { class: 'mu-boxcard__text', role: 'status' }, text),
      h('div', { class: 'mu-boxcard__actions' }, actions.map((a, i) => (a.href
        ? h('a', { class: `btn btn--small${a.ghost ? ' btn--ghost' : ''}`, href: a.href }, a.label)
        : h('button', { class: `btn btn--small${i ? ' btn--ghost' : ''}`, type: 'button', onclick: a.onClick }, a.label)))));
    boxCard.hidden = false;
    if (focus) boxCard.querySelector('.mu-boxcard__actions .btn')?.focus({ preventScroll: true });
  }

  return {
    setZone(z, { force } = {}) {
      if (z == null || z === zone) return;
      if (!force && listEl.contains(document.activeElement)) return; // don't pull the list out from under the keyboard
      zone = z; render();
    },
    refresh: render,
    setYou(x, z, yaw) {
      you.setAttribute('transform', `translate(${x.toFixed(2)} ${z.toFixed(2)}) rotate(${(-yaw * 180 / Math.PI).toFixed(1)})`);
      for (const [k, el] of Object.entries(regionEls)) el.classList.toggle('is-here', String(k) === String(zone));
    },
    showTip,
    dismissHint,
    setTour,
    calm: isCalm,
    showBoxCard,
    hideBoxCard,
  };
}

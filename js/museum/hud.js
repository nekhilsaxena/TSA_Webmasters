// 2D overlay: title card, top bar, minimap, the accessible exhibit list, hover label.
import { h, isCalm, toast } from '../shell.js';
import { NUMERAL } from './scene.js';
import { ROT, VEST, HALL, hallToWorld } from './layout.js'; // [walk] the minimap is drawn from the plan
import * as S from '../settings.js'; // [perf]
const PI = Math.PI;

const CALM_KEY = 'glassbox.calm'; // same key shell.js reads
const WING_NAMES = { 1: 'How It Works', 2: 'Learning With It', 3: 'Living With It', 4: 'The Lab', 5: 'The Workshop', 6: 'The Undercroft', 7: 'The Menagerie' };
const svgNS = 'http://www.w3.org/2000/svg';
// A tiny SVG builder. The HUD draws its map instead of loading pictures.
const s = (tag, attrs = {}) => { const el = document.createElementNS(svgNS, tag); for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v); return el; };

export function createHUD({ exhibits, isDone, latchCount, onPreview, onActivate, onJump, onTour, onWalk }) {
  const root = document.documentElement;
  document.querySelector('.mu-bar .mu-links')?.append(h('a', { href: 'settings.html' }, 'Settings'));
  document.querySelector('.mu-bar .mu-links')?.append(h('a', { href: 'plaques.html' }, 'Plaques')); // [achievements]

  /* ---------- Calm mode ---------- */
  // The Calm mode switch in the top bar shows what the data-calm attribute says.
  const calmBtn = document.querySelector('[data-hud="calm"]');
  const syncCalm = () => calmBtn?.setAttribute('aria-pressed', String(root.hasAttribute('data-calm')));
  syncCalm();
  calmBtn?.addEventListener('click', () => {
    const on = !root.hasAttribute('data-calm');
    root.toggleAttribute('data-calm', on);
    try { localStorage.setItem(CALM_KEY, on ? '1' : '0'); } catch {}
    syncCalm();
    toast(on ? 'Calm mode on.' : 'Calm mode off.');
  });

  /* ---------- [perf] Low performance mode: a toggle beside Calm mode, and an offer when frames run slow ---------- */
  const gauge = s('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true' });
  gauge.append(s('path', { d: 'M2.2 11.6a6 6 0 1 1 11.6 0', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round' }),
    s('path', { d: 'M8 10.4 L4.6 6.6', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round' }),
    s('circle', { cx: '8', cy: '10.6', r: '1.5', fill: 'currentColor' }));
  const perfBtn = h('button', { class: 'mu-tool', type: 'button', 'data-hud': 'perf', 'aria-pressed': 'false', title: 'For slower computers and Chromebooks' },
    gauge, h('span', {}, 'Low performance mode'));
  (calmBtn ? calmBtn.after(perfBtn) : document.querySelector('.mu-bar .mu-tools')?.prepend(perfBtn));
  const setPerf = (on) => perfBtn.setAttribute('aria-pressed', String(!!on));
  setPerf(S.get('performance'));
  const turnPerf = (on) => {
    S.set('performance', on);
    toast(on ? 'Low performance mode on.' : 'Low performance mode off.');
  };
  perfBtn.addEventListener('click', () => turnPerf(!S.get('performance')));
  // The Auditorium: the guided film plays on its own page
  const stage = s('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true' });
  stage.append(s('path', { d: 'M1.5 2.5h13M2 2.5v11M14 2.5v11M2 2.5c1.5 3 3 4.5 4.2 5M14 2.5c-1.5 3-3 4.5-4.2 5M1.5 13.5h13', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.6', 'stroke-linecap': 'round' }));
  perfBtn.after(h('a', { class: 'mu-tool', href: 'auditorium.html', title: 'The Auditorium: a guided film' }, stage, h('span', {}, 'Auditorium')));

  const PERF_HINT_KEY = 'glassbox.perfHint';
  let perfHint = null;
  function offerPerf() {
    if (perfHint || S.get('performance')) return;
    try { if (localStorage.getItem(PERF_HINT_KEY) === 'no') return; } catch {}
    const close = (remember) => {
      if (remember) try { localStorage.setItem(PERF_HINT_KEY, 'no'); } catch {}
      const back = perfHint?.contains(document.activeElement);
      perfHint?.remove(); perfHint = null;
      if (back) perfBtn.focus({ preventScroll: true });
    };
    const text = h('p', { class: 'mu-perfhint__text', role: 'status' });
    perfHint = h('aside', { class: 'mu-perfhint', 'aria-label': 'Speed tip' },
      text,
      h('div', { class: 'mu-perfhint__actions' },
        h('button', { class: 'btn btn--small', type: 'button', onclick: () => { close(false); turnPerf(true); } }, 'Turn it on'),
        h('button', { class: 'btn btn--small btn--ghost', type: 'button', onclick: () => close(true) }, 'No thanks')));
    perfHint.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); close(true); } });
    document.body.append(perfHint);
    setTimeout(() => { text.textContent = 'Running slowly? Try low performance mode.'; }, 60); // a live region announces text set after it exists
    // It leaves on its own after about 12 seconds, unless the visitor is using it
    const auto = setInterval(() => { if (!perfHint) clearInterval(auto); else if (!perfHint.matches(':hover, :focus-within')) { clearInterval(auto); close(false); } }, 12000);
  }

  /* ---------- Minimap: the plan from layout.js, in world metres (x right, z down the page) ---------- */
  const mapEl = document.querySelector('[data-hud="map"]');
  const svg = s('svg', { viewBox: '-55 -38 105 85', role: 'group', 'aria-label': 'Floor plan. Choose an area to go there.' });
  const W = (n, pts) => pts.map(([x, z]) => { const v = hallToWorld(n, x, 0, z); return `${v.x.toFixed(2)} ${v.z.toFixed(2)}`; });
  const poly = (n, pts, cls = 'mu-map__shape') => s('path', { d: `M${W(n, pts).join(' L')} Z`, class: cls });
  const line = (n, a, b, cls = 'mu-map__step') => s('path', { d: `M${W(n, [a, b]).join(' L')}`, class: cls });
  const ring = (n, cx, cz, r, cls = 'mu-map__shape') => { const v = hallToWorld(n, cx, 0, cz); return s('circle', { cx: v.x.toFixed(2), cy: v.z.toFixed(2), r, class: cls }); };
  const label = (n, x, z, text, cls = '') => { const v = hallToWorld(n, x, 0, z); const t = s('text', { x: v.x.toFixed(2), y: (v.z + 1.8).toFixed(2), 'text-anchor': 'middle', class: cls }); t.textContent = text; return t; };
  const apse = []; for (let k = 0; k <= 16; k++) { const a = -PI / 2 - (k / 16) * PI; apse.push([Math.sin(a) * HALL[3].apseR, HALL[3].z1 - 0.15 + Math.cos(a) * HALL[3].apseR]); }
  const vest = [[-VEST.hw, 0.6], [-VEST.hw, VEST.z1]], vestR = [[VEST.hw, VEST.z1], [VEST.hw, 0.6]];
  const H1 = HALL[1], H3 = HALL[3], H4 = HALL[4], H5 = HALL[5], H6 = HALL[6], H7 = HALL[7];
  const shapes = {
    1: () => [poly(1, [...vest, [-H1.hw, VEST.z1], [-H1.hw, H1.z1], [-H1.stair.hw, H1.z1], [-H1.stair.hw, H1.stair.z1], [H1.stair.hw, H1.stair.z1], [H1.stair.hw, H1.z1], [H1.hw, H1.z1], [H1.hw, VEST.z1], ...vestR]),
      ...[0, 1, 2, 3, 4].map((k) => line(1, [-H1.stair.hw, H1.z1 - 0.9 - k * 0.9], [H1.stair.hw, H1.z1 - 0.9 - k * 0.9])), label(1, 0, -21, NUMERAL[1])],
    2: () => [poly(2, [...vest, ...vestR]), ring(2, 0, HALL[2].c, HALL[2].R), ring(2, 0, HALL[2].c, HALL[2].deskR[1], 'mu-map__desk'), label(2, 0, HALL[2].c - 6.5, NUMERAL[2])],
    3: () => [poly(3, [...vest, [-H3.hw, VEST.z1], [-H3.hw, H3.z1], ...apse, [H3.hw, H3.z1], [H3.hw, VEST.z1], ...vestR]), label(3, 0, -20, NUMERAL[3])],
    4: () => [poly(4, [[-H4.hw, 0.6], [-H4.hw, H4.landing], [H4.hw, H4.landing], [H4.hw, 0.6]]),
      ...Array.from({ length: 8 }, (_, k) => line(4, [-H4.stairHW, H4.foot - k * 1.8], [H4.stairHW, H4.foot - k * 1.8])),
      poly(4, [[-H4.lab.hw, H4.lab.z0], [-H4.lab.hw, H4.lab.z1], [H4.lab.hw, H4.lab.z1], [H4.lab.hw, H4.lab.z0]], 'mu-map__shape mu-map__upper'),
      poly(4, [[-H4.lab.hw, H4.lab.door.z + H4.lab.theatre.hw], [-H4.lab.hw - H4.lab.theatre.d, H4.lab.door.z + H4.lab.theatre.hw], [-H4.lab.hw - H4.lab.theatre.d, H4.lab.door.z - H4.lab.theatre.hw], [-H4.lab.hw, H4.lab.door.z - H4.lab.theatre.hw]], 'mu-map__shape mu-map__upper'), // the Auditorium
      label(4, 0, (H4.lab.z0 + H4.lab.z1) / 2, 'Lab'), label(4, -H4.lab.hw - 11, (H4.lab.z0 + H4.lab.z1) / 2, 'Upstairs', 'mu-map__note')],
    5: () => [poly(5, [[-H5.arch.w, 0.3], [-H5.arch.w, 0], [-H5.hw, 0], [-H5.hw, H5.z1], [H5.hw, H5.z1], [H5.hw, 0], [H5.arch.w, 0], [H5.arch.w, 0.3]], 'mu-map__shape mu-map__upper'),
      label(5, 0, H5.z1 / 2, NUMERAL[5])],
    6: () => [poly(6, [[-H6.stair.hw, 0.6], [-H6.stair.hw, H6.z0], [-H6.hw, H6.z0], [-H6.hw, H6.z1], [H6.hw, H6.z1], [H6.hw, H6.z0], [H6.stair.hw, H6.z0], [H6.stair.hw, 0.6]], 'mu-map__shape mu-map__lower'),
      ...Array.from({ length: 5 }, (_, k) => line(6, [-H6.stair.hw, H6.stair.z0 - k * 2.2], [H6.stair.hw, H6.stair.z0 - k * 2.2])),
      label(6, 0, (H6.z0 + H6.z1) / 2, NUMERAL[6]), label(6, H6.hw + 7, (H6.z0 + H6.z1) / 2 + 4, 'Below', 'mu-map__note')],
    7: () => [Object.assign(poly(7, [[-H7.pass.hw, 0.6], [-H7.pass.hw, H7.z0], [-H7.hw, H7.z0], [-H7.hw, H7.z1], [H7.hw, H7.z1], [H7.hw, H7.z0], [H7.pass.hw, H7.z0], [H7.pass.hw, 0.6]]), { style: 'fill: var(--wing-7)' }),
      label(7, 0, (H7.z0 + H7.z1) / 2, NUMERAL[7])],
    lobby: () => [s('circle', { cx: 0, cy: 0, r: ROT.r, class: 'mu-map__shape' })],
  };
  // Map areas in reading order: three wings, the Lab, the Workshop beside it, then the lobby.
  const regions = [
    [1, `Wing I: ${WING_NAMES[1]}`, 'w1'], [2, `Wing II: ${WING_NAMES[2]}`, 'w2'], [3, `Wing III: ${WING_NAMES[3]}`, 'w3'],
    [4, 'The Lab, up the grand stair', 'w4'], [5, 'The Workshop, through the Lab', 'w5'], [6, 'The Undercroft, down the stair', 'w6'],
    [7, 'The Menagerie, through the north-west door', 'w7'], ['lobby', 'The lobby', 'lobby'],
  ];
  const regionEls = {};
  let lastYou = '', youZone = null;
  for (const [key, name, cls] of regions) {
    const g = s('g', { class: `mu-map__area mu-map__area--${cls}`, tabindex: '0', role: 'button', 'aria-label': `Go to ${name}` });
    g.append(...shapes[key]());
    const go = () => onJump(key);
    g.addEventListener('click', go);
    g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    svg.append(g);
    regionEls[key] = g;
  }
  svg.append(s('rect', { x: -1.4, y: -1.4, width: 2.8, height: 2.8, class: 'mu-map__box' }));
  const you = s('g', { class: 'mu-map__you' });
  you.append(s('path', { d: 'M0 0 L-4.2 -9 A10 10 0 0 1 4.2 -9 Z', class: 'mu-map__cone' }), s('circle', { r: 2.3 }));
  svg.append(you);
  // Collapsible on phones (CSS shows the toggle only on narrow screens)
  const plan = h('div', { class: 'mu-map__plan', id: 'mu-map-plan' });
  plan.append(svg);
  const mapToggle = h('button', { class: 'mu-map__toggle', type: 'button', 'aria-expanded': 'false', 'aria-controls': 'mu-map-plan' }, 'Map');
  mapToggle.addEventListener('click', () => {
    const on = !mapEl.classList.contains('is-open');
    mapEl.classList.toggle('is-open', on);
    mapToggle.setAttribute('aria-expanded', String(on));
  });
  mapEl?.append(mapToggle, plan);

  /* ---------- Exhibit list (Tab cycles, Enter opens) ---------- */
  const listEl = document.querySelector('[data-hud="list"]');
  const tabs = listEl.querySelector('[data-hud="tabs"]');
  const ul = listEl.querySelector('ul');
  const here = listEl.querySelector('[data-hud="here"]');
  let zone = 'lobby';

  // The lobby lists doors; a wing lists its own rooms and a way back.
  function itemsFor(z) {
    if (z === 'lobby') {
      return [
        { key: 'blackbox', chip: '', cls: 'box', title: 'The Black Box', note: `${latchCount()} of 3 latches open` },
        { key: 'desk', chip: 'i', cls: 'desk', title: 'Visitor Desk', note: 'Sources and credits' },
        ...[1, 2, 3, 4, 5, 6, 7].map((n) => ({ key: `door-${n}`, chip: NUMERAL[n], cls: `w${n}`, title: n >= 4 ? WING_NAMES[n] : `Wing ${NUMERAL[n]}`, note: { 4: 'Up the grand stair', 5: 'Upstairs, through the Lab', 6: 'Down the stair, for experts', 7: 'Raise a creature with a brain' }[n] || WING_NAMES[n] })),
      ];
    }
    return [
      ...exhibits.filter((e) => e.wing === z).map((e) => ({ key: e.id, chip: e.id, cls: `w${z}`, title: e.title, done: isDone(e.id), escape: e.kind === 'escape' })),
      ...(z === 4 ? [{ key: 'auditorium', chip: '', cls: 'box', title: 'The Auditorium', note: 'A guided film' }] : []),
      { key: 'lobby', chip: '', cls: 'back', title: 'Back to the lobby' },
    ];
  }
  function render() {
    // The wing name is carved on the hall itself, so the list only says which wing you are in.
    here.textContent = zone === 'lobby' ? 'Lobby' : zone >= 4 ? WING_NAMES[zone] : `Wing ${NUMERAL[zone]}`; // the hall's name is on its sign; the chip row says which wing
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
  if (hint) hint.textContent = 'Click the floor to walk. Click an exhibit to open it.';
  const dismissHint = () => hint?.classList.add('is-gone');

  /* ---------- Walk pad: forward, back, turn left and right (styles: .mu-walk in museum.css) ---------- */
  const chevron = (d) => { const g = s('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true' }); g.append(s('path', { d, fill: 'none', stroke: 'currentColor', 'stroke-width': '2.2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })); return g; };
  const PAD = [
    ['l', 'Turn left', 'M10.5 3.5 L5.5 8 L10.5 12.5'],
    ['f', 'Walk forward', 'M3.5 10.5 L8 5.5 L12.5 10.5'],
    ['r', 'Turn right', 'M5.5 3.5 L10.5 8 L5.5 12.5'],
    ['b', 'Walk back', 'M3.5 5.5 L8 10.5 L12.5 5.5'],
  ];
  const walkPad = h('div', { class: 'mu-walk', role: 'group', 'aria-label': 'Walk' });
  for (const [dir, name, d] of PAD) {
    const b = h('button', { class: `mu-walk__btn mu-walk__btn--${dir}`, type: 'button', 'aria-label': name, title: name });
    b.append(chevron(d));
    const on = (e) => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); b.classList.add('is-held'); dismissHint(); onWalk?.(dir, true); };
    const off = () => { if (!b.classList.contains('is-held')) return; b.classList.remove('is-held'); onWalk?.(dir, false); };
    b.addEventListener('pointerdown', on);
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, off);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    // Keyboard (Enter or Space on the button): one short step
    b.addEventListener('click', (e) => { if (e.detail === 0) { onWalk?.(dir, true); setTimeout(() => onWalk?.(dir, false), 380); } });
    walkPad.append(b);
  }
  document.body.append(walkPad);

  /* ---------- Tour control: Prev / current stop / Next (styles: .mu-tour in museum.css) ---------- */
  const tourBtn = (dir, label) => h('button', { class: `mu-tour__btn mu-tour__btn--${dir}`, type: 'button', 'data-tour': dir },
    h('span', { class: 'mu-tour__arrow', 'aria-hidden': 'true' }),
    h('span', { class: 'mu-tour__label' }, label));
  const prevBtn = tourBtn('prev', 'Back');
  const nextBtn = tourBtn('next', 'Next');
  prevBtn.setAttribute('aria-keyshortcuts', '['); nextBtn.setAttribute('aria-keyshortcuts', ']'); // [walk] arrows walk now
  prevBtn.title = 'Back ( [ )'; nextBtn.title = 'Next ( ] )';
  const stopName = h('strong', { class: 'mu-tour__name' }, 'Entrance');
  const kicker = h('span', { class: 'mu-tour__kicker', hidden: true }, 'Near'); // only shown when off the stop
  const tour = h('nav', { class: 'mu-tour', 'aria-label': 'Guided tour' },
    prevBtn,
    h('p', { class: 'mu-tour__stop', 'aria-live': 'polite' }, kicker, stopName),
    nextBtn);
  prevBtn.addEventListener('click', () => { dismissHint(); onTour?.(-1); });
  nextBtn.addEventListener('click', () => { dismissHint(); onTour?.(1); });
  (hint || document.body.lastElementChild).insertAdjacentElement(hint ? 'beforebegin' : 'afterend', tour);
  function setTour(name, prevName, nextName, { near = false } = {}) {
    stopName.textContent = name;
    kicker.hidden = !near;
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
      // [walk] cheap enough for every few frames: skip unchanged writes, touch the area classes only on a zone change
      const tr = `translate(${x.toFixed(1)} ${z.toFixed(1)}) rotate(${(-yaw * 180 / Math.PI).toFixed(0)})`;
      if (tr !== lastYou) { lastYou = tr; you.setAttribute('transform', tr); }
      if (zone !== youZone) { youZone = zone; for (const [k, el] of Object.entries(regionEls)) el.classList.toggle('is-here', String(k) === String(zone)); }
    },
    showTip,
    dismissHint,
    setTour,
    calm: isCalm,
    showBoxCard,
    hideBoxCard,
    setPerf, // [perf]
    offerPerf, // [perf]
  };
}

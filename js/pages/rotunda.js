// The rotunda without 3D: the rank strip, the domed hero with the Black Box under the oculus beam,
// the welcome captions (museum.json intro), and a three-floor plan of every area in the 3D museum.
import { h } from '../shell.js';
import * as P from '../progress.js';
import * as A from '../achievements.js';
import { play, turnPage, settleIn, countUp, dust, sheen, EASE } from '../motion.js';

const XP_KEY = 'glassbox.classicXp'; // the XP this page showed last, so the rank bar climbs from there
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch {} return null; };

/* ---------- Rank strip: the 3D museum's level bar, plaques and doors, as a walnut bar ---------- */

export function mountRank() {
  const el = document.querySelector('[data-rank]');
  const draw = () => {
    const r = P.rank();
    const c = A.counts();
    const from = Math.min(r.xp, Number(store(XP_KEY)) || 0);
    const num = h('span', { class: 'ro-rank__xp' }, `${r.xp} XP`);
    const fill = h('span', { class: 'ro-rank__fill', style: `--p: ${r.progress}` });
    const bar = h('span', { class: 'ro-rank__bar', role: 'progressbar', 'aria-label': r.next ? `Progress to ${r.next.name}` : 'Top rank reached',
      'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(r.progress * 100) }, fill);
    el.replaceChildren(h('div', { class: 'wrap ro-rank__inner' },
      h('p', { class: 'ro-rank__me' }, h('span', { class: 'ro-rank__name' }, r.name), num, bar,
        h('span', { class: 'ro-rank__next' }, r.next ? `${r.next.xp - r.xp} XP to ${r.next.name}` : 'Top rank')),
      h('nav', { class: 'ro-rank__links', 'aria-label': 'Around the museum' },
        h('a', { href: 'plaques.html' }, `Plaques ${c.earned} of ${c.total}`),
        h('a', { href: 'auditorium.html' }, 'Auditorium'),
        h('a', { class: 'ro-rank__walk', href: 'index.html' }, 'Walk the 3D museum'))));
    // The bar fills and the number climbs from what this page last showed
    countUp(num, r.xp, { from, format: (n) => `${n} XP` });
    play(fill, [{ transform: 'scaleX(0)' }, { transform: `scaleX(${r.progress})` }], { duration: 1200, easing: EASE.settle });
    sheen(bar, 900);
    store(XP_KEY, String(r.xp));
  };
  draw();
  P.onChange(draw);
}

/* ---------- Hero: welcome captions over the rotunda ---------- */

export function mountHero(museum) {
  // shortcut: the last intro caption is written for walking in 3D; this page gets its own words for it
  const caps = (museum.intro || []).map((c) => c.title === 'Find your way'
    ? { ...c, text: 'Pick a floor on the plan below, then an area. Every room in the 3D museum is here too.' } : c);
  const card = document.querySelector('[data-caption]');
  const navEl = document.querySelector('[data-caption-nav]');
  if (!caps.length) { card.hidden = true; return; }
  let i = 0;
  const dots = caps.map((c, k) => h('button', { class: 'ro-dot', type: 'button', 'aria-label': c.title, onclick: () => go(k) }, h('span', {})));
  const fill = () => {
    const c = caps[i];
    if (c.wing) card.dataset.wing = c.wing; else card.removeAttribute('data-wing');
    card.replaceChildren(h('h2', { class: 'ro-caption__title' }, c.title), h('p', { class: 'ro-caption__text' }, c.text));
    dots.forEach((d, k) => d.setAttribute('aria-pressed', String(k === i)));
  };
  // The card slides away like a placard swapped on its stand, and the next one settles in with a sheen
  async function go(n) {
    const next = (n + caps.length) % caps.length;
    if (next === i) return;
    const dir = next > i ? 1 : -1;
    const out = await play(card, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${-28 * dir}px)` }], { duration: 180, easing: EASE.in, fill: 'forwards' });
    i = next;
    fill();
    out?.cancel();
    play(card, [{ opacity: 0, transform: `translateX(${28 * dir}px)` }, { opacity: 1, transform: 'none' }], { duration: 460, easing: EASE.settle });
    sheen(card, 120);
  }
  navEl.replaceChildren(h('div', { class: 'ro-dots', role: 'group', 'aria-label': 'Welcome cards' }, dots),
    h('button', { class: 'btn btn--small', type: 'button', onclick: () => go(i + 1) }, 'Next'));
  fill();
}

/* ---------- The rotunda stage: dome, colonnade, banners, rosette, and the beam on the Black Box ---------- */

export function mountStage() {
  const stage = document.querySelector('[data-stage]');
  const draw = () => {
    const open = P.latches();
    stage.style.setProperty('--beam', String(0.4 + open.length * 0.2)); // each open latch adds light, as in 3D
    stage.toggleAttribute('data-open', open.length === 3);
    const beam = h('button', { class: 'ro-beam', type: 'button', 'aria-label': 'The light from the oculus', onclick: (e) => {
      // The oculus secret, as in the 3D rotunda: click the beam of light
      window.dispatchEvent(new CustomEvent('glassbox:secret', { detail: { id: 'oculus' } }));
      const r = beam.getBoundingClientRect();
      dust(stage, e.detail ? e.clientX : r.x + r.width / 2, e.detail ? e.clientY : r.y + r.height / 3, { count: 24, spread: 110 });
      play(beam, [{ filter: 'brightness(1)' }, { filter: 'brightness(1.8)' }, { filter: 'brightness(1)' }], { duration: 900, easing: EASE.glide });
    } });
    const hidden = { 'aria-hidden': 'true' };
    stage.replaceChildren(...[
      h('div', { class: 'ro-dome', ...hidden }),
      h('div', { class: 'ro-inscription', ...hidden }, 'Guess, learn, try it, check'),
      h('div', { class: 'ro-columns', ...hidden }),
      [1, 2, 3].map((n) => h('span', { class: 'ro-banner', 'data-wing': n, ...hidden })),
      h('div', { class: 'ro-floor', ...hidden }),
      beam,
      h('a', { class: 'ro-box', href: '#blackbox', 'aria-label': `The Black Box: ${open.length} of 3 latches open` },
        [1, 2, 3].map((n) => h('span', { class: 'ro-box__latch', 'data-wing': n, 'data-open': open.includes(n) })),
        h('span', { class: 'ro-box__seam' })),
      [[48, 30, 0], [53, 46, 2.3], [50, 22, 4.6], [46, 52, 1.2], [55, 36, 3.5]].map(([x, y, d]) =>
        h('span', { class: 'ro-mote', style: `left: ${x}%; top: ${y}%; animation-delay: ${d}s`, ...hidden }))].flat());
  };
  draw();
  P.onChange(draw);
}

/* ---------- The plan: three floors, every area a link to its band below ---------- */

function areas(m) {
  const done = (list) => list.filter((r) => P.isDone(r.id)).length;
  const wing = (w) => ({ id: `wing-${w.n}`, floor: 'ground', n: w.n, num: w.numeral, name: w.name, note: `${P.punches(w.n).length} of 6 rooms visited` });
  const upper = (u, id, floor) => u && ({ id, floor, n: u.n, num: u.numeral, name: u.name,
    note: `${done(u.stations || u.rooms)} of ${(u.stations || u.rooms).length} visited` });
  return [
    ...m.wings.map(wing),
    { id: 'menagerie', floor: 'ground', n: 7, num: 'VII', name: 'The Menagerie', note: 'Creatures with real brains' },
    { id: 'blackbox', floor: 'ground', num: '', name: 'The Black Box', note: `${P.latches().length} of 3 latches open` },
    upper(m.lab, 'lab', 'up'), upper(m.workshop, 'workshop', 'up'),
    { id: 'auditorium', floor: 'up', num: '', icon: 'stage', name: 'The Auditorium', note: 'The Expedition, on film' },
    upper(m.undercroft, 'undercroft', 'below'),
  ].filter(Boolean);
}

const FLOORS = [['all', 'All floors', 'Every area'], ['up', 'Upstairs', 'Upstairs'], ['ground', 'Ground', 'Ground floor'], ['below', 'Below', 'Below the rotunda']];

// One area on the plan: a diamond in its wing color with its numeral, linking to its band.
const cell = (href, n, label, cx, cy, w, hgt, num, size = 14) => `<a class="ro-area" href="#${href}"${n ? ` data-wing="${n}"` : ''} aria-label="${label}">
  <polygon points="${cx},${cy - hgt / 2} ${cx + w / 2},${cy} ${cx},${cy + hgt / 2} ${cx - w / 2},${cy}"/><text x="${cx}" y="${cy + size / 3}" text-anchor="middle" font-size="${size}">${num}</text></a>`;
const plate = (y) => `<polygon class="ro-plate__floor" points="280,${y} 500,${y + 70} 280,${y + 140} 60,${y + 70}"/>`;

function planSVG(m) {
  return `<svg viewBox="0 0 560 480" role="group" aria-label="Plan of the museum on three floors">
  <g class="ro-plate" data-floor="up">${plate(10)}
    ${cell('lab', 4, `${m.lab?.name || 'The Lab'}, upstairs`, 200, 80, 110, 44, 'IV')}
    ${cell('workshop', 5, `${m.workshop?.name || 'The Workshop'}, upstairs`, 360, 80, 110, 44, 'V')}
    ${cell('auditorium', 0, 'The Auditorium, upstairs', 280, 116, 64, 24, '', 0)}
    <text class="ro-plate__name" x="40" y="34">Upstairs</text></g>
  <g class="ro-plate" data-floor="ground">${plate(170)}
    ${cell('wing-1', 1, `Wing I, ${m.wings[0].name}`, 160, 240, 100, 50, 'I')}
    ${cell('wing-2', 2, `Wing II, ${m.wings[1].name}`, 280, 198, 110, 40, 'II')}
    ${cell('wing-3', 3, `Wing III, ${m.wings[2].name}`, 400, 240, 100, 50, 'III')}
    ${cell('menagerie', 7, 'The Menagerie', 280, 285, 70, 26, 'VII', 12)}
    <a class="ro-area ro-area--box" href="#blackbox" aria-label="The Black Box, in the rotunda"><ellipse cx="280" cy="242" rx="36" ry="18"/><rect x="271" y="232" width="18" height="16"/></a>
    <text class="ro-plate__name" x="40" y="194">Ground</text></g>
  <g class="ro-plate" data-floor="below">${plate(330)}
    ${cell('undercroft', 6, `${m.undercroft?.name || 'The Undercroft'}, below`, 280, 400, 160, 64, 'VI')}
    <text class="ro-plate__name" x="40" y="354">Below</text></g>
  <path class="ro-stairs" d="M470 236 V84 M90 244 V396"/>
  <circle class="ro-here" cx="280" cy="306" r="6"/><circle class="ro-here ro-here--ring" cx="280" cy="306" r="6"/>
</svg>`;
}

export function mountPlan(museum) {
  const map = document.querySelector('[data-plan]');
  let list = document.querySelector('[data-floor-list]');
  let floor = 'all';
  const buttons = FLOORS.map(([k, label]) => h('button', { type: 'button', 'aria-pressed': String(k === floor), onclick: () => pick(k) }, label));
  const legend = () => {
    const [, , title] = FLOORS.find(([k]) => k === floor);
    return h('div', { class: 'ro-legend', 'data-floor-list': '' },
      h('h3', { class: 'ro-legend__title' }, title),
      h('ul', { class: 'ro-legend__list' }, areas(museum).filter((a) => floor === 'all' || a.floor === floor).map((a) =>
        h('li', {}, h('a', { class: 'sign ro-legend__sign', href: `#${a.id}`, 'data-wing': a.n || false },
          h('span', { class: 'sign__num' }, a.num || h('span', { class: a.icon === 'stage' ? 'ro-legend__stage' : 'ro-legend__cube', 'aria-hidden': 'true' })),
          h('span', { class: 'sign__text' }, a.name, h('small', {}, a.note)))))));
  };
  function pick(k) {
    if (k === floor) return;
    const order = FLOORS.map(([f]) => f);
    const dir = order.indexOf(k) > order.indexOf(floor) ? 1 : -1;
    floor = k;
    map.dataset.floor = k;
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(order[i] === k)));
    // The guidebook page turns to the chosen floor while the plan dims the others
    const old = list, fresh = legend();
    list = fresh;
    turnPage(old, fresh, dir, () => old.replaceWith(fresh));
  }
  map.dataset.floor = floor;
  map.replaceChildren(h('div', { class: 'ro-floors', role: 'group', 'aria-label': 'Choose a floor' }, buttons), h('div', { html: planSVG(museum) }).firstElementChild,
    h('figcaption', { class: 'ro-plan__caption' }, 'You are at the entrance. The gold stairs lead up to the Lab and down to the Undercroft.'));
  const first = legend();
  list.replaceWith(first);
  list = first;
  settleIn([...list.querySelectorAll('li')], 200);
  P.onChange(() => { const fresh = legend(); list.replaceWith(fresh); list = fresh; });
}

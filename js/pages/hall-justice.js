// Wing III without 3D, the Hall of Justice: garnet drapes part to open the hall, a gilt apse with the scales over the
// judge's bench (click the gavel for the secret), brass name plates for signs, and the Hall of Failures board.
import { h, getJSON } from '../shell.js';
import { play, EASE, turnPage, dust } from '../motion.js';
import { svg } from './halls.js';

/* ---------- Emblems: each room's 3D object, engraved in line ---------- */

const SCALES = '<path d="M32 10 V50 M22 52 H42"/><g class="beam"><path d="M14 18 H50 M14 18 L8 32 H20 Z M50 18 L44 32 H56 Z"/></g><circle class="lit" cx="32" cy="10" r="3"/>';

export const EMBLEMS = {
  // two figures with a line painted on the floor between them
  'III.1': '<circle cx="16" cy="14" r="5"/><path d="M16 19 V36 M8 26 H24 M16 36 L10 50 M16 36 L22 50"/><circle cx="48" cy="14" r="5"/><path d="M48 19 V36 M40 26 H56 M48 36 L42 50 M48 36 L54 50"/><path class="lit" d="M30 56 L34 8 L36 8 L32 56 Z"/>',
  // a glass box with a glowing core, framed works funnelling in
  'III.2': '<rect x="4" y="6" width="12" height="10"/><rect x="4" y="24" width="12" height="10"/><rect x="4" y="42" width="12" height="10"/><path d="M16 11 L32 26 M16 29 H32 M16 47 L32 34"/><rect x="34" y="18" width="26" height="24" rx="2"/><circle class="lit" cx="47" cy="30" r="6"/>',
  // a walker reading a phone, a dotted shadow behind
  'III.3': '<circle cx="38" cy="10" r="5"/><path d="M38 15 L36 34 M36 34 L30 52 M36 34 L44 52 M37 22 L46 26 L48 20"/><rect class="lit" x="46" y="15" width="6" height="8" rx="1"/><path d="M8 54 H40" stroke-dasharray="2 4"/><circle cx="16" cy="18" r="5" stroke-dasharray="2 3"/><path d="M16 23 L14 40 L8 54 M14 40 L22 54" stroke-dasharray="2 3"/>',
  // two portraits on easels with a loupe between them
  'III.4': '<rect x="4" y="8" width="20" height="24"/><circle cx="14" cy="17" r="4"/><path d="M8 30 Q14 22 20 30 M8 32 L4 56 M20 32 L24 56"/><rect x="40" y="8" width="20" height="24"/><circle cx="50" cy="17" r="4"/><path d="M44 30 Q50 22 56 30 M44 32 L40 56 M56 32 L60 56"/><circle class="lit" cx="32" cy="40" r="6"/><path d="M36 45 L40 52"/>',
  // a water drop and a glowing light bulb
  'III.5': '<path d="M16 10 Q6 28 6 38 Q6 50 16 50 Q26 50 26 38 Q26 28 16 10 Z"/><path class="lit" d="M46 8 Q34 8 34 22 Q34 30 40 36 V42 H52 V36 Q58 30 58 22 Q58 8 46 8 Z"/><path d="M40 46 H52 M42 50 H50"/>',
  // a brass easel stand with the class rules, and a small gavel
  'III.6': '<rect x="10" y="6" width="28" height="30"/><path d="M15 14 H33 M15 20 H33 M15 26 H28 M18 36 L12 58 M30 36 L36 58 M24 36 V50"/><g class="gavel"><rect class="lit" x="42" y="40" width="16" height="8" rx="2" transform="rotate(-30 50 44)"/><path d="M52 46 L58 58"/></g>',
  // the judge's bench with a gavel and rocking scales
  'III.E': '<path d="M4 34 H60 V58 H4 Z M10 40 H54 V52 H10 Z"/><g transform="translate(8 -2) scale(0.55)">' + SCALES + '</g><g class="gavel"><rect class="lit" x="40" y="20" width="16" height="7" rx="2"/><path d="M48 27 V33"/></g>',
};

/* ---------- The hero: drapes, coffers, the apse and the bench ---------- */

let parted = false, struck = false;

export function hero(hero) {
  const gavel = h('button', { class: 'js-gavel', type: 'button', 'aria-label': "The judge's gavel" },
    svg('0 0 80 50', '<rect class="head" x="6" y="6" width="36" height="16" rx="4"/><path class="band" d="M14 6 V22 M34 6 V22"/><path class="handle" d="M40 14 L76 22 L75 26 L40 18 Z"/>'));
  gavel.addEventListener('click', async () => {
    await play(gavel, [{ rotate: '0deg' }, { rotate: '-24deg', offset: 0.45 }, { rotate: '4deg', offset: 0.75 }, { rotate: '0deg' }], { duration: 520, easing: EASE.thud });
    const r = gavel.getBoundingClientRect(), host = hero.getBoundingClientRect();
    dust(hero, r.left - host.left + r.width * 0.3, r.bottom - host.top, { count: 10, spread: 30 });
    if (!struck) { struck = true; window.dispatchEvent(new CustomEvent('glassbox:secret', { detail: { id: 'gavel' } })); }
  });
  hero.prepend(h('div', { class: 'js-art', 'aria-hidden': 'true' },
    h('div', { class: 'js-coffers' }),
    h('div', { class: 'js-apse' }, h('span', { class: 'js-scales' }, svg('0 0 64 64', SCALES))),
    h('span', { class: 'js-column js-column--a' }), h('span', { class: 'js-column js-column--b' }),
    h('div', { class: 'js-floor' })));
  hero.append(h('div', { class: 'js-bench' }, gavel),
    // drawn back on the first visit to the page, then left tied at the sides
    h('div', { class: `js-drapes${parted ? ' js-drapes--still' : ''}`, 'aria-hidden': 'true' },
      h('span', { class: 'js-drape js-drape--l' }), h('span', { class: 'js-drape js-drape--r' }), h('span', { class: 'js-swag' })));
  parted = true;
}

/* ---------- The Hall of Failures: a framed board on the aisle wall, one label at a time ---------- */

let cases;

/** The board: every case as a brass label, oldest year first; picking one turns the reading label to it. */
export function failures() {
  const list = h('ol', { class: 'js-board__list' });
  const label = h('article', { class: 'js-label', 'aria-live': 'polite' });
  // kept outside the turning label, so keyboard focus stays on them as the pages turn
  const older = h('button', { class: 'btn btn--ghost', type: 'button', onclick: () => show(at - 1) }, 'Older');
  const newer = h('button', { class: 'btn btn--ghost', type: 'button', onclick: () => show(at + 1) }, 'Newer');
  let at = 0, show = () => {};
  const section = h('section', { class: 'wrap section js-failures reveal', 'aria-labelledby': 'failures-title' },
    h('h2', { class: 'subhead', id: 'failures-title' }, 'Hall of Failures'),
    h('p', { class: 'js-failures__lede' }, 'When AI got it wrong, and what it teaches.'),
    h('div', { class: 'js-board' }, list, h('div', { class: 'js-reader' }, label, h('p', { class: 'btn-row js-label__nav' }, older, newer))));
  cases ??= getJSON('data/failures.json').then((all) => all.map((f, i) => ({ ...f, i })).sort((a, b) => a.year - b.year || a.i - b.i));
  cases.then((items) => {
    const buttons = items.map((f, i) => h('button', { class: 'js-board__item', type: 'button', 'aria-pressed': String(i === 0) },
      h('span', { class: 'js-board__year' }, f.year), h('span', {}, f.title)));
    buttons.forEach((b, i) => b.addEventListener('click', () => show(i)));
    list.replaceChildren(...buttons.map((b) => h('li', {}, b)));
    const fill = (i) => {
      const f = items[i], s = f.source || {};
      label.replaceChildren(
        h('p', { class: 'js-label__year' }, `${f.year}, case ${i + 1} of ${items.length}`),
        h('h3', { class: 'js-label__title' }, f.title),
        h('p', {}, f.what),
        h('p', { class: 'js-label__lesson' }, f.lesson),
        s.url ? h('p', { class: 'js-label__source' }, h('a', { href: s.url, rel: 'noopener' }, s.title), [s.publisher, s.year].filter(Boolean).map((x) => `, ${x}`).join('')) : null);
      older.disabled = i === 0;
      newer.disabled = i === items.length - 1;
      if (document.activeElement?.disabled) (older.disabled ? newer : older).focus(); // at either end
    };
    show = (i) => {
      if (i === at || i < 0 || i >= items.length) return;
      const dir = i > at ? 1 : -1;
      buttons[at].setAttribute('aria-pressed', 'false');
      buttons[i].setAttribute('aria-pressed', 'true');
      at = i;
      buttons[i].scrollIntoView({ block: 'nearest', inline: 'nearest' });
      turnPage(label, label, dir, () => fill(i));
    };
    fill(0);
  }).catch(() => section.remove());
  return section;
}

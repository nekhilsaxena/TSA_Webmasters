// Wing II without 3D, the Grand Reading Room: a sapphire dome over galleries and shelves, a green lamp lit for each
// visited room, catalogue cards for signs, doors that turn like pages, and a rubber duck among the books.
import { h } from '../shell.js';
import { play, EASE } from '../motion.js';
import * as P from '../progress.js';
import { svg } from './halls.js';

/* ---------- Emblems: each room's 3D object, engraved in line ---------- */

export const EMBLEMS = {
  // a vise with its tools, and a glowing chip that doesn't belong
  'II.1': '<path d="M6 46 H38 M10 46 V36 H22 V46 M22 40 H34 V34 M34 30 V44 M28 30 H40"/><path d="M44 14 L52 22 M48 10 L56 18 M40 30 L50 20"/><rect class="lit" x="42" y="38" width="14" height="14" rx="1"/><path d="M46 38 V34 M52 38 V34 M46 52 V56 M52 52 V56 M42 42 H38 M42 48 H38 M56 42 H60 M56 48 H60"/>',
  // a framed slate and a big brass key tagged Answers
  'II.2': '<rect x="6" y="10" width="34" height="26" rx="2"/><path d="M12 20 L18 26 L26 16 M12 30 H30"/><circle class="lit" cx="44" cy="44" r="8"/><circle cx="44" cy="44" r="3"/><path d="M38 50 L20 58 M26 55 L28 60 M22 57 L24 61"/><path d="M50 38 L56 28 H62 V36 Z"/>',
  // a stack of books with a ribbon bookmark
  'II.3': '<rect x="8" y="42" width="46" height="10" rx="1"/><rect x="12" y="32" width="40" height="10" rx="1"/><rect x="6" y="22" width="44" height="10" rx="1"/><path d="M12 42 V52 M16 32 V42 M10 22 V32"/><path class="lit" d="M38 22 V8 L42 12 L46 8 V22"/>',
  // notes becoming a quiz card
  'II.4': '<path d="M6 10 H28 V52 H6 Z M10 18 H24 M10 26 H24 M10 34 H20 M10 42 H22"/><path d="M30 31 H38 M35 27 L39 31 L35 35"/><rect x="40" y="16" width="20" height="30" rx="2"/><circle class="lit" cx="50" cy="26" r="5"/><path d="M47 26 L49 28 L53 24 M44 36 H56 M44 41 H52"/>',
  // a water ripple and a tiny laptop, its screen lit
  'II.5': '<ellipse cx="20" cy="46" rx="16" ry="5"/><ellipse cx="20" cy="46" rx="9" ry="2.6"/><circle class="dot" cx="20" cy="34" r="2"/><path d="M34 44 H62 L58 50 H38 Z"/><rect x="38" y="24" width="20" height="18" rx="1"/><rect class="lit" x="41" y="27" width="14" height="12"/>',
  // a toolbox, the lid tipped open and the tray lifted out
  'II.6': '<rect x="6" y="34" width="40" height="20" rx="2"/><path d="M6 34 L12 22 H40 L46 34 M18 34 V28 H34 V34"/><rect class="lit" x="38" y="12" width="20" height="8" rx="1"/><path d="M42 20 V24 M54 20 V24 M44 12 V8 H52 V12"/>',
  // a glass-fronted cabinet of tool emblems
  'II.T': '<rect x="10" y="6" width="44" height="52" rx="2"/><path d="M32 6 V58 M10 32 H54"/><circle class="lit" cx="21" cy="19" r="4"/><rect class="lit" x="39" y="15" width="8" height="8"/><path class="lit" d="M17 49 L21 40 L25 49 Z"/><circle class="lit" cx="43" cy="45" r="4"/>',
  // the rare-books cage with a combination padlock, its dial ready to spin
  'II.E': '<path d="M6 10 H44 V54 H6 Z M14 10 V54 M22 10 V54 M30 10 V54 M38 10 V54"/><path d="M44 30 Q44 20 52 20 Q60 20 60 30"/><rect class="lit" x="42" y="30" width="20" height="20" rx="3"/><g class="wheel"><circle cx="52" cy="40" r="5"/><path d="M52 35 V37"/></g>',
};


/* ---------- The hero: dome, galleries, shelves and lamps ---------- */

const SPINES = ['--wing-2', '--walnut-lift', '--wing-1', '--wing-3', '--gold-ink', '--walnut', '--marble-deep', '--wing-2'];
const rand = (k) => { const x = Math.sin(k * 12.9898) * 43758.5453; return x - Math.floor(x); };

/** A row of book spines: steady widths, heights and colors from a seed, so a redraw keeps the same shelf. */
const spines = (count, seed) => Array.from({ length: count }, (_, i) => {
  const r = rand(seed + i);
  return h('span', { class: 'rd-spine', style: `--h: ${72 + Math.round(r * 28)}%; --w: ${0.8 + rand(seed + i + 0.5) * 0.8}rem; --c: var(${SPINES[Math.floor(r * SPINES.length)]})${r > 0.93 ? '; --lean: 8deg' : ''}` });
});

let ducked = false;
const lamp = () => svg('0 0 40 40', '<path class="shade" d="M6 18 Q8 6 20 6 Q32 6 34 18 Z"/><path class="brass" d="M19 18 H21 V34 H19 Z M10 34 H30 V37 H10 Z"/>');

export function hero(hero) {
  const lit = P.punches(2).length;
  const duck = h('button', { class: 'rd-duck', type: 'button', 'aria-label': 'A rubber duck among the books' },
    svg('0 0 40 36', '<path class="body" d="M6 22 Q6 34 20 34 Q34 34 34 24 Q34 18 28 18 Q30 6 20 6 Q11 6 13 16 Q6 14 6 22 Z"/><path class="beak" d="M12 12 Q4 12 4 15 Q8 17 13 15 Z"/><circle class="eye" cx="17" cy="11" r="1.6"/><path class="wing" d="M18 24 Q24 30 30 23"/>'));
  duck.addEventListener('click', () => {
    play(duck, [{ scale: '1 1' }, { scale: '1.15 0.8' }, { scale: '0.92 1.1' }, { scale: '1 1' }], { duration: 500, easing: EASE.thud });
    if (!ducked) { ducked = true; window.dispatchEvent(new CustomEvent('glassbox:secret', { detail: { id: 'hidden-duck' } })); }
  });
  const shelf = spines(64, 7);
  shelf.splice(40, 0, duck);  // tucked in two-thirds along, between the spines
  hero.prepend(h('div', { class: 'rd-art', 'aria-hidden': 'true' },
    h('div', { class: 'rd-dome' }, h('span', { class: 'rd-lantern' })),
    h('div', { class: 'rd-gallery' }, h('div', { class: 'rd-row' }, spines(36, 91))),
    h('div', { class: 'rd-lamps' }, Array.from({ length: 6 }, (_, i) =>
      h('span', { class: 'rd-lamp', 'data-lit': String(i < lit), style: `--i: ${i}` }, lamp())))));
  hero.append(h('div', { class: 'rd-shelf' }, h('div', { class: 'rd-row' }, shelf)));
}

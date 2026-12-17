// The themed halls without 3D: each wing page (and its lobby band) dressed like its hall in the 3D museum.
// Wing I, the Hall of Machines: a glass barrel roof on iron ribs, brass pipes, a great gear that turns with
// the page (click it three times for the secret), iron plates for signs and a vault door at the end.
// Wing II, the Grand Reading Room: a sapphire dome over galleries and shelves, a green lamp lit for each
// visited room, catalogue cards for signs, doors that turn like pages, and a rubber duck among the books.
import { h, isCalm } from '../shell.js';
import { play, EASE } from '../motion.js';
import * as P from '../progress.js';

export const HALL = { 1: 'machines', 2: 'reading' };

const svg = (viewBox, body, cls = '') => h('span', { class: `hall-emblem ${cls}`, 'aria-hidden': 'true',
  html: `<svg viewBox="${viewBox}" focusable="false">${body}</svg>` });

/** A gear outline with a hole, as an SVG path: n teeth between radii r0 and r1. */
function gearPath(c, r1, r0, n, hole) {
  const pts = [];
  for (let i = 0; i < n * 4; i++) {
    const a = (Math.PI * 2 * i) / (n * 4);
    const r = i % 4 === 1 || i % 4 === 2 ? r1 : r0;
    pts.push(`${(c + r * Math.cos(a)).toFixed(1)},${(c + r * Math.sin(a)).toFixed(1)}`);
  }
  return `M${pts.join(' L')} Z M${c + hole},${c} A${hole},${hole} 0 1 0 ${c - hole},${c} A${hole},${hole} 0 1 0 ${c + hole},${c} Z`;
}

/* ---------- Emblems: each room's 3D object, engraved in line ---------- */

const EMBLEMS = {
  // a phone on its stand, screen lit, beside a plain chrome toaster
  'I.1': '<rect x="8" y="8" width="18" height="32" rx="3"/><rect class="lit" x="11" y="12" width="12" height="22" rx="1"/><path d="M12 40 L8 50 H26 L22 40"/><rect x="32" y="26" width="26" height="22" rx="5"/><path d="M38 26 V22 M48 26 V22 M38 34 H52"/>',
  // a board of tiles with a repeating pattern to find
  'I.2': '<rect x="8" y="8" width="48" height="48" rx="2"/>' + [0, 1, 2, 3].flatMap((i) => [0, 1, 2, 3].map((j) =>
    `<rect ${(i + j) % 3 === 0 ? 'class="lit" ' : ''}x="${12 + i * 11}" y="${12 + j * 11}" width="8" height="8"/>`)).join(''),
  // inputs meeting in one glowing node
  'I.3': '<circle cx="10" cy="14" r="4"/><circle cx="10" cy="32" r="4"/><circle cx="10" cy="50" r="4"/><path d="M14 14 L36 30 M14 32 H35 M14 50 L36 34 M52 32 H60"/><circle class="lit" cx="44" cy="32" r="8"/>',
  // a letter-tile rack and a pair of dice
  'I.4': '<path d="M4 42 H40 L36 50 H8 Z"/><rect x="8" y="30" width="9" height="11"/><rect x="18" y="30" width="9" height="11"/><rect x="28" y="30" width="9" height="11"/><rect x="44" y="20" width="14" height="14" rx="2"/><circle class="dot" cx="48" cy="24" r="1.6"/><circle class="dot" cx="54" cy="30" r="1.6"/><rect x="46" y="38" width="12" height="12" rx="2"/><circle class="dot" cx="52" cy="44" r="1.6"/>',
  // a torn painting on an easel, its missing corner filled by a glowing grid
  'I.5': '<path d="M20 56 L28 14 M44 56 L36 14 M32 14 V8"/><path d="M12 14 H44 L52 22 V46 H12 Z"/><path class="lit" d="M44 14 L52 22 H44 Z"/><path d="M14 40 L24 30 L32 38 L40 28 L50 40"/>',
  // a trophy with a gramophone horn rising from the cup
  'I.6': '<path d="M22 52 H42 M26 52 V46 H38 V52 M32 46 V38 M20 18 H44 L40 34 Q32 40 24 34 Z M20 22 Q12 22 14 30 Q16 34 22 32 M44 22 Q52 22 50 30 Q48 34 42 32"/><path class="lit" d="M32 18 L44 4 Q54 2 56 10 Z"/>',
  // the server vault door: a wheel on a round door, status lights beside it
  'I.E': '<circle cx="28" cy="32" r="22"/><circle cx="28" cy="32" r="16"/><g class="wheel"><circle cx="28" cy="32" r="5"/><path d="M28 18 V46 M14 32 H42 M18 22 L38 42 M38 22 L18 42"/></g><rect x="54" y="12" width="6" height="40" rx="2"/><circle class="lit blink" cx="57" cy="18" r="1.8"/><circle class="lit blink" cx="57" cy="26" r="1.8"/><circle class="lit" cx="57" cy="34" r="1.8"/>',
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

/** The engraved emblem for a room id, or null when its hall has none. */
export function emblem(id) {
  return EMBLEMS[id] ? svg('0 0 64 64', EMBLEMS[id]) : null;
}

/* ---------- The hero: roof, iron columns, pipes and the great gear ---------- */

let notch = 0, clicks = 0, turning = false; // kept across redraws: the page redraws on every saved change

export function dressHero(hero, n) {
  if (!HALL[n]) return;
  hero.dataset.hall = HALL[n];
  (HALL[n] === 'machines' ? machinesHero : readingHero)(hero);
}

function machinesHero(hero) {
  hero.style.setProperty('--notch', `${notch}deg`);
  const big = h('button', { class: 'mx-gear', type: 'button', 'aria-label': 'The great gear' },
    svg('0 0 300 300', `<path d="${gearPath(150, 146, 124, 26, 22)}" fill-rule="evenodd"/><circle class="ring" cx="150" cy="150" r="86"/><circle class="ring" cx="150" cy="150" r="40"/>`));
  big.addEventListener('click', () => {
    // A notch each click, as in the 3D hall; the third one finds the secret
    notch -= 360 / 26;
    hero.style.setProperty('--notch', `${notch}deg`);
    play(big, [{ scale: '1' }, { scale: '1.04' }, { scale: '1' }], { duration: 450, easing: EASE.thud });
    clicks++;
    if (clicks === 3) window.dispatchEvent(new CustomEvent('glassbox:secret', { detail: { id: 'big-gear' } }));
  });
  const art = h('div', { class: 'mx-art', 'aria-hidden': 'true' },
    h('div', { class: 'mx-roof' }), h('span', { class: 'mx-column mx-column--a' }), h('span', { class: 'mx-column mx-column--b' }),
    h('div', { class: 'mx-pipes' }, [10, 34, 62, 86].map((x) => h('span', { class: 'mx-valve', style: `left: ${x}%` },
      svg('0 0 40 40', `<path d="${gearPath(20, 18, 14, 8, 5)}" fill-rule="evenodd"/>`)))),
    h('span', { class: 'mx-gear mx-gear--small' }, svg('0 0 120 120', `<path d="${gearPath(60, 56, 46, 10, 14)}" fill-rule="evenodd"/>`)));
  hero.prepend(art);
  hero.append(big);

  // The gears turn with the page, a few degrees per screen scrolled
  if (turning || isCalm()) return;
  turning = true;
  let queued = false;
  const turn = () => { queued = false; document.body.style.setProperty('--turn', `${(scrollY * 0.12).toFixed(1)}deg`); };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(turn); } }, { passive: true });
}

/* ---------- The Grand Reading Room: dome, galleries, shelves and lamps ---------- */

const SPINES = ['--wing-2', '--walnut-lift', '--wing-1', '--wing-3', '--gold-ink', '--walnut', '--marble-deep', '--wing-2'];
const rand = (k) => { const x = Math.sin(k * 12.9898) * 43758.5453; return x - Math.floor(x); };

/** A row of book spines: steady widths, heights and colors from a seed, so a redraw keeps the same shelf. */
const spines = (count, seed) => Array.from({ length: count }, (_, i) => {
  const r = rand(seed + i);
  return h('span', { class: 'rd-spine', style: `--h: ${72 + Math.round(r * 28)}%; --w: ${0.8 + rand(seed + i + 0.5) * 0.8}rem; --c: var(${SPINES[Math.floor(r * SPINES.length)]})${r > 0.93 ? '; --lean: 8deg' : ''}` });
});

let ducked = false;
const lamp = () => svg('0 0 40 40', '<path class="shade" d="M6 18 Q8 6 20 6 Q32 6 34 18 Z"/><path class="brass" d="M19 18 H21 V34 H19 Z M10 34 H30 V37 H10 Z"/>');

function readingHero(hero) {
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

/* ---------- Leaving through a door: each hall's door moves before its room opens ---------- */

/** Run a door's motion on a plain click, then follow its link (modified clicks and calm go straight there). */
function leaveBy(link, motion) {
  link.addEventListener('click', async (e) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || isCalm()) return;
    e.preventDefault();
    await motion();
    location.href = link.href;
  });
}

/** Wire every door on the wing page: the escape door's wheel or dial spins and it sinks; Reading Room doors turn like a page. */
export function dressDoors(scope, n) {
  if (!HALL[n]) return;
  const vault = scope.querySelector('.wing-room--escape .wing-room__door');
  if (vault) leaveBy(vault, () => Promise.all([
    play(vault.querySelector('.wheel'), [{ rotate: '0deg' }, { rotate: '-200deg' }], { duration: 650, easing: EASE.unfold, fill: 'forwards' }),
    play(vault, [{ transform: 'none', filter: 'none' }, { transform: 'translateY(6px) scale(0.99)', filter: 'brightness(0.7)' }], { duration: 650, delay: 150, easing: EASE.in, fill: 'forwards' }),
  ]));
  if (HALL[n] !== 'reading') return;
  for (const door of scope.querySelectorAll('.wing-room:not(.wing-room--escape) .wing-room__door')) {
    leaveBy(door, () => play(door, [
      { transform: 'perspective(1200px) rotateY(0deg)', transformOrigin: 'left center' },
      { transform: 'perspective(1200px) rotateY(-75deg)', transformOrigin: 'left center', opacity: 0.4 },
    ], { duration: 520, easing: EASE.in, fill: 'forwards' }));
  }
}

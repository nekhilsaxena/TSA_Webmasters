// The Workshop without 3D: copper coffers round a long skylight, copper pendant lamps, a marble-topped bench, and a
// pegboard painted with the outline of a tool for each room: finish the room and its gilt tool hangs in its place.
// Rooms are blueprints in gilt frames that draw themselves in white line, and signs are brass tags.
import { h } from '../shell.js';
import { play, EASE } from '../motion.js';
import * as P from '../progress.js';
import { svg } from './halls.js';

// Every shape draws on a unit path, so the blueprint lines can draw in at one speed whatever their length
const lines = (body) => body.replace(/<(path|rect|circle|ellipse)\b/g, '<$1 pathLength="1"');

/* ---------- Emblems: each room's 3D object, drawn as a blueprint ---------- */

export const EMBLEMS = Object.fromEntries(Object.entries({
  // an inkwell, a quill and brass calipers
  'W.1': '<path d="M6 44 H26 V56 H6 Z M10 44 V38 H22 V44"/><path class="lit" d="M16 38 Q22 16 40 6 Q34 22 18 36 Z"/><path d="M36 58 L46 22 L56 58 M41 40 H51 M46 22 V16"/>',
  // a stack of books with a glowing magnifier
  'W.2': '<rect x="4" y="44" width="36" height="10" rx="1"/><rect x="8" y="34" width="32" height="10" rx="1"/><rect x="4" y="24" width="30" height="10" rx="1"/><circle class="lit" cx="46" cy="20" r="10"/><path d="M53 27 L60 36"/>',
  // a brass head with a speech grille, its rulebook open
  'W.3': '<path d="M8 50 V24 Q8 8 24 8 Q40 8 40 24 V50 Z"/><circle class="lit" cx="18" cy="24" r="3"/><circle class="lit" cx="30" cy="24" r="3"/><path d="M16 34 H32 M16 38 H32 M16 42 H32"/><path d="M38 56 L48 50 L58 56 V44 L48 38 L38 44 Z M48 38 V50"/>',
  // a hopper dropping beads into a measuring jar
  'W.4': '<path d="M8 6 H40 L28 22 H20 Z M24 22 V26"/><circle class="lit" cx="24" cy="32" r="2.5"/><circle class="lit" cx="22" cy="40" r="2.5"/><path d="M12 30 V56 H36 V30 M12 38 H16 M12 46 H16"/><circle class="lit" cx="20" cy="52" r="2.5"/><circle class="lit" cx="28" cy="52" r="2.5"/><circle class="lit" cx="24" cy="47" r="2.5"/>',
  // test tubes in a rack, each with a tag
  'W.5': '<path d="M4 40 H60 M4 48 H60 M8 48 V58 M56 48 V58"/><path d="M14 10 V44 Q14 50 18 50 Q22 50 22 44 V10 M30 10 V44 Q30 50 34 50 Q38 50 38 44 V10 M46 10 V44 Q46 50 50 50 Q54 50 54 44 V10"/><path class="lit" d="M14 32 H22 V44 Q22 50 18 50 Q14 50 14 44 Z M46 26 H54 V44 Q54 50 50 50 Q46 50 46 44 Z"/><path d="M22 14 L27 18 L25 22"/>',
  // a ship in a bottle on a sea of copper glass
  'W.6': '<path d="M10 22 H48 Q58 22 58 36 Q58 50 48 50 H10 Q4 50 4 36 Q4 22 10 22 Z M58 32 H62 V40 H58"/><path class="lit" d="M14 44 Q30 40 50 44 L46 48 H18 Z"/><path d="M30 42 V26 M30 28 L42 38 H30 M30 30 L20 38 H30"/>',
}).map(([id, body]) => [id, lines(body)]));

/* ---------- The hero: coffers, lamps, the bench and the pegboard ---------- */

// The six tools of the shadow board, one per room, each drawn in a 40 by 90 cell hanging from its peg
const TOOLS = [
  '<path d="M17 20 H23 V86 H17 Z"/><path d="M6 10 H34 V22 H6 Z M34 12 L38 16 L34 20"/>',                       // hammer
  '<path d="M12 10 H30 V30 H12 Z M15 16 H27"/><path d="M14 30 H28 L24 86 H18 Z"/><path d="M18 40 L21 42 M18 50 L22 52 M18 60 L22 62 M19 70 L22 72"/>', // saw
  '<circle cx="20" cy="12" r="5"/><path d="M17 16 L8 84 M23 16 L32 84 M12 50 Q20 46 28 50"/>',                    // dividers
  '<path d="M6 10 V86 H34 Z"/><path d="M12 40 V78 H26 Z"/>',                                                        // set square
  '<path d="M16 26 H24 V86 H16 Z"/><path d="M10 6 Q8 22 20 26 Q32 22 30 6 L25 6 V16 H15 V6 Z"/>',                // wrench
  '<path d="M13 8 H27 V40 H13 Z M16 14 V34 M20 14 V34 M24 14 V34"/><path d="M18 40 H22 V80 L20 86 L18 80 Z"/>',  // screwdriver
];

let hung = null; // how many tools were on the rack when the page last drew
let tight = false; // the loose screw, once turned home, stays home while the page is open

export function hero(hero) {
  const rooms = ['W.1', 'W.2', 'W.3', 'W.4', 'W.5', 'W.6'];
  const done = rooms.map((id) => P.isDone(id));
  const board = h('div', { class: 'wk-board' }, TOOLS.map((tool, i) =>
    h('span', { class: 'wk-tool', 'data-hung': String(done[i]), style: `--i: ${i}` },
      svg('0 0 40 90', `<g class="shadow">${tool}</g><g class="gilt">${tool}</g>`))));
  hero.prepend(h('div', { class: 'wk-art', 'aria-hidden': 'true' },
    h('div', { class: 'wk-coffers' }),
    [18, 50, 82].map((x, i) => h('span', { class: 'wk-lamp', style: `left: ${x}%; --i: ${i}` })),
    h('div', { class: 'wk-bench' })));
  // One screw in the frame sits proud and crooked: turn it home to find a secret
  const screw = h('button', { class: `wk-screw${tight ? ' wk-screw--tight' : ''}`, type: 'button', 'aria-label': 'A loose screw in the frame' },
    svg('0 0 20 20', '<circle cx="10" cy="10" r="8.5"/><path d="M4.5 10 H15.5"/>'));
  screw.addEventListener('click', () => {
    if (tight) return;
    tight = true;
    screw.classList.add('wk-screw--tight');
    play(screw.firstChild, [{ rotate: '0deg', scale: 1.15 }, { rotate: '-320deg', scale: 1 }], { duration: 700, easing: EASE.thud });
    window.dispatchEvent(new CustomEvent('glassbox:secret', { detail: { id: 'loose-screw' } }));
  });
  board.setAttribute('aria-hidden', 'true');
  hero.append(h('div', { class: 'wk-rack' }, board, screw));
  // Tools hung since the last drawing (all of them on arrival) drop onto their pegs one after another
  const before = hung ?? 0;
  hung = done.filter(Boolean).length;
  [...board.children].filter((el, i) => done[i]).slice(before).forEach((el, k) => play(el.querySelector('.gilt'),
    [{ transform: 'translateY(-14px)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }],
    { duration: 520, delay: 300 + k * 140, easing: EASE.thud, fill: 'backwards' }));
}

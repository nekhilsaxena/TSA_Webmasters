// The Lab without 3D: a grand marble stair climbs, a step at a time, to the round window at its head (click it for
// the secret), under a skylight where an orrery turns. Stations stand in glass cabinets over amethyst panels, the
// floor plan's heading is chalk on a blackboard, and two arches at the end lead to the Workshop and the Auditorium.
import { h } from '../shell.js';
import { play, EASE } from '../motion.js';
import { svg } from './halls.js';

/* ---------- Emblems: each station's 3D object, engraved in line ---------- */

export const EMBLEMS = {
  // a bellows camera on a tripod
  'L.1': '<rect x="6" y="12" width="14" height="22" rx="1"/><path d="M20 14 L24 18 L28 14 L32 18 L36 14 L40 18 V30 L36 34 L32 30 L28 34 L24 30 L20 34"/><circle class="lit" cx="48" cy="23" r="7"/><path d="M40 18 L44 18 M40 30 L44 30 M26 34 L18 58 M28 34 V58 M30 34 L38 58"/>',
  // a balance with a pile of cat weights on one pan
  'L.2': '<path d="M32 8 V54 M22 56 H42 M10 24 L54 12"/><path d="M10 24 L4 40 H18 Z M54 12 L48 28 H60 Z"/><path class="lit" d="M5 38 L7 32 L9 35 L11 35 L13 32 L15 38 Z M7 32 L7 28 L9 30 L11 30 L13 28 L13 32"/>',
  // a typewriter, its paper printed with glowing words
  'L.3': '<path d="M14 6 H50 V30 H14 Z"/><path class="lit" d="M19 13 H40 M19 19 H45 M19 25 H34"/><path d="M8 30 H56 L60 48 H4 Z M10 54 H54 M14 38 H18 M22 38 H26 M30 38 H34 M38 38 H42 M46 38 H50 M18 43 H46"/>',
  // a neuron box with a bias knob and a glowing bulb
  'L.4': '<rect x="6" y="26" width="34" height="26" rx="2"/><circle cx="18" cy="39" r="6"/><path d="M18 39 L21 35 M30 33 H36 M30 39 H36 M30 45 H36 M40 39 H46"/><path class="lit" d="M52 26 Q44 26 44 34 Q44 39 48 42 V46 H56 V42 Q60 39 60 34 Q60 26 52 26 Z"/><path d="M48 50 H56"/>',
  // film reels, and a beam of light lifting a column of cards
  'L.5': '<circle cx="14" cy="16" r="9"/><circle cx="14" cy="16" r="2"/><circle cx="14" cy="38" r="9"/><circle cx="14" cy="38" r="2"/><path class="lit" d="M24 28 L48 12 V56 Z"/><rect x="44" y="14" width="14" height="9" rx="1"/><rect x="44" y="27" width="14" height="9" rx="1"/><rect x="44" y="40" width="14" height="9" rx="1"/>',
};

/* ---------- The hero: skylight, orrery and the grand stair ---------- */

const STEPS = 12;
let climbed = false, looked = false;

/** The stair, its gilt balustrade, the newel lamps and the round window at its head, in one drawing. */
function stairArt() {
  const steps = Array.from({ length: STEPS }, (_, i) => {
    const x = 30 + i * 22, y = 276 - i * 16;
    return `<g class="step" style="--i: ${i}"><rect class="tread" x="${x}" y="${y}" width="${400 - x}" height="${300 - y}"/><path class="nose" d="M${x} ${y} H${x + 22}"/><path class="baluster" d="M${x + 11} ${y} V${y - 38}"/></g>`;
  }).join('');
  const top = { x: 30 + (STEPS - 1) * 22, y: 276 - (STEPS - 1) * 16 };
  const spokes = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    return `M340 52 L${(340 + Math.cos(a) * 30).toFixed(1)} ${(52 + Math.sin(a) * 30).toFixed(1)}`;
  }).join(' ');
  return `${steps}
    <path class="rail" d="M30 ${276 - 38} L${top.x + 22} ${top.y - 38}" pathLength="1"/>
    <path class="newel" d="M24 280 V226 H36 V280 Z M${top.x + 22} ${top.y} V${top.y - 50} H${top.x + 34} V${top.y} Z"/>
    <circle class="lamp" cx="30" cy="218" r="7"/><circle class="lamp" cx="${top.x + 28}" cy="${top.y - 58}" r="7"/>
    <g class="window"><circle class="glass" cx="340" cy="52" r="32"/><path class="tracery" d="${spokes}"/><circle class="tracery" cx="340" cy="52" r="10"/><circle class="frame" cx="340" cy="52" r="34"/></g>`;
}

export function hero(hero) {
  const art = h('div', { class: `lb-art${climbed ? ' lb-art--still' : ''}`, 'aria-hidden': 'true' },
    h('div', { class: 'lb-skylight' }),
    h('div', { class: 'lb-orrery' }, svg('0 0 120 140',
      '<path class="rod" d="M60 0 V48"/><circle class="ring" cx="60" cy="80" r="22"/><circle class="ring" cx="60" cy="80" r="38"/><circle class="ring" cx="60" cy="80" r="56"/>'
      + '<circle class="sun" cx="60" cy="80" r="9"/>'
      + '<g class="orbit o1"><circle class="planet" cx="82" cy="80" r="4"/></g><g class="orbit o2"><circle class="planet" cx="22" cy="80" r="6"/></g><g class="orbit o3"><circle class="planet" cx="60" cy="136" r="5"/><circle class="moon" cx="60" cy="126" r="2"/></g>')));
  const stair = h('div', { class: 'lb-stair' }, svg('0 0 400 300', stairArt()));
  const win = h('button', { class: 'lb-window', type: 'button', 'aria-label': 'The round window at the top of the stair' });
  win.addEventListener('click', () => {
    stair.classList.add('lb-stair--lit');
    play(stair.querySelector('.window'), [{ filter: 'brightness(1)' }, { filter: 'brightness(1.6)' }, { filter: 'brightness(1.2)' }], { duration: 900, easing: EASE.settle });
    if (!looked) { looked = true; window.dispatchEvent(new CustomEvent('glassbox:secret', { detail: { id: 'lab-window' } })); }
  });
  stair.append(win);
  if (looked) stair.classList.add('lb-stair--lit');
  hero.prepend(art);
  hero.append(stair);
  climbed = true;
}

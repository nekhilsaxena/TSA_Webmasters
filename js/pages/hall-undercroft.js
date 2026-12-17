// The Undercroft without 3D: a dig below the rotunda. Wavy bands of rock and earth slide into place and then sink at
// their own speeds as the page scrolls, twenty worn steps with brass nosings go down between timber shoring under
// flickering miner's lanterns, signs are carved gold on walnut, and each station is a pit strung with a survey grid.
import { h, isCalm } from '../shell.js';
import { dust } from '../motion.js';
import { svg } from './halls.js';

/* ---------- Emblems: each station's 3D object, engraved in line ---------- */

const spiral = Array.from({ length: 14 }, (_, i) => {
  const a = i * 0.75, r = 4 + i * 1.7, odd = i % 2;
  return `<circle class="${odd ? 'lit' : 'dot'}" cx="${(32 + Math.cos(a + odd * Math.PI) * r).toFixed(1)}" cy="${(32 + Math.sin(a + odd * Math.PI) * r).toFixed(1)}" r="2.2"/>`;
}).join('');

export const EMBLEMS = {
  // a spiral of points split by a glowing boundary
  'U.1': spiral + '<path class="edge" d="M6 50 Q22 20 32 32 Q42 44 58 14"/>',
  // a drawing passing through stacked filter plates
  'U.2': '<path d="M4 20 H18 V44 H4 Z M7 38 L11 26 L15 38"/><path d="M24 16 L34 12 V48 L24 52 Z M36 18 L46 14 V46 L36 50 Z"/><rect class="lit" x="50" y="26" width="10" height="10"/><path d="M18 32 H24 M46 31 H50"/>',
  // brass rods from one word to the others, thicker for more weight
  'U.3': '<rect class="lit" x="4" y="28" width="14" height="8" rx="1"/><rect x="44" y="8" width="16" height="8" rx="1"/><rect x="44" y="28" width="16" height="8" rx="1"/><rect x="44" y="48" width="16" height="8" rx="1"/><path d="M18 32 L44 12" stroke-width="1"/><path d="M18 32 H44" stroke-width="5"/><path d="M18 32 L44 52" stroke-width="2.4"/>',
  // a loop of brass stations with a gate before shipping
  'U.4': '<circle cx="28" cy="32" r="18"/><circle class="lit" cx="28" cy="14" r="4"/><circle class="lit" cx="46" cy="32" r="4"/><circle class="lit" cx="28" cy="50" r="4"/><circle class="lit" cx="10" cy="32" r="4"/><path d="M46 32 H54 M54 24 V40 M60 32 H64 M58 28 L62 32 L58 36"/>',
};

/* ---------- The hero: strata, the stair down and the lanterns ---------- */

// The bands of rock from the top down: where each starts (in % of the hero) and its color, all from tokens
const BANDS = [
  [8, 'color-mix(in srgb, var(--walnut-lift) 60%, var(--walnut-deep))'],
  [26, 'color-mix(in srgb, var(--walnut-lift) 75%, var(--marble-deep))'],
  [40, 'color-mix(in srgb, var(--wing) 50%, var(--walnut-deep))'], // a turquoise vein
  [48, 'var(--walnut)'],
  [64, 'color-mix(in srgb, var(--marble-deep) 30%, var(--walnut))'],
  [80, 'var(--walnut-deep)'],
];

/** A wavy top edge for a band, as a clip-path polygon: a few slow waves, each band shifted so no two line up. */
function wave(i) {
  const pts = [];
  for (let x = 0; x <= 100; x += 4) pts.push(`${x}% ${(3 + 3 * Math.sin(x / 9 + i * 1.7) + 1.5 * Math.sin(x / 3.7 + i)).toFixed(2)}%`);
  return `polygon(${pts.join(', ')}, 100% 100%, 0 100%)`;
}

/** Twenty worn steps down between timber posts, a lintel overhead and a lantern on each post. */
function passage() {
  const steps = Array.from({ length: 20 }, (_, i) => {
    const x = 46 + i * 11, y = 70 + i * 9;
    return `<g class="step" style="--i: ${i}"><rect class="tread" x="${x}" y="${y}" width="11" height="${260 - y}"/><path class="nosing" d="M${x} ${y} H${x + 11}"/></g>`;
  }).join('');
  return `<rect class="cut" x="34" y="40" width="232" height="220"/>${steps}<rect class="dark" x="34" y="40" width="232" height="220"/>
    <path class="timber" d="M22 30 H278 V46 H22 Z M22 46 H38 V260 H22 Z M262 46 H278 V260 H262 Z"/>
    <path class="bracket" d="M38 96 H50 V104 M262 96 H250 V104"/>
    <g class="lantern l1"><rect x="44" y="104" width="12" height="16" rx="2"/><circle class="flame" cx="50" cy="112" r="3.5"/></g>
    <g class="lantern l2"><rect x="244" y="104" width="12" height="16" rx="2"/><circle class="flame" cx="250" cy="112" r="3.5"/></g>`;
}

let sinking = false, arrived = false, found = false;

export function hero(hero) {
  hero.prepend(h('div', { class: `uc-art${arrived ? ' uc-art--still' : ''}`, 'aria-hidden': 'true' },
    h('div', { class: 'uc-roof' }),
    BANDS.map(([top, color], i) => h('span', { class: 'uc-band', style: `top: ${top}%; --c: ${color}; --i: ${i}; clip-path: ${wave(i)}` }))));
  hero.append(h('div', { class: `uc-passage${arrived ? ' uc-passage--still' : ''}`, 'aria-hidden': 'true' }, svg('0 0 300 260', passage())));
  // An ammonite in the deepest band of rock, sinking with it: tap it and it shows gold
  const fossil = h('button', { class: `uc-fossil${found ? ' uc-fossil--found' : ''}`, type: 'button', 'aria-label': 'A curl in the rock' },
    svg('0 0 40 40', '<path d="M20 20a2.5 2.5 0 1 1 2.5 2.5A5 5 0 1 1 15 17.5 8 8 0 1 1 27.5 26 12 12 0 1 1 12 9"/><path class="ribs" d="M27 12 L31 9 M31 20 L36 20 M27 29 L30 33 M17 32 L16 37 M8 24 L3 26"/>'));
  fossil.addEventListener('click', () => {
    if (found) return;
    found = true;
    fossil.classList.add('uc-fossil--found');
    const r = fossil.getBoundingClientRect();
    dust(hero, r.left + r.width / 2, r.top + r.height / 2, { count: 16, spread: 50 });
    window.dispatchEvent(new CustomEvent('glassbox:secret', { detail: { id: 'fossil' } }));
  });
  hero.append(fossil);
  arrived = true;
  // The bands sink at their own speeds as the page scrolls, so the dig seems to go deeper
  if (sinking || isCalm()) return;
  sinking = true;
  let queued = false;
  const sink = () => { queued = false; document.body.style.setProperty('--sink', `${Math.min(scrollY, 1200).toFixed(0)}px`); };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(sink); } }, { passive: true });
}

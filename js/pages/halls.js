// The themed halls without 3D: each wing page (and its lobby band) dressed like its hall in the 3D museum.
// Wing I, the Hall of Machines: a glass barrel roof on iron ribs, brass pipes, a great gear that turns with
// the page (click it three times for the secret), iron plates for signs and a vault door at the end.
import { h, isCalm } from '../shell.js';
import { play, EASE } from '../motion.js';

export const HALL = { 1: 'machines' };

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
};

/** The engraved emblem for a room id, or null when its hall has none. */
export function emblem(id) {
  return EMBLEMS[id] ? svg('0 0 64 64', EMBLEMS[id]) : null;
}

/* ---------- The hero: roof, iron columns, pipes and the great gear ---------- */

let notch = 0, clicks = 0, turning = false; // kept across redraws: the page redraws on every saved change

export function dressHero(hero, n) {
  if (HALL[n] !== 'machines') return;
  hero.dataset.hall = 'machines';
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

/* ---------- Down to the vault: the wheel spins before the escape room opens ---------- */

export function dressVault(link) {
  link.addEventListener('click', async (e) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || isCalm()) return;
    e.preventDefault();
    const wheel = link.querySelector('.wheel');
    await Promise.all([
      play(wheel, [{ rotate: '0deg' }, { rotate: '-200deg' }], { duration: 650, easing: EASE.unfold, fill: 'forwards' }),
      play(link, [{ transform: 'none', filter: 'none' }, { transform: 'translateY(6px) scale(0.99)', filter: 'brightness(0.7)' }], { duration: 650, delay: 150, easing: EASE.in, fill: 'forwards' }),
    ]);
    location.href = link.href;
  });
}

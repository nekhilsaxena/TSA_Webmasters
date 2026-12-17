// share the flat hall artwork with the lobby
import { h, isCalm } from '../shell.js';
import { play, EASE } from '../motion.js';
import * as machines from './hall-machines.js';
import * as reading from './hall-reading.js';
import * as justice from './hall-justice.js';
import * as lab from './hall-lab.js';
import * as workshop from './hall-workshop.js';
import * as undercroft from './hall-undercroft.js';

export const HALL = { 1: 'machines', 2: 'reading', 3: 'justice', 4: 'lab', 5: 'workshop', 6: 'undercroft' };
const HALLS = { machines, reading, justice, lab, workshop, undercroft };

// wait for the modules before drawing the halls
export const svg = (viewBox, body, cls = '') => h('span', { class: `hall-emblem ${cls}`, 'aria-hidden': 'true',
  html: `<svg viewBox="${viewBox}" focusable="false">${body}</svg>` });

/** look up a room's little line drawing */
export function emblem(id) {
  const body = Object.values(HALLS).map((m) => m.EMBLEMS[id]).find(Boolean);
  return body ? svg('0 0 64 64', body) : null;
}

/** give the top of the page its hall theme */
/** add the hall's extra section under the map */
export const hallSection = (n) => HALLS[HALL[n]]?.failures?.() ?? null;

export function dressHero(hero, n) {
  if (!HALL[n]) return;
  hero.dataset.hall = HALL[n];
  HALLS[HALL[n]].hero(hero);
}

/* animate the door as you leave */

/** play the opening on regular clicks before following the link */
export function leaveBy(link, motion) {
  link.addEventListener('click', async (e) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || isCalm()) return;
    e.preventDefault();
    await motion();
    location.href = link.href;
  });
  // reset the door when Back brings the page out of cache
  addEventListener('pageshow', (e) => { if (e.persisted) link.getAnimations({ subtree: true }).forEach((a) => a.cancel()); });
}

/** connect the regular doors and the escape lock */
export function dressDoors(scope, n) {
  if (!HALL[n]) return;
  const vault = scope.querySelector('.wing-room--escape .wing-room__door');
  const gavel = vault?.querySelector('.gavel');
  if (vault) leaveBy(vault, () => Promise.all([
    gavel ? play(gavel, [{ rotate: '0deg' }, { rotate: '-28deg', offset: 0.5 }, { rotate: '0deg' }], { duration: 500, easing: EASE.thud })
      : play(vault.querySelector('.wheel'), [{ rotate: '0deg' }, { rotate: '-200deg' }], { duration: 650, easing: EASE.unfold, fill: 'forwards' }),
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

// Motion for the comic stage, on js/motion.js (play and EASE). Every call is skipped in Calm Mode.
// - turn: the old panel turns away like a page (forward) or the earlier page turns back over it.
// - arrive: the cast steps in from its side, the caption unrolls, bubbles pop in reading order.
// - drift: the scenery layers drift slowly at different speeds, so the room has depth.
import { play, EASE } from '../motion.js';
import { isCalm } from '../shell.js';

/** Turn from oldPage to newPage. Both sit in the same grid cell; swap() puts newPage in. */
export async function turn(oldPage, newPage, dir, swap) {
  if (isCalm() || !oldPage) { swap(); return; }
  swap();
  if (dir > 0) {
    // Forward: the panel we were reading lifts off its left edge and turns over, showing the next one.
    oldPage.classList.add('cx-page--leaving');
    await play(oldPage, [
      { transform: 'perspective(1800px) rotateY(0deg)', filter: 'brightness(1)', opacity: 1 },
      { transform: 'perspective(1800px) rotateY(-70deg)', filter: 'brightness(0.75)', opacity: 1, offset: 0.7 },
      { transform: 'perspective(1800px) rotateY(-96deg)', filter: 'brightness(0.6)', opacity: 0 },
    ], { duration: 620, easing: EASE.in, fill: 'forwards' });
  } else {
    // Back: the earlier panel turns back down over the one we were on.
    newPage.classList.add('cx-page--returning');
    await play(newPage, [
      { transform: 'perspective(1800px) rotateY(-96deg)', filter: 'brightness(0.6)', opacity: 0 },
      { transform: 'perspective(1800px) rotateY(-60deg)', filter: 'brightness(0.8)', opacity: 1, offset: 0.25 },
      { transform: 'perspective(1800px) rotateY(0deg)', filter: 'brightness(1)', opacity: 1 },
    ], { duration: 620, easing: EASE.glide });
    newPage.classList.remove('cx-page--returning');
  }
}

/** The panel comes alive: actors settle in, the caption unrolls, then each bubble in reading order. */
export function arrive(page, delay0 = 0) {
  if (isCalm()) return;
  page.querySelectorAll('.cx-actor').forEach((a, i) => {
    const from = a.dataset.side === 'right' ? 70 : a.dataset.side === 'left' ? -70 : 0;
    play(a, [{ transform: `translate(${from}px, 8px)`, opacity: 0 }, { transform: 'none', opacity: 1 }],
      { duration: 760, delay: delay0 + i * 110, easing: EASE.settle, fill: 'backwards' });
  });
  page.querySelectorAll('.cx-head').forEach((hd, i) => play(hd, [{ transform: 'rotate(-4deg)' }, { transform: 'rotate(3deg)', offset: 0.5 }, { transform: 'none' }],
    { duration: 700, delay: delay0 + 400 + i * 110, easing: EASE.settle }));
  page.querySelectorAll('.cx-mark').forEach((m, i) => play(m, [{ transform: 'scale(0)', opacity: 0 }, { transform: 'none', opacity: 1 }],
    { duration: 420, delay: delay0 + 700 + i * 100, easing: EASE.thud, fill: 'backwards' }));
  let t = delay0 + 380;
  const cap = page.querySelector('.cx-cap');
  if (cap) {
    play(cap, [{ clipPath: 'inset(0 100% 0 0)', opacity: 0.4 }, { clipPath: 'inset(0 0 0 0)', opacity: 1 }],
      { duration: 640, delay: t, easing: EASE.glide, fill: 'backwards' });
    t += 520;
  }
  const below = page.classList.contains('cx-page--below');
  page.querySelectorAll('.cx-bubble').forEach((b, j) => {
    const side = b.dataset.side;
    b.style.transformOrigin = below ? `${side === 'right' ? '85%' : '15%'} 0` : `${side === 'right' ? '75%' : side === 'left' ? '25%' : '50%'} 100%`;
    play(b, [{ transform: 'scale(0.4)', opacity: 0 }, { transform: 'scale(1.05)', opacity: 1, offset: 0.65 }, { transform: 'none', opacity: 1 }],
      { duration: 460, delay: t, easing: EASE.settle, fill: 'backwards' });
    page.querySelectorAll(`.cx-tail[data-for="${j}"]`).forEach((tl) => play(tl, [{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: t + 120, fill: 'backwards' }));
    t += 360 + Math.min(900, b.textContent.length * 9);
  });
}

/** Slow drift of the scenery layers: far wall least, the foreground against it. Returns stop(). */
export function drift(page) {
  if (isCalm()) return () => {};
  const layers = [['.cx-bg', 6], ['.cx-mid', 10], ['.cx-fg', -16]];
  const anims = [];
  for (const [sel, px] of layers) {
    const el = page.querySelector(sel);
    if (!el?.animate) continue;
    anims.push(el.animate([{ transform: `translateX(${-px}px)` }, { transform: `translateX(${px}px)` }],
      { duration: 16000, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' }));
  }
  return () => anims.forEach((a) => a.cancel());
}

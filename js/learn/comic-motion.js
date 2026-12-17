// Motion for the comic's words, on js/motion.js (play and EASE); the camera's motion is in dig/shots.js.
// arrive: once the camera settles, the caption unrolls and the bubbles pop in reading order. Skipped in Calm Mode.
import { play, EASE } from '../motion.js';
import { isCalm } from '../shell.js';

/** The panel's words come in: the caption unrolls, then each bubble in reading order. */
export function arrive(page, delay0 = 0) {
  if (isCalm()) return;
  let t = delay0;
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

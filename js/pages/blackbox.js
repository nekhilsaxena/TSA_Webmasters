// The Black Box in the lobby without 3D: the render of the box on its marble pedestal, raised on a gold-banded base, under
// the oculus beam (brighter for each open latch), inside a colonnade, with its museum placard and a brass plaque per
// latch for the escape room that opens it. A latch opened since the last visit is shown happening: dust lifts off
// the box as it changes to its new state, and the new plaque catches the light.
import { h, isCalm } from '../shell.js';
import { play, dust, sheen, EASE } from '../motion.js';
import * as P from '../progress.js';

const SEEN = 'glassbox.boxSeen'; // how many latches were open when the visitor last saw the box

/** A latch hasp in line: shut it hangs down over its staple, open it is flipped up. */
const hasp = (open) => `<svg viewBox="0 0 24 32" aria-hidden="true" focusable="false"><rect x="4" y="16" width="16" height="14" rx="2" class="plate"/><circle cx="12" cy="23" r="2" class="hole"/>${
  open ? '<path d="M6 16 V6 Q6 2 12 2 Q18 2 18 6 V16" class="arm"/>' : '<path d="M6 2 H18 V20 Q12 24 6 20 Z" class="arm"/><rect x="10" y="13" width="4" height="3" class="hole"/>'}</svg>`;

/** The box itself: the drawing, swapped for its render; `from` stacks the earlier state's render on top to fade away. */
function box(n, from) {
  const open = P.latches();
  const drawing = h('div', { class: 'bbox', 'data-open': n === 3, 'aria-hidden': 'true' },
    h('div', { class: 'bbox__top' }), h('div', { class: 'bbox__lid' }), h('div', { class: 'bbox__body' }),
    [1, 2, 3].map((w) => h('span', { class: 'latch', 'data-wing': w, 'data-open': open.includes(w) },
      h('span', { class: 'latch__plate' }), h('span', { class: 'latch__hasp' }))),
    h('div', { class: 'bbox__feet' }));
  const stage = h('div', { class: 'bbox-stage' }, drawing);
  const photo = h('img', { class: 'bbox-photo', src: `img/map/blackbox-${n}.webp`, alt: '', decoding: 'async' });
  photo.addEventListener('load', () => {
    stage.replaceChildren(photo, from == null ? '' : h('img', { class: 'bbox-photo bbox-photo--was', src: `img/map/blackbox-${from}.webp`, alt: '' }));
    stage.classList.add('bbox-stage--photo');
  }, { once: true });
  return stage;
}

export function renderBlackBox(sec, museum) {
  const open = P.latches();
  const n = open.length;
  const seen = Number(localStorage.getItem(SEEN) ?? n);
  const news = n > seen && !isCalm();
  const stage = box(n, news ? seen : null);
  const status = n === 3 ? 'All three latches are open.' : n === 0 ? 'All three latches are shut.' : `${n} of 3 latches open.`;

  const plaques = museum.wings.map((w) => {
    const isOpen = open.includes(w.n), ready = P.escapeOpen(w.n), done = P.punches(w.n).length;
    return h('li', { class: 'bb-plaque', 'data-wing': w.n, 'data-open': isOpen, 'data-new': news && isOpen && open.indexOf(w.n) >= seen },
      h('span', { class: 'bb-plaque__hasp', html: hasp(isOpen) }),
      h('span', { class: 'bb-plaque__wing' }, `Wing ${w.numeral} latch`),
      h('a', { class: 'bb-plaque__room', href: `room.html?id=${w.escape.id}` }, w.escape.title),
      h('span', { class: 'bb-plaque__state' }, isOpen ? 'Open' : ready ? 'Ready to solve' : `Opens after ${P.ESCAPE_NEEDS} rooms, ${done} done`));
  });

  sec.style.setProperty('--open', n);
  sec.replaceChildren(h('div', { class: 'wrap lobby-box__inner' },
    h('div', { class: 'bb-beam', 'aria-hidden': 'true' }),
    h('div', { class: 'lobby-box__head' },
      h('h2', { class: 'headline', id: 'blackbox-title', 'data-read': '' }, 'The Black Box'),
      h('p', { class: 'lobby-box__status', role: 'status' }, status)),
    h('div', { class: 'bb-display' },
      stage,
      h('div', { class: 'bb-plinth', 'aria-hidden': 'true' })),
    h('div', { class: 'bb-placard', 'data-read': '' },
      h('p', { class: 'bb-placard__title' }, 'The Black Box'),
      h('p', { class: 'bb-placard__what' }, 'Walnut, brass and a glass lattice. Three latches.'),
      n === 3
        ? [h('p', {}, 'The lid is up. Every wing is solved.'),
          h('p', { class: 'btn-row lobby-box__actions' },
            h('a', { class: 'btn', href: 'passport.html' }, 'See your progress'),
            h('a', { class: 'btn btn--ghost', href: 'certificate.html' }, 'Your certificate'))]
        : h('p', {}, `Each wing ends in an escape room. It opens after ${P.ESCAPE_NEEDS} rooms in that wing; solve it to open the wing's latch.`)),
    h('ol', { class: 'bb-plaques', 'aria-label': 'The three latches' }, plaques)));

  if (!news) { localStorage.setItem(SEEN, n); return; }
  // Show what just happened once the box is in view: dust lifts as the box changes, and the new plaque is lit
  const watch = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    watch.disconnect();
    localStorage.setItem(SEEN, n);
    const was = stage.querySelector('.bbox-photo--was');
    const r = stage.getBoundingClientRect();
    dust(stage.parentElement, r.left + r.width / 2, r.top + r.height * 0.3, { count: 26, spread: r.width / 2 });
    if (was) play(was, [{ opacity: 1 }, { opacity: 0, transform: n === 3 ? 'translateY(-4%)' : 'none' }], { duration: 1400, delay: 250, easing: EASE.glide, fill: 'forwards' });
    sec.querySelectorAll('.bb-plaque[data-new]').forEach((el) => sheen(el, 600));
  }, { threshold: 0.4 });
  watch.observe(stage);
}

// Relic rush: Freeplay's arcade mode. Each answer is a relic on a plinth in a lit gallery; pick the true one.
// Right: the relic is gilded and bursts into gold dust, the streak column fills and the museum clock winds back.
// Wrong: the relic cracks and the true one is gilded. Every 5 right answers raise the level (more points each).
// The clock runs 60 seconds. Without it (Calm mode or the Boss-timer switch), three cracks close the gallery.
// Answers count toward mastery, practice XP and achievements like every other Freeplay answer.
import { h } from '../shell.js';
import * as M from '../learn/mastery.js';
import * as P from '../progress.js';
import { gild, crack, dust, countUp, play, EASE } from '../motion.js';

const KEY = 'glassbox.relic';       // localStorage: { best, chain } (achievements.js reads `best`)
const SECONDS = 60, WIND = 3, LIVES = 3, PER_LEVEL = 5, COLUMN = 10;

export const record = () => { try { return { best: 0, chain: 0, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return { best: 0, chain: 0 }; } };
const save = (r) => { try { localStorage.setItem(KEY, JSON.stringify(r)); } catch {} };

/** Runs one game in `main`. `question()` returns a Freeplay question; `back()` returns to the hall. */
export function run(main, { question, roomOf, back, noTimer }) {
  let g = null, timer = null;
  const best = record();

  const off = () => { clearInterval(timer); timer = null; document.removeEventListener('keydown', onKey); };
  const leave = () => { off(); back(); };

  intro();

  /* ---------- Before the clock starts ---------- */
  function intro() {
    const go = h('button', { class: 'btn btn--wing', type: 'button', onclick: begin }, 'Open the gallery');
    main.replaceChildren(h('section', { class: 'wrap fp rr rr--intro' },
      h('div', { class: 'fp-bar' }, h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: leave }, 'Back to the hall')),
      h('div', { class: 'rr-card' },
        h('h1', { class: 'fp-title' }, 'Relic rush'),
        h('p', { class: 'rr-lede' }, 'One question, a few relics. Only one is true. Pick it before the gallery closes.'),
        h('ul', { class: 'rr-rules' },
          h('li', {}, noTimer ? `Three cracked relics and the gallery closes. No clock.` : `${SECONDS} seconds on the museum clock. Each true relic winds it back ${WIND}.`),
          h('li', {}, `Chain true relics to fill the gold column. Every ${PER_LEVEL} raises the level and the points.`),
          h('li', {}, 'Click a relic, or press 1 to 4.')),
        h('p', { class: 'rr-best' }, best.best ? `Your best: ${best.best} points, a chain of ${best.chain}.` : 'No record yet.'),
        h('div', { class: 'btn-row' }, go))));
    go.focus({ preventScroll: true });
  }

  /* ---------- The gallery ---------- */
  function begin() {
    g = { score: 0, chain: 0, top: 0, right: 0, cracks: 0, left: SECONDS * 1000, busy: false, xp: 0 };
    g.score$ = h('strong', { class: 'rr-score__n' }, '0');
    g.fill = h('span', { class: 'rr-column__fill' });
    g.chain$ = h('span', { class: 'rr-column__n' }, '0');
    g.level$ = h('span', { class: 'rr-level__n' }, '1');
    g.levelFill = h('span', { class: 'rr-level__fill' });
    g.hand = h('span', { class: 'rr-clock__hand' });
    g.secs = h('span', { class: 'rr-clock__t' }, String(SECONDS));
    g.lamps = h('span', { class: 'rr-lamps', 'aria-label': `${LIVES} relics may crack` },
      Array.from({ length: LIVES }, () => h('span', { class: 'rr-lamp' })));
    g.plate = h('p', { class: 'rr-plate' });
    g.q$ = h('p', { class: 'rr-q', 'data-read': '' });
    g.gallery = h('div', { class: 'rr-gallery' });
    g.note = h('p', { class: 'rr-note', role: 'status' });

    main.replaceChildren(h('section', { class: 'wrap fp rr' },
      h('div', { class: 'fp-bar' },
        h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: leave }, 'Leave the gallery'),
        h('span', { class: 'fp-bar__mode' }, 'Relic rush'),
        h('span', { class: 'rr-score' }, g.score$, ' points')),
      h('div', { class: 'rr-hall' },
        h('div', { class: 'rr-column', 'aria-hidden': 'true' }, g.fill, g.chain$),
        h('div', { class: 'rr-stage' }, g.plate, g.q$, g.gallery, g.note),
        h('div', { class: 'rr-side' },
          noTimer ? g.lamps : h('div', { class: 'rr-clock', role: 'timer', 'aria-label': 'Seconds left' }, g.hand, g.secs),
          h('div', { class: 'rr-level' }, h('span', {}, 'Level ', g.level$), h('span', { class: 'rr-level__bar' }, g.levelFill))))));
    document.addEventListener('keydown', onKey);
    if (!noTimer) {
      let last = performance.now();
      timer = setInterval(() => {
        const now = performance.now();
        if (!g.busy) g.left -= now - last; // the clock stops while a verdict shows
        last = now;
        tick();
        if (g.left <= 0) finish();
      }, 100);
    }
    ask();
  }

  function tick() {
    const left = Math.max(0, g.left);
    g.secs.textContent = String(Math.ceil(left / 1000));
    const dial = g.hand.parentElement;
    dial.style.setProperty('--turn', `${1 - left / (SECONDS * 1000)}turn`);
    dial.dataset.low = left < 10000;
  }

  function ask() {
    const q = question();
    g.q = q; g.busy = false;
    const room = roomOf(q.room);
    if (room) document.body.dataset.wing = room.wing; // the relics take the colour of the wing the question comes from
    g.plate.textContent = `${q.room} ${room?.title || ''}`;
    g.q$.textContent = q.q;
    g.note.textContent = '';
    g.relics = q.options.map((text, i) => h('button', { class: 'rr-relic', type: 'button', style: `--i: ${i}`, onclick: (e) => pick(i, e) },
      h('span', { class: 'rr-relic__gem', 'aria-hidden': 'true' }),
      h('span', { class: 'rr-relic__key', 'aria-hidden': 'true' }, String(i + 1)),
      h('span', { class: 'rr-relic__text' }, text)));
    g.gallery.replaceChildren(...g.relics);
    // The relics rise onto their plinths one after another
    g.relics.forEach((r, i) => play(r, [{ transform: 'translateY(1.5rem)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 460, delay: i * 70, easing: EASE.settle, fill: 'backwards' }));
    g.relics[0]?.focus({ preventScroll: true });
  }

  function pick(i, e) {
    if (!g || g.busy) return;
    g.busy = true;
    const q = g.q, right = i === q.answer, btn = g.relics[i], truth = g.relics[q.answer];
    g.relics.forEach((r) => { r.disabled = true; });
    truth.dataset.result = 'right';
    gild(truth, e?.clientX || undefined, e?.clientY || undefined);
    M.record(q.room, right);

    if (right) {
      g.chain += 1; g.right += 1; g.top = Math.max(g.top, g.chain);
      const level = 1 + Math.floor((g.right - 1) / PER_LEVEL);
      const points = 10 * level + 2 * Math.min(g.chain - 1, COLUMN);
      countUp(g.score$, g.score + points, { from: g.score, duration: 500 });
      g.score += points;
      g.xp += P.addPracticeXp(10 + Math.min(g.chain - 1, 5) * 2);
      M.setBest(g.chain);
      if (!noTimer) g.left = Math.min(SECONDS * 1000, g.left + WIND * 1000);
      const r = truth.getBoundingClientRect();
      dust(g.gallery, r.x + r.width / 2, r.y + r.height / 3, { count: 22, spread: 110 });
      g.note.textContent = `True relic. +${points}`;
    } else {
      g.chain = 0; g.cracks += 1;
      btn.dataset.result = 'wrong';
      crack(btn);
      g.note.textContent = `A fake. The true relic: ${q.options[q.answer]}.`;
      if (noTimer) g.lamps.children[g.cracks - 1]?.setAttribute('data-out', '');
    }
    // Keep the record current before achievements hear about this answer
    const rec = record();
    if (g.score > rec.best || g.top > rec.chain) save({ best: Math.max(rec.best, g.score), chain: Math.max(rec.chain, g.top) });
    window.dispatchEvent(new CustomEvent('glassbox:answer', { detail: { room: q.room, correct: right, source: 'freeplay' } }));

    g.fill.parentElement.style.setProperty('--fill', Math.min(g.chain, COLUMN) / COLUMN);
    g.chain$.textContent = String(g.chain);
    g.level$.textContent = String(1 + Math.floor(g.right / PER_LEVEL));
    g.levelFill.style.width = `${((g.right % PER_LEVEL) / PER_LEVEL) * 100}%`;
    if (right && g.right % PER_LEVEL === 0) play(g.level$.parentElement.parentElement, [{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: 520, easing: EASE.thud });

    const over = noTimer && g.cracks >= LIVES;
    setTimeout(() => { if (!g) return; if (over) finish(); else ask(); }, right ? 750 : 1700);
  }

  /* ---------- The gallery closes ---------- */
  function finish() {
    if (!g) return;
    off();
    const r = g, rec = record();
    g = null;
    const isBest = r.score > 0 && r.score >= rec.best;
    const again = h('button', { class: 'btn btn--wing', type: 'button', onclick: begin }, 'Play again');
    const score = h('span', {}, '0');
    main.replaceChildren(h('section', { class: 'wrap fp fp--end rr rr--end' },
      h('p', { class: 'fp-sub' }, 'Relic rush: the gallery is closed'),
      h('h1', { class: 'fp-score' }, score, ' points'),
      h('p', { class: 'rr-best' }, isBest ? 'A new museum record.' : `Your best: ${rec.best} points.`),
      h('dl', { class: 'fp-stats' },
        h('div', { class: 'fp-stat' }, h('dt', {}, 'True relics'), h('dd', {}, String(r.right))),
        h('div', { class: 'fp-stat' }, h('dt', {}, 'Longest chain'), h('dd', {}, String(r.top))),
        h('div', { class: 'fp-stat' }, h('dt', {}, 'Practice XP'), h('dd', {}, `+${r.xp}`))),
      h('div', { class: 'btn-row' }, again, h('button', { class: 'btn btn--ghost', type: 'button', onclick: leave }, 'Back to the hall'))));
    countUp(score, r.score, { duration: 1100 });
    again.focus({ preventScroll: true });
  }

  function onKey(e) {
    if (!g || g.busy || e.metaKey || e.ctrlKey || e.altKey || /input|textarea|select/i.test(e.target.tagName)) return;
    const i = '1234'.indexOf(e.key);
    if (i >= 0 && i < g.relics.length) { e.preventDefault(); pick(i); }
  }

  return off;
}

// Glass panel: plays one room as a short stepper (Guess, Learn, Try it, Check, Reward).
// Learn appears only when data/learn/<id>.json exists; js/learn/lesson.js renders it.
// Overlay mode (index.html): listens for `glassbox:open` { detail: { id } } and slides in from the right.
// Page mode (room.html): openRoom(id, { mode: 'page' }) renders the same panel centered in <main>.
// Escape rooms run their puzzles and the three-digit lock as steps instead.
import { h, getJSON, isCalm, toast, exhibits, roomPath } from './shell.js';
import * as P from './progress.js';
import { unfold, fold, sheen, turnPage, settleIn, play, countUp, gild, crack, flyTo, EASE } from './motion.js';

const LEARN_V = '20261217-3'; // cache key for js/learn/ (see the Learn step below)

let panel = null;       // the panel element (one per page)
let mode = 'overlay';
let current = null;     // { id, cleanups: [] }
let returnFocus = null;
let openToken = 0;
let origin = null;     // where the exhibit stands on screen: the panel unfolds from it and folds back into it

/* ---------- Public API ---------- */

export async function openRoom(id, opts = {}) {
  mode = opts.mode === 'page' ? 'page' : 'overlay';
  const token = ++openToken;
  ensurePanel(opts.mount);
  teardown();
  if (opts.origin) origin = opts.origin;
  if (mode === 'overlay' && panel.classList.contains('is-open')) sheen(panel); // the next exhibit: light crosses the glass
  if (mode === 'overlay' && !panel.classList.contains('is-open')) {
    const active = document.activeElement;
    returnFocus = active && active !== document.body ? active : null;
    // Lab and Undercroft stations are benches that need room: on wide screens they open filling the window
    setWide(/^[LU]\./.test(id) && matchMedia('(min-width: 1024px)').matches);
  }
  current = { id, cleanups: [] };
  panel.querySelector('.gbp-body').replaceChildren(h('p', { class: 'gbp-loading' }, 'Opening the room…'));
  show();
  try {
    // The Learn step's lesson is optional: escape rooms have none, and a missing file just skips the step.
    const lesson = /\.E$/.test(id) ? null : getJSON(`data/learn/${id}.json`).catch(() => null);
    const [museum, room, learn] = await Promise.all([getJSON('data/museum.json'), getJSON(roomPath(id)), lesson]);
    if (token !== openToken) return;
    render(museum, room, learn, !!opts.solved);
  } catch (err) {
    console.error(err);
    if (token !== openToken) return;
    renderMissing(id);
  }
}

export function closeRoom() {
  if (!panel || mode === 'page') return;
  const id = current?.id;
  openToken++; // a room still loading won't render into the closed panel
  teardown();
  current = null;
  const done = () => {
    if (current) return; // reopened while folding: show() has taken over
    delete panel.dataset.folding;
    panel.classList.remove('is-open');
    setWide(false);
    panel.hidden = true;
    panel.getAnimations().forEach((a) => a.cancel());
    panel.style.transition = '';
  };
  if (isCalm()) done();
  else { panel.style.transition = 'none'; panel.dataset.folding = ''; fold(panel, origin).then(done); }
  if (returnFocus && document.contains(returnFocus)) returnFocus.focus({ preventScroll: true });
  returnFocus = null;
  window.dispatchEvent(new CustomEvent('glassbox:close', { detail: { id } }));
}

window.addEventListener('glassbox:open', (e) => {
  const id = e.detail?.id;
  if (id && mode !== 'page') openRoom(id, { origin: e.detail.origin, solved: e.detail.solved });
});

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !panel || mode === 'page' || !panel.classList.contains('is-open')) return;
  if (e.defaultPrevented || document.querySelector('dialog[open]')) return; // let widget dialogs close first
  if (panel.classList.contains('gbp--wide')) expand(false); // first Esc steps back to the side panel
  else closeRoom();
});

/* ---------- Fill the window ---------- */
const EXPAND_SVG = '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
const COLLAPSE_SVG = '<svg viewBox="0 0 24 24"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>';

function setWide(on) {
  panel.classList.toggle('gbp--wide', on);
  document.body.toggleAttribute('data-expanded', on);
  const btn = panel.querySelector('.gbp-expand');
  btn.setAttribute('aria-pressed', String(on));
  btn.setAttribute('aria-label', on ? 'Back to the side panel' : 'Fill the window');
  btn.firstChild.innerHTML = on ? COLLAPSE_SVG : EXPAND_SVG;
}

// The vitrine's left wall slides out to the window edge; the exhibit inside re-lays itself out as it goes.
function expand(on) {
  if (mode !== 'overlay' || on === panel.classList.contains('gbp--wide')) return;
  const from = panel.getBoundingClientRect().left;
  setWide(on);
  const to = panel.getBoundingClientRect().left;
  play(panel, [{ left: `${from}px`, width: 'auto' }, { left: `${to}px`, width: 'auto' }], { duration: 560, easing: EASE.glide })
    .then(() => { if (on) sheen(panel); });
}

/* ---------- Panel frame ---------- */

function ensurePanel(mountEl) {
  if (panel) return;
  panel = h('section', {
    class: `gbp gbp--${mode}`, role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'gbp-title', hidden: mode === 'overlay',
  },
  h('header', { class: 'gbp-head' },
    h('div', { class: 'gbp-plate' },
      h('span', { class: 'gbp-plate__num', 'aria-hidden': 'true' }),
      h('div', { class: 'gbp-plate__text' },
        h('h2', { class: 'gbp-title', id: 'gbp-title', tabindex: '-1' }),
        h('p', { class: 'gbp-wing' }))),
    h('button', { class: 'gbp-expand', type: 'button', 'aria-pressed': 'false', 'aria-label': 'Fill the window', onclick: () => expand(!panel.classList.contains('gbp--wide')) },
      h('span', { class: 'gbp-close__icon', 'aria-hidden': 'true', html: EXPAND_SVG })),
    h('button', { class: 'gbp-close', type: 'button', 'aria-label': 'Close the room', onclick: () => backToHall() },
      h('span', { class: 'gbp-close__icon', 'aria-hidden': 'true', html: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>' }))),
  h('nav', { class: 'gbp-steps', 'aria-label': 'Steps in this room' }),
  h('div', { class: 'gbp-body' }),
  h('footer', { class: 'gbp-foot' }));
  (mountEl || document.body).append(panel);
}

function show() {
  if (mode === 'page') { panel.hidden = false; return; }
  panel.hidden = false;
  const folding = panel.dataset.folding != null;
  delete panel.dataset.folding;
  if (panel.classList.contains('is-open') && !folding) return;
  if (isCalm()) { panel.getBoundingClientRect(); panel.classList.add('is-open'); return; }
  // The vitrine opens out of its exhibit instead of sliding in
  panel.getAnimations().forEach((a) => a.cancel());
  panel.style.transition = 'none';
  panel.classList.add('is-open');
  unfold(panel, origin).then(() => { panel.style.transition = ''; });
}

function teardown() {
  current?.cleanups.forEach((fn) => { try { fn?.(); } catch {} });
  if (current) current.cleanups = [];
}

function backToHall() {
  if (mode === 'page') { location.href = 'index.html'; return; }
  closeRoom();
}

function goNext(id) {
  if (!id) return backToHall();
  if (mode === 'page') { location.href = `room.html?id=${encodeURIComponent(id)}`; return; }
  window.dispatchEvent(new CustomEvent('glassbox:open', { detail: { id } }));
}

function renderMissing(id) {
  panel.querySelector('.gbp-title').textContent = "This room isn't open yet";
  panel.querySelector('.gbp-plate__num').textContent = '?';
  panel.querySelector('.gbp-wing').textContent = `We couldn't find room ${id}.`;
  panel.querySelector('.gbp-steps').replaceChildren();
  panel.querySelector('.gbp-body').replaceChildren(h('p', { class: 'gbp-lede' }, 'Pick another exhibit in the hall.'));
  panel.querySelector('.gbp-foot').replaceChildren(h('button', { class: 'gbp-btn gbp-btn--ghost', type: 'button', onclick: backToHall }, 'Back to the hall'));
}

/** An escape room stays shut until the visitor has finished enough rooms in its wing. */
function renderLocked(room, wing) {
  const left = wing.rooms.filter((r) => !P.isDone(r.id));
  const need = P.ESCAPE_NEEDS - (wing.rooms.length - left.length);
  panel.querySelector('.gbp-steps').replaceChildren();
  panel.querySelector('.gbp-body').replaceChildren(h('section', { class: 'gbp-predict' },
    h('h3', { class: 'gbp-hook gbp-step__focus', tabindex: '-1' }, 'This door is still locked.'),
    h('p', { class: 'gbp-prompt' }, `Finish ${need} more ${need === 1 ? 'room' : 'rooms'} in ${wingLabel(wing)} to open it. The puzzles use what those rooms teach.`),
    h('ul', { class: 'gbp-locked', role: 'list' }, left.map((r) => h('li', {},
      h('button', { class: 'gbp-btn gbp-btn--ghost', type: 'button', onclick: () => goNext(r.id) }, `${r.id} ${r.title}`))))));
  panel.querySelector('.gbp-foot').replaceChildren(h('button', { class: 'gbp-btn gbp-btn--quiet', type: 'button', onclick: backToHall }, 'Back to the hall'));
  if (mode === 'overlay') panel.querySelector('.gbp-title').focus({ preventScroll: true });
}

/* ---------- Room flow ---------- */

/** The Lab upstairs behaves like a fourth wing with stations and no escape room; the Workshop beside it is a fifth, the Undercroft below a sixth. */
function wingFor(museum, n) {
  if (n === 4 && museum.lab) return { n: 4, numeral: museum.lab.numeral || 'IV', name: museum.lab.name, rooms: museum.lab.stations, lab: true };
  if (n === 5 && museum.workshop) return { ...museum.workshop, upper: true }; // named like the Lab: no escape room or latch
  if (n === 6 && museum.undercroft) return { n: 6, numeral: museum.undercroft.numeral || 'VI', name: museum.undercroft.name, rooms: museum.undercroft.stations, lab: true, ticket: 'Undercroft ticket' };
  return museum.wings.find((w) => w.n === n) || museum.wings[0];
}
const wingLabel = (wing) => (wing.lab || wing.upper ? wing.name : `Wing ${wing.numeral}: ${wing.name}`);

function render(museum, room, lesson, solved) {
  const wing = wingFor(museum, room.wing);
  const order = exhibits(museum);
  const next = order[order.findIndex((r) => r.id === room.id) + 1] || null;

  panel.dataset.wing = room.wing;
  panel.dataset.type = room.type === 'escape' ? 'escape' : 'room';
  if (mode === 'page') {
    document.body.dataset.wing = room.wing;
    document.title = `${room.id} ${room.title} · Glassbox`;
    // absolute URL: a relative url() inside a custom property resolves against the stylesheet using it
    if (room.render) document.body.style.setProperty('--room-render', `url("${new URL(room.render, document.baseURI).href}")`);
  }
  panel.querySelector('.gbp-plate__num').textContent = room.id.replace('.E', '');
  panel.querySelector('.gbp-title').textContent = room.title;
  panel.querySelector('.gbp-wing').textContent = wingLabel(wing);

  if (room.type === 'escape' && !solved && !P.escapeOpen(wing.n)) { renderLocked(room, wing); return; }
  const flow = room.type === 'escape' ? escapeSteps(room, wing, next) : roomSteps(room, wing, next, lesson);
  const api = stepper(flow);
  if (solved && room.type === 'escape') playSolved(flow, api);
  const title = panel.querySelector('.gbp-title');
  if (mode === 'overlay') title.focus({ preventScroll: true });
}

/** Builds the dots, the step sections and the footer. Each step: { label, el, done, mount?, onShow?, onHide? } */
function stepper(steps) {
  const body = panel.querySelector('.gbp-body');
  const nav = panel.querySelector('.gbp-steps');
  const foot = panel.querySelector('.gbp-foot');
  let at = 0;
  let reached = 0;

  const dots = steps.map((s, i) => h('button', {
    class: 'gbp-dot', type: 'button', 'aria-label': `Step ${i + 1}: ${s.label}`, onclick: () => go(i),
  }));
  const label = h('p', { class: 'gbp-steps__label', 'aria-live': 'polite' });
  const bead = h('span', { class: 'gbp-bead', 'aria-hidden': 'true' }); // a gold bead that travels the rail to the current step
  nav.replaceChildren(h('ol', { class: 'gbp-dots', role: 'list' }, dots.map((d) => h('li', {}, d))), label, bead);
  let beadAt = null;
  const placeBead = () => {
    const d = dots[at];
    if (!d.isConnected) return;
    const n = nav.getBoundingClientRect(), r = d.getBoundingClientRect();
    const x = r.x - n.x + r.width / 2, y = r.y - n.y + r.height / 2;
    bead.style.transform = `translate(${x}px, ${y}px)`;
    if (beadAt != null && beadAt !== at) play(bead, [{ scale: '1 1' }, { scale: '1.9 0.75', offset: 0.4 }, { scale: '1 1' }], { duration: 560, easing: EASE.glide });
    beadAt = at;
  };
  const ro = new ResizeObserver(() => { bead.style.transition = 'none'; placeBead(); bead.getBoundingClientRect(); bead.style.transition = ''; });
  ro.observe(nav);
  current?.cleanups.push(() => ro.disconnect());

  const cont = h('button', { class: 'gbp-btn gbp-btn--wing gbp-continue', type: 'button', onclick: () => go(at + 1) }, 'Continue');
  const back = h('button', { class: 'gbp-btn gbp-btn--quiet', type: 'button', onclick: backToHall }, 'Back to the hall');
  foot.replaceChildren(back, cont);

  body.replaceChildren(...steps.map((s, i) => {
    s.el.classList.add('gbp-step');
    s.el.hidden = i !== 0;
    return s.el;
  }));
  // The first step's pieces are set down one after another as the vitrine opens (motion.js skips it in calm)
  settleIn([...steps[0].el.children], mode === 'overlay' ? 380 : 120);

  const api = {
    done(step) { // a step index, or the step object itself (indices shift when Learn is present)
      const i = typeof step === 'number' ? step : steps.indexOf(step);
      if (i < 0) return;
      steps[i].done = true;
      reached = Math.max(reached, i + 1);
      sync();
    },
    go,
  };
  steps.forEach((s) => s.mount?.(api));

  function go(i) {
    if (i < 0 || i >= steps.length || i > reached || i === at) return;
    const from = at;
    steps[from].onHide?.();
    at = i;
    sync();
    // The page turns: forward leafs left, back leafs right
    turnPage(steps[from].el, steps[i].el, i > from ? 1 : -1, () => {
      if (at !== i) return; // the visitor already moved on
      steps.forEach((s, j) => { s.el.hidden = j !== i; });
      body.scrollTop = 0;
      // phones in page mode scroll the page itself: bring the new step's top back into view
      if (mode === 'page' && panel.getBoundingClientRect().top < 0) panel.scrollIntoView({ block: 'start' });
      steps[i].onShow?.();
      sync();
      const head = steps[i].el.querySelector('.gbp-step__focus');
      if (head && i > 0) head.focus({ preventScroll: true });
    });
  }

  function sync() {
    dots.forEach((d, i) => {
      d.toggleAttribute('data-done', !!steps[i].done);
      d.toggleAttribute('data-current', i === at);
      d.disabled = i > reached;
      if (i === at) d.setAttribute('aria-current', 'step'); else d.removeAttribute('aria-current');
    });
    label.textContent = steps[at].label;
    label.dataset.count = `${at + 1} of ${steps.length}`;
    const last = at === steps.length - 1;
    cont.hidden = last;
    cont.disabled = !steps[at].done;
    cont.textContent = steps[at + 1]?.cta || 'Continue';
    foot.toggleAttribute('data-last', last);
    requestAnimationFrame(placeBead);
  }
  sync();
  return api;
}

/** Settings' latch buttons (?latch=N, room.html?solved=1): every puzzle is marked found, the lock takes its
 *  digits and opens, then the page turns to the real Reward step, which opens the latch and pays its XP. */
function playSolved(flow, api) {
  const lockIdx = flow.length - 2;
  const id = current?.id;
  flow.slice(0, lockIdx).forEach((_, i) => api.done(i));
  flow[lockIdx].solve();
  api.go(lockIdx);
  setTimeout(() => { if (current?.id === id) api.go(flow.length - 1); }, isCalm() ? 0 : 1600);
}

function roomSteps(room, wing, next, lesson) {
  let predictIdx = null;
  let predictCorrect = false;
  let checkCorrect = false;

  /* Guess: the hook as the headline, then one tap */
  const predict = {
    label: 'Guess', cta: 'Continue',
    el: h('section', { class: 'gbp-predict' },
      h('h3', { class: 'gbp-hook gbp-step__focus', tabindex: '-1', 'data-read': '' }, room.hook),
      h('p', { class: 'gbp-prompt' }, 'Guess first. There’s no penalty.')),
    mount(api) {
      const status = h('p', { class: 'gbp-status', role: 'status' });
      this.el.append(quiz(room.predict, {
        reveal: false,
        onPick: (i) => {
          predictIdx = i;
          predictCorrect = i === room.predict.answer;
          status.textContent = 'Guess saved.';
          api.done(predict);
        },
      }), status);
    },
  };

  /* Learn: Read, Watch or Comic. Never a gate: Continue is ready as soon as the step opens. */
  const learn = lesson && (lesson.article || lesson.video || lesson.comic) ? {
    label: 'Learn', cta: 'Learn the idea',
    el: h('section', { class: 'gbp-learn' },
      h('h3', { class: 'gbp-step__title gbp-step__focus', tabindex: '-1' }, 'Learn the idea')),
    mount(api) { this.api = api; },
    onShow() {
      this.api.done(learn);
      if (this.started) return;
      this.started = true;
      const owner = current;
      // The ?v= query keeps a returning visitor from mixing cached lesson modules with new ones.
      // Bump LEARN_V here, in lesson.js and in comic.js whenever js/learn/ or css/learn.css changes.
      import(`./learn/lesson.js?v=${LEARN_V}`).then(({ renderLesson }) => {
        if (!owner || owner !== current) return; // closed (or moved on) while it loaded
        this.view = renderLesson(this.el, lesson, { wing: wing.n, calm: isCalm() });
        owner.cleanups.push(() => this.view?.destroy());
      }).catch((err) => {
        console.warn("The lesson didn't load", err);
        this.el.append(h('p', { class: 'gbp-notice' }, "This lesson didn't load."));
      });
    },
    onHide() { this.view?.pause(); },
  } : null;

  /* Try it: the key idea, then the widget */
  const play = {
    label: 'Try it', cta: 'Try the exhibit',
    el: h('section', { class: 'gbp-play' }),
    mount(api) {
      const stage = h('div', { class: 'gbp-stage' });
      const result = h('div', { class: 'gbp-result', role: 'status' });
      this.el.append(keyIdea(room), stage, result, sourcesList(room, lesson));
      mountWidget(stage, room.widget, wing.n, (res) => {
        const answer = room.predict.options[room.predict.answer];
        const more = [predictCorrect ? '' : `The answer: ${answer}.`, res.total ? `You scored ${res.score} of ${res.total}.` : ''].filter(Boolean).join(' ');
        result.replaceChildren(
          h('p', { class: 'gbp-result__head', 'data-good': predictCorrect }, predictCorrect ? 'Your guess was right.' : 'Your guess was off.'),
          more ? h('p', {}, more) : null);
        api.done(play);
      });
    },
  };

  /* Check: a question that can change every visit */
  const check = {
    label: 'Check', cta: 'Before you leave',
    el: h('section', { class: 'gbp-check' }),
    mount(api) {
      const status = h('p', { class: 'gbp-sr', role: 'status' });
      this.el.append(h('h3', { class: 'gbp-step__title gbp-step__focus', tabindex: '-1' }, 'One last question'), status);
      pickQuestion(room).then(({ q, record }) => {
        this.el.append(quiz(q, {
          reveal: true,
          onPick: (i) => {
            checkCorrect = i === q.answer;
            try { record?.(room.id, checkCorrect); } catch {}
            window.dispatchEvent(new CustomEvent('glassbox:answer', { detail: { room: room.id, correct: checkCorrect, source: 'room' } }));
            api.done(check);
          },
        }));
      });
    },
  };

  /* Reward: XP, the card, the punch, next exhibit */
  const reward = {
    label: 'Reward', cta: 'Collect your reward',
    el: h('section', { class: 'gbp-reward' }),
    onShow() {
      if (this.shown) return;
      this.shown = true;
      const res = P.completeRoom(room.id, { predictCorrect, checkCorrect });
      P.earnCard(room.id);
      rewardView(this.el, room, wing, next, {
        xp: res.xp,
        head: res.firstTime ? `Room ${room.id} punched` : `You've finished ${room.id} before`,
        sub: res.firstTime ? 'A new card for your passport.' : 'This card is already in your passport.',
      });
    },
  };

  return [predict, learn, play, check, reward].filter(Boolean);
}

function escapeSteps(room, wing, next) {
  const digits = room.puzzles.map(() => null);
  const shown = h('div', { class: 'gbp-found', 'aria-label': 'Digits found' });
  const paintFound = () => shown.replaceChildren(...digits.map((d) => h('span', { class: 'gbp-found__d', 'data-on': d != null }, d ?? '')));
  paintFound();

  const puzzles = room.puzzles.map((pz, i) => ({
    label: `Puzzle ${i + 1}`, cta: i === 0 ? 'Continue' : `Puzzle ${i + 1}`,
    el: h('section', { class: 'gbp-puzzle' },
      i === 0 ? h('h3', { class: 'gbp-hook gbp-step__focus', tabindex: '-1', 'data-read': '' }, room.hook) : null,
      i === 0 ? keyIdea(room) : null,
      h('h3', { class: 'gbp-step__title', ...(i ? { tabindex: '-1', class: 'gbp-step__title gbp-step__focus' } : {}) }, pz.title),
      h('p', { class: 'gbp-prompt' }, pz.clue)),
    mount(api) {
      const stage = h('div', { class: 'gbp-stage' });
      const result = h('div', { class: 'gbp-result', role: 'status' });
      this.el.append(stage, result, i === room.puzzles.length - 1 ? sourcesList(room) : null);
      mountWidget(stage, pz.widget, wing.n, () => {
        digits[i] = pz.digit;
        paintFound();
        result.replaceChildren(h('p', { class: 'gbp-digit' }, 'You found a digit', h('strong', {}, String(pz.digit))));
        api.done(i);
      });
    },
  }));

  const lockIdx = puzzles.length;
  const lock = {
    label: 'The lock', cta: 'Go to the lock',
    el: h('section', { class: 'gbp-lock' },
      h('h3', { class: 'gbp-step__title gbp-step__focus', tabindex: '-1' }, 'The lock'),
      h('p', { class: 'gbp-prompt' }, room.lock?.prompt || 'Enter the three digits you found.')),
    mount(api) {
      const inputs = room.puzzles.map((_, i) => h('input', { class: 'gbp-lock__digit', inputmode: 'numeric', maxlength: 1, 'aria-label': `Digit ${i + 1}`, autocomplete: 'off' }));
      inputs.forEach((inp, i) => {
        inp.addEventListener('input', () => {
          inp.value = inp.value.replace(/\D/g, '').slice(0, 1);
          if (inp.value && inputs[i + 1]) inputs[i + 1].focus();
        });
        inp.addEventListener('keydown', (e) => { if (e.key === 'Backspace' && !inp.value && inputs[i - 1]) inputs[i - 1].focus(); });
      });
      const msg = h('p', { class: 'gbp-status', role: 'status' });
      const open = h('button', { class: 'gbp-btn gbp-btn--wing', type: 'button' }, 'Open the lock');
      open.addEventListener('click', () => {
        const code = inputs.map((x) => x.value).join('');
        const want = room.puzzles.map((p) => p.digit).join('');
        if (code !== want) { msg.textContent = "The lock doesn't move. Check the digits from each puzzle, in order."; return; }
        this.el.classList.add('is-open');
        inputs.forEach((x) => { x.disabled = true; });
        open.disabled = true;
        msg.textContent = 'The lock opens.';
        api.done(lockIdx);
      });
      this.el.append(h('div', { class: 'gbp-lock__row' }, h('div', { class: 'gbp-lock__digits' }, inputs), open), msg, h('p', { class: 'gbp-prompt' }, 'Found so far'), shown);
      this.solve = () => { // playSolved: the found digits go in and the lock opens the usual way
        room.puzzles.forEach((p, i) => { digits[i] = p.digit; inputs[i].value = p.digit; });
        paintFound();
        open.click();
      };
    },
  };

  const reward = {
    label: 'Reward', cta: 'Collect your reward',
    el: h('section', { class: 'gbp-reward' }),
    onShow() {
      if (this.shown) return;
      this.shown = true;
      const res = P.completeEscape(wing.n);
      P.earnCard(room.id);
      const left = 3 - P.latches().length;
      rewardView(this.el, room, wing, next, {
        xp: res.xp,
        head: `Latch ${wing.numeral} is open`,
        sub: left ? `The Black Box has ${left} ${left === 1 ? 'latch' : 'latches'} left.` : 'All three latches are open. The Black Box is waiting.',
      });
    },
  };

  return [...puzzles, lock, reward];
}

/* ---------- Pieces ---------- */

/** One short line from the wall text, with the full text behind "Read more". */
function keyIdea(room) {
  const paras = room.wallText || [];
  if (!paras.length) return null;
  // No regex lookbehind: Safari before 16.4 (older school iPads) can't parse it, which would break the whole panel
  const firstSentence = (p) => (p.match(/^[\s\S]*?[.!?](?=\s+[A-Z<"])/) || [p])[0];
  const lines = [room.keyIdea || firstSentence(paras[0])];
  const more = h('div', { class: 'gbp-more', id: `gbp-more-${room.id.replace('.', '-')}`, hidden: true, 'data-read': '' }, paras.map((p) => h('p', { html: p })));
  const toggle = h('button', { class: 'gbp-more__toggle', type: 'button', 'aria-expanded': 'false', 'aria-controls': more.id }, 'Read more');
  toggle.addEventListener('click', () => {
    const open = more.hidden;
    more.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? 'Show less' : 'Read more';
  });
  return h('div', { class: 'gbp-idea' },
    h('p', { class: 'gbp-idea__label' }, room.type === 'escape' ? 'The setup' : 'Key idea'),
    lines.map((l) => h('p', { class: 'gbp-idea__line', html: l })),
    toggle, more);
}

/** The room's and its lesson's sources, once each, folded away under the exhibit. */
function sourcesList(room, lesson) {
  const seen = new Set();
  const all = [...(room.sources || []), ...(lesson?.sources || [])].filter((s) => {
    const key = (s.url || s.title || '').toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (!all.length) return null;
  return h('details', { class: 'gbp-sources' },
    h('summary', {}, `Sources (${all.length})`),
    h('ol', {}, all.map((s) => h('li', {},
      s.url ? h('a', { href: s.url, rel: 'noopener', target: '_blank' }, s.title) : s.title,
      [s.publisher, s.year].filter(Boolean).map((x) => `, ${x}`).join('')))));
}

/** Big answer buttons. reveal=true marks right and wrong and shows `why`. */
function quiz(q, { reveal, onPick }) {
  const box = h('div', { class: 'gbp-quiz' });
  const list = h('ul', { class: 'gbp-options', role: 'list' });
  // Shown in a random order, so the right answer's place in the data file never gives it away.
  const order = q.options.map((_, i) => i);
  for (let j = order.length - 1; j > 0; j--) { const k = Math.floor(Math.random() * (j + 1)); [order[j], order[k]] = [order[k], order[j]]; }
  const buttons = q.options.map((text) => h('button', { class: 'gbp-option', type: 'button', 'aria-pressed': 'false' },
    h('span', { class: 'gbp-option__key', 'aria-hidden': 'true' }), h('span', { class: 'gbp-option__text' }, text)));
  order.forEach((i, pos) => { buttons[i].firstChild.textContent = String.fromCharCode(65 + pos); });
  buttons.forEach((b, i) => {
    b.addEventListener('click', (e) => {
      buttons.forEach((x) => { x.disabled = true; });
      b.setAttribute('aria-pressed', 'true');
      const press = e.detail ? { x: e.clientX, y: e.clientY } : {}; // keyboard presses gild from the middle
      if (!reveal) { sheen(b); play(b, [{ scale: 1 }, { scale: 0.97, offset: 0.3 }, { scale: 1 }], { duration: 380, easing: EASE.thud }); }
      if (reveal) {
        buttons[q.answer].dataset.result = 'right';
        if (i !== q.answer) { b.dataset.result = 'wrong'; crack(b); gild(buttons[q.answer]); } else gild(b, press.x, press.y);
        box.append(h('div', { class: 'gbp-why', role: 'status', 'data-good': i === q.answer },
          h('strong', {}, i === q.answer ? 'Right.' : 'Not quite.'), ' ', q.why || ''));
      }
      onPick(i);
    });
  });
  order.forEach((i) => list.append(h('li', {}, buttons[i])));
  box.append(h('p', { class: 'gbp-q', 'data-read': '' }, q.q), list);
  return box;
}

/** Try the education agent's generator; fall back to the room's own check. */
async function pickQuestion(room) {
  let record = null;
  try {
    const gen = await import('./learn/generators.js');
    if (typeof gen.record === 'function') record = gen.record;
    const q = typeof gen.generate === 'function' ? gen.generate(room.id) : null;
    if (q && q.q && Array.isArray(q.options) && q.options.length > 1 && Number.isInteger(q.answer) && q.options[q.answer] != null) {
      return { q, record };
    }
  } catch {}
  return { q: room.check, record };
}

async function mountWidget(el, widget, wingN, onDone) {
  let finished = false;
  const ctx = {
    calm: isCalm(),
    wing: wingN,
    complete: (result = {}) => { if (!finished) { finished = true; window.dispatchEvent(new CustomEvent('glassbox:widget', { detail: { type: widget?.type, ...result } })); onDone({ success: true, ...result }); } },
  };
  const owner = current;
  try {
    const mod = await import(`./widgets/${widget.type}.js`);
    if (!owner || owner !== current) return; // the panel closed (or moved on) while the widget loaded
    const cleanup = mod.default(el, widget.config || {}, ctx);
    if (typeof cleanup === 'function') owner.cleanups.push(cleanup);
  } catch (err) {
    console.warn(`Widget "${widget?.type}" isn't ready yet`, err);
    el.replaceChildren(h('div', { class: 'gbp-notice' },
      h('p', {}, 'This exhibit is still being installed.'),
      h('button', { class: 'gbp-btn gbp-btn--ghost', type: 'button', onclick: () => ctx.complete({ success: true }) }, 'Skip it for now')));
  }
}

function rewardView(el, room, wing, next, { xp, head, sub }) {
  const xpEl = h('p', { class: 'gbp-xp', 'aria-label': xp ? `Plus ${xp} XP` : 'No new XP' }, xp ? `+${xp}` : '+0', h('span', {}, 'XP'));
  const card = h('div', { class: 'gbp-card' },
    h('div', { class: 'gbp-card__inner' },
      h('div', { class: 'gbp-card__face gbp-card__face--back', 'aria-hidden': 'true' }, h('span', {}, room.id)),
      h('div', { class: 'gbp-card__face gbp-card__face--front' },
        h('div', { class: 'gbp-card__art', 'data-wing': wing.n, 'aria-hidden': 'true' }), // the wing's pattern (img/cards has no renders)
        h('p', { class: 'gbp-card__id' }, room.id),
        h('p', { class: 'gbp-card__title' }, room.card?.title || room.title),
        h('p', { class: 'gbp-card__text' }, room.card?.back || ''))));

  const done = P.punches(wing.n).length;
  const latch = P.latches().includes(wing.n);
  const ticketName = wing.ticket || (wing.lab ? 'Lab ticket' : wing.upper ? 'Workshop ticket' : `Wing ${wing.numeral} ticket`);
  const ticket = h('div', { class: 'gbp-ticket', 'aria-label': ticketName },
    h('p', { class: 'gbp-ticket__head' }, ticketName),
    h('p', { class: 'gbp-ticket__count' }, `${done} of ${wing.rooms.length} ${wing.lab ? 'stations' : 'rooms'}`),
    h('ol', { class: 'gbp-punches', role: 'list' }, wing.rooms.map((r) => h('li', {
      class: 'gbp-punch',
      'data-done': P.isDone(r.id),
      'data-new': r.id === room.id && !isCalm() ? true : false,
      title: `${r.id} ${r.title}`,
    }, r.id.split('.')[1]))),
    wing.upper ? null : h('p', { class: 'gbp-ticket__latch', 'data-open': latch }, latch ? 'Latch open' : 'Latch shut'));

  const nextBtn = h('button', { class: 'gbp-btn gbp-btn--wing gbp-btn--big', type: 'button', onclick: () => goNext(next?.id) },
    next ? `Next exhibit: ${next.title}` : 'Back to the hall');
  const xpNum = xpEl.firstChild;
  el.replaceChildren(
    h('div', { class: 'gbp-reward__top' },
      xpEl,
      h('div', {},
        h('h3', { class: 'gbp-step__title gbp-step__focus', tabindex: '-1' }, head),
        h('p', { class: 'gbp-prompt' }, sub))),
    h('div', { class: 'gbp-reward__row' }, card, ticket,
      h('div', { class: 'gbp-reward__actions' }, nextBtn,
        h('a', { class: 'gbp-btn gbp-btn--ghost', href: 'passport.html' }, 'Open my passport'))),
    notebook());
  if (xp) countUp(xpNum, xp, { duration: 1100, format: (n) => `+${n}` });
  setTimeout(() => card.setAttribute('data-flipped', ''), isCalm() ? 0 : 500);
  // Once it has turned over, a copy of the card flies into the passport in the header
  if (!isCalm()) setTimeout(() => {
    if (!card.isConnected) return;
    const link = [...document.querySelectorAll('.gb-header a[href="passport.html"], .gb-header [aria-controls]')].find((a) => a.getBoundingClientRect().width);
    flyTo(card, link);
  }, 1500);
}

function notebook() {
  const field = h('input', { class: 'gbp-note__field', type: 'text', maxlength: 400, placeholder: 'One thing to remember', 'aria-label': 'Note for your notebook' });
  const btn = h('button', { class: 'gbp-btn gbp-btn--ghost', type: 'submit' }, 'Save note');
  const form = h('form', { class: 'gbp-note' }, field, btn);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!field.value.trim()) { field.focus(); return; }
    P.addNote(field.value);
    field.value = '';
    toast('Saved to your notebook.');
  });
  return form;
}

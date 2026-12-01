// Freeplay: random questions from every room's predict and check, plus data/questions.json if it exists.
import { h, getJSON } from '../shell.js';

const BEST_KEY = 'glassbox.freeplay';
const main = document.getElementById('main');

let museum;
let deck = [];
let pool = [];
let current = null;
let streak = 0;
let best = readBest();

function readBest() {
  try { return Number(JSON.parse(localStorage.getItem(BEST_KEY) || '{}').best) || 0; } catch { return 0; }
}
function saveBest() {
  try { localStorage.setItem(BEST_KEY, JSON.stringify({ best })); } catch {}
}

init().catch((err) => {
  console.error(err);
  main.replaceChildren(h('section', { class: 'wrap section' },
    h('h1', { class: 'headline' }, "Freeplay couldn't start."),
    h('p', { class: 'lede', style: { marginTop: '1rem' } }, 'Refresh the page to try again.')));
});

async function init() {
  museum = await getJSON('data/museum.json');
  const rooms = museum.wings.flatMap((w) => w.rooms.map((r) => ({ ...r, wing: w.n })));
  const [files, bank] = await Promise.all([
    Promise.allSettled(rooms.map((r) => getJSON(`data/rooms/${r.id}.json`))),
    getJSON('data/questions.json').catch(() => []),
  ]);
  files.forEach((res) => {
    if (res.status !== 'fulfilled') return;
    const room = res.value;
    for (const q of [room.predict, room.check]) if (valid(q)) pool.push({ ...q, room: room.id });
  });
  if (Array.isArray(bank)) bank.filter(valid).forEach((q) => pool.push(q));
  pool = pool.filter((q) => roomInfo(q.room));

  if (!pool.length) {
    main.replaceChildren(h('section', { class: 'wrap section' },
      h('h1', { class: 'headline' }, 'No questions on the shelves yet.'),
      h('p', { class: 'lede', style: { marginTop: '1rem' } }, 'Freeplay draws from the rooms. Come back once the exhibits are installed.'),
      h('p', { style: { marginTop: '2rem' } }, h('a', { class: 'btn', href: 'index.html' }, 'Go to the lobby'))));
    return;
  }
  next();
}

const valid = (q) => q && q.q && Array.isArray(q.options) && q.options.length > 1 && Number.isInteger(q.answer);

function roomInfo(id) {
  for (const w of museum.wings) {
    const r = w.rooms.find((x) => x.id === id);
    if (r) return { ...r, wing: w };
  }
  return null;
}

/** Draw without repeats until the deck runs out, then reshuffle (never the same question twice in a row). */
function draw() {
  if (!deck.length) {
    deck = pool.slice();
    for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    if (deck.length > 1 && deck[deck.length - 1] === current) deck.unshift(deck.pop());
  }
  return deck.pop();
}

let first = true;
function next() {
  current = draw();
  render(current);
  if (!first) main.querySelector('.quiz__option')?.focus({ preventScroll: true });
  first = false;
}

function render(q) {
  const info = roomInfo(q.room);
  document.body.dataset.wing = info.wing.n;

  const feedback = h('div', { class: 'fp-after', hidden: true });
  const buttons = q.options.map((text, i) => h('button', { class: 'quiz__option', type: 'button', 'aria-pressed': 'false' },
    h('span', { class: 'quiz__key', 'aria-hidden': 'true' }, String.fromCharCode(65 + i)), h('span', {}, text)));

  buttons.forEach((b, i) => b.addEventListener('click', () => {
    buttons.forEach((x) => { x.disabled = true; });
    b.setAttribute('aria-pressed', 'true');
    buttons[q.answer].dataset.result = 'right';
    const right = i === q.answer;
    if (!right) b.dataset.result = 'wrong';
    streak = right ? streak + 1 : 0;
    if (streak > best) { best = streak; saveBest(); }
    scoreboard.replaceWith(scoreboard = board());
    const nextBtn = h('button', { class: 'btn btn--wing', type: 'button', onclick: next }, 'Next question');
    feedback.replaceChildren(
      h('p', { class: 'quiz__feedback', role: 'status' },
        h('strong', {}, right ? 'Right. ' : 'Not quite. '),
        q.why || `The answer: ${q.options[q.answer]}.`),
      h('div', { class: 'btn-row' }, nextBtn,
        h('a', { class: 'btn btn--ghost', href: `room.html?id=${info.id}` }, `Visit room ${info.id}`)));
    feedback.hidden = false;
    nextBtn.focus({ preventScroll: true });
  }));

  let scoreboard = board();
  const art = h('div', { class: 'fp-object' });
  const img = h('img', { src: info.wing.object, alt: info.wing.objectAlt || '', decoding: 'async' });
  img.addEventListener('error', () => { img.remove(); art.classList.add('fp-object--plain'); });
  art.append(img, h('span', { class: 'fp-object__wing' }, `Wing ${info.wing.numeral}`));

  main.replaceChildren(h('section', { class: 'wrap fp' },
    h('div', { class: 'fp-head' },
      h('div', {}, h('h1', { class: 'headline' }, 'Freeplay'),
        h('p', { class: 'fp-intro' }, `Questions from every room, in random order. ${pool.length} on the shelves.`)),
      scoreboard),
    h('div', { class: 'fp-stage' },
      h('div', { class: 'fp-card' },
        h('p', { class: 'fp-source' }, h('a', { href: `room.html?id=${info.id}` }, `From room ${info.id}`), h('span', {}, ` ${info.title}`)),
        h('div', { class: 'quiz' },
          h('p', { class: 'quiz__q', 'data-read': '' }, q.q),
          h('ul', { class: 'quiz__options', role: 'list' }, buttons.map((b) => h('li', {}, b))),
          feedback)),
      art)));
}

function board() {
  return h('dl', { class: 'fp-board', 'aria-live': 'polite' },
    h('div', { class: 'fp-board__item' }, h('dt', {}, 'Streak'), h('dd', {}, String(streak))),
    h('div', { class: 'fp-board__item fp-board__item--best' }, h('dt', {}, 'Best'), h('dd', {}, String(best))));
}

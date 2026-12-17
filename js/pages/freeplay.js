// Freeplay: an arcade hall of generated questions. Five games and the Menagerie, a mastery board, local XP.
import { h, getJSON, isCalm, exhibits } from '../shell.js';
import { generate, rng } from '../learn/generators.js';
import * as M from '../learn/mastery.js';
import * as P from '../progress.js';
import { get as setting } from '../settings.js';
import { gild, crack } from '../motion.js';
import { run as arcade, record as arcadeRecord } from './arcade.js';

const main = document.getElementById('main');
// The Boss round timer, unless Calm mode or the visitor's setting turns it off.
const BOSS_SECONDS = 20;
const MODES = {
  endless: { name: 'Endless', line: 'Questions until you miss.', tone: 'green' },
  review: { name: 'Review', line: 'Rooms due today, then your weakest.', tone: 'blue' },
  daily: { name: 'Daily', line: 'Five questions, same for everyone.', tone: 'lamp' },
  boss: { name: 'Boss round', line: 'Ten fast questions, every wing.', tone: 'ink' },
  relic: { name: 'Relic rush', line: 'Pick the true relic before the gallery closes.', tone: 'gilt' },
  menagerie: { name: 'The Menagerie', line: 'Raise creatures with real neural network brains.', tone: 'peridot' },
};

let museum, bank = [];
let game = null;   // { mode, room?, total?, i, score, streak, results: [], timer }
let stopArcade = null; // set while Relic rush runs (js/pages/arcade.js)
let noTimer = isCalm() || !setting('bossTimer');

// Today as YYYY-MM-DD, the key the daily challenge is saved under.
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
// Any exhibit by id (wing rooms, the Tool Gallery, Lab stations, Workshop rooms), with its wing number, from museum.json.
let rooms = [];
const roomOf = (id) => rooms.find((r) => r.id === id && r.kind !== 'escape');
const pctText = (x) => `${Math.round(x * 100)}%`;

init().catch((err) => {
  console.error(err);
  main.replaceChildren(h('section', { class: 'wrap section' },
    h('h1', { class: 'headline' }, "Freeplay couldn't start."),
    h('p', { class: 'lede' }, 'Refresh the page to try again.')));
});

// Load the index and the question bank, drop any question with a broken shape, then honour a deep link.
async function init() {
  museum = await getJSON('data/museum.json');
  rooms = exhibits(museum);
  const raw = await getJSON('data/questions.json').catch(() => []);
  bank = (Array.isArray(raw) ? raw : []).filter((q) => q && q.q && Array.isArray(q.options) && q.options.length > 1 && Number.isInteger(q.answer) && roomOf(q.room));
  document.addEventListener('keydown', onKey);
  // Deep links: freeplay.html?mode=daily, or ?room=I.4 to drill one room
  const params = new URLSearchParams(location.search);
  if (roomOf(params.get('room'))) start('endless', params.get('room'));
  else if (MODES[params.get('mode')]) start(params.get('mode'));
  else hall();
}

/* ---------- The hall: pick a game, see your mastery ---------- */
// The hall: four cabinets, the timer switch and the mastery board.
function hall() {
  stopTimer();
  stopArcade?.();
  game = null;
  delete document.body.dataset.wing;
  const doneToday = M.daily(today());
  const relicBest = arcadeRecord().best;
  const cabinets = Object.entries(MODES).map(([id, m]) => {
    const meta = id === 'endless' ? `Best streak ${M.best()}`
      : id === 'review' ? (M.dueRooms(P.finishedAt()).length ? `${M.dueRooms(P.finishedAt()).length} due today` : `Nothing due. Weakest: ${M.reviewQueue(2).join(', ')}`)
      : id === 'daily' ? (doneToday != null ? `Today: ${doneToday} of 5` : 'Not played today')
      : id === 'relic' ? (relicBest ? `Best ${relicBest} points` : noTimer ? 'Three cracks, no clock' : '60-second clock')
      : id === 'menagerie' ? (({ used, cap }) => `${used} of ${cap} XP today`)(P.practiceToday('menagerie'))
      : noTimer ? 'Timer off' : '20-second timer';
    return h('button', { class: `fp-cab fp-cab--${m.tone}`, type: 'button', 'data-tilt': '', onclick: () => start(id) },
      h('span', { class: 'fp-cab__name' }, m.name),
      h('span', { class: 'fp-cab__line' }, m.line),
      h('span', { class: 'fp-cab__meta' }, meta));
  });
  const calm = h('input', { type: 'checkbox', id: 'fp-notimer' });
  calm.checked = noTimer;
  calm.addEventListener('change', () => { noTimer = calm.checked; hall(); document.getElementById('fp-notimer')?.focus(); });

  main.replaceChildren(h('section', { class: 'wrap fp' },
    h('div', { class: 'fp-top' },
      h('div', {},
        h('h1', { class: 'fp-title' }, 'Freeplay'),
        h('p', { class: 'fp-sub' }, 'Questions from every exhibit, the Lab included.')),
      h('dl', { class: 'fp-stats' },
        stat('Practice XP today', `${P.practiceToday().used} of ${P.PRACTICE_CAP}`), stat('Mastery', pctText(M.average(M.ROOMS))))),
    h('div', { class: 'fp-cabs' }, cabinets),
    h('label', { class: 'fp-calm', for: 'fp-notimer' }, calm, ' Boss round and Relic rush without the clock'),
    h('h2', { class: 'fp-h2' }, 'Your mastery'),
    h('div', { class: 'fp-board' }, [...museum.wings, ...(museum.workshop ? [museum.workshop] : [])].map(wingPanel))));
}

const xpToday = () => `${P.practiceToday().used} of ${P.PRACTICE_CAP} XP today`;
const stat = (label, value) => h('div', { class: 'fp-stat' }, h('dt', {}, label), h('dd', {}, String(value)));

function meter(x, label) {
  return h('span', { class: 'fp-meter', role: 'img', 'aria-label': `${label}: ${pctText(x)} mastered` },
    h('span', { class: 'fp-meter__fill', style: { width: pctText(x) } }));
}

function wingPanel(w) {
  const ids = w.rooms.map((r) => r.id);
  const avg = M.average(ids);
  return h('section', { class: 'fp-wing', 'data-wing': w.n },
    h('div', { class: 'fp-wing__head' },
      h('h3', {}, `Wing ${w.numeral}`, h('span', {}, w.name)),
      h('strong', {}, pctText(avg))),
    meter(avg, `Wing ${w.numeral}`),
    h('ul', { class: 'fp-rooms', role: 'list' }, w.rooms.map((r) => h('li', {},
      h('button', { class: 'fp-room', type: 'button', onclick: () => start('endless', r.id), 'aria-label': `Practice ${r.id} ${r.title}, ${pctText(M.mastery(r.id))} mastered` },
        h('span', { class: 'fp-room__id' }, r.id),
        h('span', { class: 'fp-room__title' }, r.title),
        meter(M.mastery(r.id), r.id))))));
}

/* ---------- Games ---------- */
function start(mode, room = null) {
  if (mode === 'menagerie') { location.href = 'menagerie.html'; return; }
  if (mode === 'relic') {
    game = null;
    stopArcade = arcade(main, { question: () => questionFor(M.ROOMS[Math.floor(Math.random() * M.ROOMS.length)]), roomOf, back: hall, noTimer });
    return;
  }
  game = { mode, room, i: 0, score: 0, streak: 0, results: [], xp: 0, total: mode === 'daily' ? 5 : mode === 'boss' ? 10 : null };
  if (mode === 'daily') {
    const r = rng(`daily-${today()}`);
    const pick = (a) => a[Math.floor(r() * a.length)];
    const wings = museum.wings;
    game.plan = [0, 1, 2, 0, 1].map((k, i) => ({ room: pick(wings[(k + Math.floor(r() * 3)) % 3].rooms).id, seed: `daily-${today()}-${i}` }));
  }
  if (mode === 'review') {
    // The daily review: up to five rooms that are due today. With none due, practice the weakest rooms.
    const due = M.dueRooms(P.finishedAt()).slice(0, 5);
    if (due.length) { game.plan = due.map((id) => ({ room: id })); game.total = due.length; }
  }
  if (mode === 'boss') {
    const all = M.ROOMS.slice().sort(() => Math.random() - 0.5);
    game.plan = all.slice(0, 10).map((id) => ({ room: id }));
  }
  ask();
}

function nextQuestion() {
  const g = game;
  if (g.plan) { const p = g.plan[g.i]; return questionFor(p.room, p.seed); }
  if (g.room) return questionFor(g.room);
  if (g.mode === 'review') { const q = M.reviewQueue(3); return questionFor(q[Math.floor(Math.random() * q.length)]); }
  return questionFor(M.ROOMS[Math.floor(Math.random() * M.ROOMS.length)]);
}

// A question for one room: sometimes from the written bank, otherwise generated.
// Rooms with no generator (the Tool Gallery, the Lab) always use the bank. A seed keeps the daily set the same for everyone.
function questionFor(room, seed) {
  const r = seed ? rng(`${seed}-bank`) : Math.random;
  const pool = bank.filter((b) => b.room === room);
  const fromBank = () => {
    const b = pool[Math.floor(r() * pool.length)];
    const order = b.options.map((_, i) => i);
    for (let j = order.length - 1; j > 0; j--) { const k = Math.floor(r() * (j + 1)); [order[j], order[k]] = [order[k], order[j]]; }
    return { ...b, options: order.map((i) => b.options[i]), answer: order.indexOf(b.answer), why: b.why || `The answer: ${b.options[b.answer]}.` };
  };
  if (pool.length && r() < 0.3) return fromBank();
  return generate(room, { seed }) || (pool.length ? fromBank() : generate('I.1', { seed }));
}

function ask() {
  stopTimer();
  const q = nextQuestion();
  const r = roomOf(q.room);
  document.body.dataset.wing = r.wing;
  game.q = q;
  game.answered = false;

  const buttons = q.options.map((text, i) => h('button', { class: 'quiz__option', type: 'button', 'aria-pressed': 'false', onclick: () => answer(i) },
    h('span', { class: 'quiz__key', 'aria-hidden': 'true' }, String.fromCharCode(65 + i)), h('span', {}, text)));
  game.buttons = buttons;
  game.after = h('div', { class: 'fp-after', hidden: true });
  game.clock = h('div', { class: 'fp-clock', hidden: !(game.mode === 'boss' && !noTimer) }, h('span', { class: 'fp-clock__fill' }));

  const count = game.total ? `${game.i + 1} of ${game.total}` : `Streak ${game.streak}`;
  main.replaceChildren(h('section', { class: 'wrap fp fp--play' },
    h('div', { class: 'fp-bar' },
      h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: hall }, 'Back to the hall'),
      h('span', { class: 'fp-bar__mode' }, game.room ? `${MODES.endless.name}: room ${game.room}` : MODES[game.mode].name),
      h('span', { class: 'fp-bar__count', 'aria-live': 'polite' }, count),
      h('span', { class: 'fp-bar__xp' }, xpToday())),
    game.clock,
    h('div', { class: 'fp-play' },
      h('a', { class: 'fp-plate', href: `room.html?id=${q.room}`, 'aria-label': `From room ${q.room}, ${r.title}. Visit the room.` },
        h('span', { class: 'fp-plate__id' }, q.room),
        h('span', { class: 'fp-plate__title' }, r.title),
        q.concept && h('span', { class: 'fp-plate__concept' }, q.concept)),
      h('div', { class: 'fp-card quiz' },
        h('p', { class: 'quiz__q', 'data-read': '' }, q.q),
        h('ul', { class: 'quiz__options', role: 'list' }, buttons.map((b) => h('li', {}, b))),
        game.after))));
  buttons[0]?.focus({ preventScroll: true });
  if (game.mode === 'boss' && !noTimer) startTimer();
}

function answer(i) {
  if (!game || game.answered) return;
  game.answered = true;
  stopTimer();
  const q = game.q, right = i === q.answer;
  game.buttons.forEach((b) => { b.disabled = true; });
  if (i >= 0) game.buttons[i].setAttribute('aria-pressed', 'true');
  game.buttons[q.answer].dataset.result = 'right';
  if (!right && i >= 0) game.buttons[i].dataset.result = 'wrong';
  gild(game.buttons[q.answer]); // gold leaf on the right answer, a crack through a wrong one
  if (!right && i >= 0) crack(game.buttons[i]);

  M.record(q.room, right);
  window.dispatchEvent(new CustomEvent('glassbox:answer', { detail: { room: q.room, correct: right, source: 'freeplay' } }));
  game.results.push(right);
  game.streak = right ? game.streak + 1 : 0;
  let gained = 0;
  if (right) {
    game.score += 1;
    gained = P.addPracticeXp((game.mode === 'boss' ? 15 : 10) + Math.min(game.streak - 1, 5) * 2);
    M.addXp(gained);
    game.xp += gained;
  }
  const newBest = !game.total && M.setBest(game.streak);
  const count = main.querySelector('.fp-bar__count');
  if (count && !game.total) count.textContent = `Streak ${game.streak}`;
  const xpEl = main.querySelector('.fp-bar__xp');
  if (xpEl) xpEl.textContent = xpToday();

  const last = game.total && game.i + 1 >= game.total;
  const nextBtn = h('button', { class: 'btn btn--wing', type: 'button', onclick: advance }, last ? 'See your score' : 'Next question');
  game.after.replaceChildren(
    h('p', { class: `fp-verdict fp-verdict--${right ? 'right' : 'wrong'}`, role: 'status' },
      i < 0 ? 'Time is up.' : right ? 'Right.' : 'Not quite.',
      gained ? h('span', {}, ` +${gained} XP`) : right && !P.practiceToday().left ? h('span', {}, ' Today\'s practice XP is full. Answers still build mastery.') : null,
      newBest ? h('span', {}, ' New best streak.') : null),
    h('p', { class: 'fp-why' }, q.why),
    h('div', { class: 'btn-row' }, nextBtn));
  game.after.hidden = false;
  nextBtn.focus({ preventScroll: true });
}

function advance() {
  if (!game) return;
  game.i += 1;
  if (game.total && game.i >= game.total) return finish();
  ask();
}

function finish() {
  stopTimer();
  const g = game;
  let bonus = 0;
  if (g.mode === 'daily') {
    if (M.daily(today()) == null) { bonus = P.addPracticeXp(25); M.addXp(bonus); }
    M.setDaily(today(), g.score);
  }
  delete document.body.dataset.wing;
  const again = h('button', { class: 'btn', type: 'button', onclick: () => start(g.mode) }, g.mode === 'daily' ? 'Play today\'s set again' : 'Play again');
  main.replaceChildren(h('section', { class: 'wrap fp fp--end' },
    h('p', { class: 'fp-sub' }, MODES[g.mode].name),
    h('h1', { class: 'fp-score' }, `${g.score} of ${g.total}`),
    h('ol', { class: 'fp-dots', 'aria-label': 'Your answers in order' }, g.results.map((ok, i) => h('li', { class: ok ? 'is-right' : 'is-wrong' }, h('span', { class: 'visually-hidden' }, `Question ${i + 1}: ${ok ? 'right' : 'wrong'}`)))),
    h('p', { class: 'fp-sub' }, `+${g.xp + bonus} XP${bonus ? `, with ${bonus} for today's first run` : ''}.${g.mode === 'daily' ? ' New set tomorrow.' : ''}`),
    h('div', { class: 'btn-row' }, again,
      h('button', { class: 'btn btn--ghost', type: 'button', onclick: () => start('review') }, 'Review weak rooms'),
      h('button', { class: 'btn btn--ghost', type: 'button', onclick: hall }, 'Back to the hall'))));
  again.focus({ preventScroll: true });
}

/* ---------- Boss timer ---------- */
function startTimer() {
  const end = Date.now() + BOSS_SECONDS * 1000;
  const fill = game.clock.querySelector('.fp-clock__fill');
  game.timer = setInterval(() => {
    const left = Math.max(0, end - Date.now());
    fill.style.width = `${(left / (BOSS_SECONDS * 1000)) * 100}%`;
    game.clock.dataset.low = left < 5000 ? 'true' : 'false';
    if (left <= 0) answer(-1);
  }, 100);
}
function stopTimer() { if (game?.timer) { clearInterval(game.timer); game.timer = null; } }

/* ---------- Keyboard: 1-4 or A-D answers, Enter goes on ---------- */
function onKey(e) {
  if (!game || e.metaKey || e.ctrlKey || e.altKey || /input|textarea|select/i.test(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  const idx = '1234'.indexOf(k) >= 0 ? '1234'.indexOf(k) : 'abcd'.indexOf(k);
  if (!game.answered && idx >= 0 && idx < (game.buttons?.length ?? 0)) { e.preventDefault(); answer(idx); }
}

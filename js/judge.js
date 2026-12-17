// Judge tour: ?judge=1 on any page walks a judge through the museum in about five minutes.
// It saves the visitor's own progress, loads sample progress so every screen has something to show,
// and puts the real progress back when the tour ends (or the next time a page loads, if the tab closed).
// shell.js loads this file only when a tour is running or ?judge= is in the URL.
import { h, toast } from './shell.js';
import * as P from './progress.js';
import * as M from './learn/mastery.js';

const SESSION = 'glassbox.judge';         // sessionStorage: the stop this tab is on
const BACKUP = 'glassbox.judge.backup';   // localStorage: the visitor's own progress while the tour runs
const KEYS = ['glassbox.v1', 'glassbox.mastery', 'glassbox.achievements'];

const STOPS = [
  { url: 'index.html', title: 'The 3D museum', area: 'Start here',
    text: 'Click the floor to walk, or open the exhibit list. An exhibit opens as a glass panel over the hall. Without 3D, the same museum runs on the classic page.' },
  { url: 'auditorium.html', title: 'The Auditorium', area: 'Fundamental AI concepts',
    text: 'A guided film on a theatre stage. Your own question is carved in stone and carried through tokens, meaning, attention, layers and prediction, then a timed check for a made-up claim. Hover the bottom edge for player controls; Esc leaves.' },
  { url: 'menagerie.html?demo=first', title: 'The Menagerie', area: 'Fundamental AI concepts, hands on',
    text: 'The flagship game, with no quiz in it. Read one letter, watch three creatures, and press and hold in a room to lead one for a moment (or press 1, 2 or 3 and hold an arrow key). Then pick the one the others should learn from. The game works out what you want from your picks and your leading, the way chatbots are tuned, and real neural networks practise for it. This runs in memory; See the full game opens the workbench and the brain bench.' },
  { url: 'room.html?id=I.4', title: 'A room: how chatbots write', area: 'Fundamental AI concepts',
    text: 'Every room runs Guess, Learn, Try it, Check and Reward. Learn has an article, a video and a comic. Sources are listed under the exhibit.' },
  { url: 'room.html?id=L.1', title: 'The Lab: teach a camera', area: 'Fundamental AI concepts, hands on',
    text: 'Students train a real image model in the browser with a webcam or a drawing pad. Nothing is uploaded.' },
  { url: 'room.html?id=II.T', title: 'The tool gallery', area: 'Practical AI tools and techniques',
    text: 'Nine real tools compared on cost, age limits, privacy and citations, then matched to five school jobs, including jobs where no AI is the right answer.' },
  { url: 'room.html?id=III.1', title: 'The line', area: 'Ethical AI usage',
    text: 'A branching story about where help turns into cheating. Each ending explains why.' },
  { url: 'room.html?id=I.E', title: 'An escape room', area: 'Gamification',
    text: 'Three puzzles, a lock, and a latch on the Black Box. It opens after four rooms in its wing, so the puzzles test what those rooms taught.' },
  { url: 'passport.html#pb-title', title: 'My progress', area: 'Progress tracking',
    text: 'The three required areas, a study streak, the next step, accuracy over two weeks and mastery by room. This is sample progress; yours comes back when the tour ends.' },
  { url: 'freeplay.html', title: 'Freeplay', area: 'Practice',
    text: 'Weak rooms come back on a spaced schedule, plus a daily set and a timed boss round. Practice XP is capped at 100 a day, so rank reflects learning, not grinding.' },
  { url: 'plaques.html', title: 'Hall of Honors', area: 'Gamification',
    text: '34 plaques in four tiers, nine of them secret, several hidden in the 3D museum.' },
  { url: 'trip.html?demo=1', title: 'Field trips', area: 'For teachers',
    text: 'A teacher shares a six-letter code. Students join with a nickname, no accounts, and the roster fills in live, with a list of rooms where students got stuck.' },
  { url: 'desk.html#why', title: 'The Visitor Desk', area: 'Research and documentation',
    text: 'Why each feature exists, with citations, the AI4K12 map, every source, the work log and the required forms.' },
];

const read = (store, key) => { try { return store.getItem(key); } catch { return null; } };
const write = (store, key, value) => { try { if (value == null) store.removeItem(key); else store.setItem(key, value); } catch {} };

/* ---------- Start and end ---------- */

function start() {
  if (!read(localStorage, BACKUP)) write(localStorage, BACKUP, JSON.stringify(Object.fromEntries(KEYS.map((k) => [k, read(localStorage, k)]))));
  seed();
  go(0);
}

function restore() {
  const raw = read(localStorage, BACKUP);
  if (raw) {
    try { Object.entries(JSON.parse(raw)).forEach(([k, v]) => write(localStorage, k, v)); } catch {}
    write(localStorage, BACKUP, null);
  }
  write(sessionStorage, SESSION, null);
}

function end() {
  restore();
  location.href = 'index.html';
}

function go(i) {
  write(sessionStorage, SESSION, String(i));
  location.href = STOPS[i].url;
}

// Sample progress: most of Wing I with its latch, a few rooms in each other wing, two weeks of practice.
function seed() {
  KEYS.forEach((k) => write(localStorage, k, null));
  const rooms = [['I.1', 1, 1], ['I.2', 1, 1], ['I.3', 0, 1], ['I.4', 1, 1], ['I.5', 1, 0], ['I.6', 0, 1], ['II.1', 1, 1], ['II.2', 0, 1], ['II.T', 1, 1], ['III.1', 1, 0], ['III.5', 0, 1], ['L.1', 1, 1]];
  rooms.forEach(([id, predict, check]) => { P.completeRoom(id, { predictCorrect: !!predict, checkCorrect: !!check }); P.earnCard(id); });
  P.completeEscape(1);
  P.earnCard('I.E');
  P.addNote('A chatbot picks one likely word at a time. Temperature decides how often it takes a less likely one.');
  P.addNote('Ask for a hint, not the answer, or the AI gets the practice instead of me.');
  // Answers spread over the last 12 days, a little better each day.
  const answers = ['I.1', 'I.2', 'I.4', 'I.6', 'II.1', 'II.2', 'III.1', 'III.5', 'I.3', 'I.5'];
  answers.forEach((id, i) => { M.record(id, i % 4 !== 0); M.record(id, true); });
  try {
    const m = JSON.parse(localStorage.getItem('glassbox.mastery'));
    for (let d = 1; d <= 12; d++) {
      if (d === 5 || d === 9) continue; // a couple of days off, like a real student
      const seen = 4 + (d % 3);
      m.days[new Date(Date.now() - d * 86400000).toLocaleDateString('en-CA')] = [Math.round(seen * (0.55 + (12 - d) * 0.03)), seen];
    }
    localStorage.setItem('glassbox.mastery', JSON.stringify(m));
  } catch {}
}

/* ---------- The tour card ---------- */

function card(i) {
  const stop = STOPS[i];
  const here = new URL(stop.url, location.href);
  const onPage = here.pathname === location.pathname && [...here.searchParams].every(([k, v]) => new URLSearchParams(location.search).get(k) === v);
  const body = h('div', { class: 'judge__body' },
    h('p', { class: 'judge__area' }, stop.area),
    h('h2', { class: 'judge__title' }, stop.title),
    h('p', { class: 'judge__text' }, stop.text),
    onPage ? null : h('p', { class: 'judge__text' }, h('a', { href: stop.url }, 'Go back to this stop')));
  const last = i === STOPS.length - 1;
  const box = h('aside', { class: 'judge', 'aria-label': 'Judge tour' },
    h('div', { class: 'judge__head' },
      h('p', { class: 'judge__count' }, `Judge tour, stop ${i + 1} of ${STOPS.length}`),
      h('button', { class: 'judge__hide', type: 'button', onclick: () => toggle(body.hidden) })),
    body);
  // Smaller screens start folded so the card never covers a room's Continue button.
  const toggle = (open) => {
    body.hidden = !open;
    const btn = box.querySelector('.judge__hide');
    btn.setAttribute('aria-expanded', String(open));
    btn.textContent = open ? 'Hide' : 'Show';
  };
  const foot = h('div', { class: 'judge__foot' },
    h('button', { class: 'btn btn--ghost btn--small', type: 'button', disabled: i === 0, onclick: () => go(i - 1) }, 'Back'),
    last
      ? h('button', { class: 'btn btn--small', type: 'button', onclick: end }, 'End the tour')
      : h('button', { class: 'btn btn--small', type: 'button', onclick: () => go(i + 1) }, 'Next stop'),
    last ? null : h('button', { class: 'judge__end', type: 'button', onclick: end }, 'End tour'));
  box.append(foot);
  toggle(!matchMedia('(max-width: 1279px)').matches);
  document.body.append(box);
}

/* ---------- On every page load ---------- */

const param = new URLSearchParams(location.search).get('judge');
const at = read(sessionStorage, SESSION);
if (param === 'off') end();
else if (param === '1' && at == null) start();
else if (at != null && STOPS[Number(at)]) card(Number(at));
else if (read(localStorage, BACKUP)) {
  // The tab running the tour was closed: put the visitor's own progress back.
  // shortcut: a second tab opened during a tour also ends it; track the tour's tab id if judges use two tabs.
  restore();
  toast('The judge tour ended. Your own progress is back.');
  setTimeout(() => location.reload(), 1200);
}

// Teacher page: email-link sign-in, trips, live roster grid, Lost & Found, house rules, uploads, exhibit review.
// ?demo=1 opens the seeded demo trip with no login, for judges.
import { h, getJSON, toast, exhibits } from '../shell.js';
import * as S from '../supabase.js';
import { exhibitCard } from './trip-student.js';
import { classBoard } from './classboard.js';

const main = document.getElementById('main');
const isDemo = new URLSearchParams(location.search).has('demo');
let museum;
let stopWatch;

start();

// Demo first, then the teacher's session, then the sign-in form.
async function start() {
  main.replaceChildren(h('section', { class: 'wrap section' }, h('p', { class: 'small' }, 'Opening the teacher desk…')));
  try {
    museum = await getJSON('data/museum.json');
    if (isDemo) return dashboard(await S.demoTrip(), { demo: true });
    const session = await S.teacherSession();
    if (!session) return signIn();
    return trips(session);
  } catch (err) {
    main.replaceChildren(h('section', { class: 'wrap section trip-wrap' },
      h('div', { class: 'notice notice--lamp' }, h('p', {}, err.message),
        h('p', { style: { marginTop: '1rem' } }, h('a', { href: 'index.html' }, 'Keep exploring the museum')))));
  }
}

// A room's title and wing from the museum index, with the id as a fallback.
const roomInfo = (id) => exhibits(museum).find((r) => r.id === id) || { id, title: id, wing: 1 };

// A sign-in link by email: no password to make up or forget.
function signIn() {
  const email = h('input', { type: 'email', required: true, autocomplete: 'email', placeholder: 'you@school.org' });
  const msg = h('p', { class: 'trip-msg', role: 'status' });
  const btn = h('button', { class: 'btn', type: 'submit' }, 'Email me a sign-in link');
  const f = h('form', { class: 'trip-form' }, h('label', { class: 'field' }, h('span', {}, 'School email'), email), btn, msg);
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    btn.disabled = true; msg.textContent = 'Sending…';
    try { await S.sendTeacherLink(email.value); msg.textContent = 'Check your email for a sign-in link. It opens this page.'; }
    catch (err) { msg.textContent = err.message; btn.disabled = false; }
  });
  main.replaceChildren(h('section', { class: 'wrap section trip-wrap' }, h('div', { class: 'trip-pass' },
    h('h1', { class: 'headline' }, 'Run a field trip'),
    h('p', { class: 'lede' }, 'Share a code and see which rooms each student finishes. Students don\'t need accounts.'),
    f,
    h('p', { class: 'small' }, h('a', { href: 'trip.html?demo=1' }, 'See a demo trip with sample students')))));
}

// The teacher's trips, and the form that makes the next one.
async function trips(session) {
  const list = await S.myTrips();
  const all = exhibits(museum);
  const groups = [...museum.wings.map((w) => ({ n: w.n, label: `Wing ${w.numeral}: ${w.name}` })), ...(museum.lab ? [{ n: 4, label: museum.lab.name }] : []), ...(museum.workshop ? [{ n: 5, label: museum.workshop.name }] : [])];
  const routeBoxes = groups.map((w) => h('fieldset', { class: 'trip-route-pick', 'data-wing': w.n },
    h('legend', {}, w.label),
    all.filter((r) => r.wing === w.n).map((r) => h('label', {}, h('input', { type: 'checkbox', value: r.id, checked: ['I.4', 'II.1', 'III.5'].includes(r.id) }), ` ${r.id} ${r.title}`))));
  const name = h('input', { required: true, maxlength: 80, placeholder: '3rd period, AI unit' });
  const rules = h('textarea', { rows: 4, placeholder: 'One rule per line, e.g. Say when you used AI and how.' });
  const msg = h('p', { class: 'trip-msg', role: 'status' });
  const f = h('form', { class: 'trip-form trip-form--wide' },
    h('label', { class: 'field' }, h('span', {}, 'Trip name'), name),
    h('div', { class: 'field' }, h('span', {}, 'Route'), h('div', { class: 'trip-route-grid' }, routeBoxes)),
    h('label', { class: 'field' }, h('span', {}, 'House rules'), rules),
    h('button', { class: 'btn btn--wing', type: 'submit' }, 'Create the trip'), msg);
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const route = [...f.querySelectorAll('input[type=checkbox]:checked')].map((c) => c.value);
    if (!name.value.trim()) { msg.textContent = 'Give the trip a name.'; return; }
    if (!route.length) { msg.textContent = 'Pick at least one room for the route.'; return; }
    try {
      const trip = await S.createTrip(name.value.trim(), route, rules.value.split('\n').map((s) => s.trim()).filter(Boolean));
      dashboard(trip);
    } catch (err) { msg.textContent = err.message; }
  });
  const signOut = h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: async () => { await S.signOut(); signIn(); } }, 'Sign out');
  main.replaceChildren(h('section', { class: 'wrap section' },
    h('div', { class: 'trip-head' }, h('h1', { class: 'headline' }, 'Your field trips'), h('p', { class: 'small' }, `Signed in as ${session.user.email} `, signOut)),
    list.length ? h('ul', { class: 'trip-list' }, list.map((t) => h('li', {},
      h('button', { class: 'trip-list__item', type: 'button', onclick: () => dashboard(t) },
        h('span', { class: 'trip-list__code' }, t.code), h('span', {}, t.name))))) : h('p', { class: 'lede' }, 'No trips yet. Make your first one below.'),
    h('h2', { class: 'subhead', style: { marginTop: '3rem' } }, 'New trip'), f));
}

// One trip: the live roster, Lost and Found, house rules and exhibit review.
async function dashboard(trip, { demo = false } = {}) {
  if (!trip) throw new Error('The demo trip isn\'t set up yet.');
  stopWatch?.();
  const grid = h('div', { class: 'trip-grid-wrap' });
  const lost = h('div', { class: 'trip-lost' });
  const exhibitsBox = h('div', {});
  const boardBox = h('section', { class: 'cb cb--teacher' });
  let refreshBoard = () => {};

  let people = [];
  async function refresh() {
    people = await S.roster(trip.id);
    grid.replaceChildren(rosterGrid(trip, people));
    lost.replaceChildren(lostAndFound(trip, people));
    refreshBoard();
  }

  // The teacher sets how many rooms the whole class should finish together.
  const goalForm = demo ? null : (() => {
    const input = h('input', { type: 'number', min: 1, max: 10000, value: trip.class_goal ?? 50, class: 'input cb-goal-input', 'aria-label': 'Class goal in rooms' });
    const save = h('button', { class: 'btn btn--small', type: 'button' }, 'Set class goal');
    save.addEventListener('click', async () => {
      const n = Math.round(Number(input.value));
      if (!(n >= 1 && n <= 10000)) { toast('Pick a class goal between 1 and 10,000 rooms.'); return; }
      try { await S.updateTrip(trip.id, { class_goal: n }); trip.class_goal = n; toast(`Class goal set to ${n} rooms.`); refreshBoard(); }
      catch (err) { toast(err.message); }
    });
    return h('div', { class: 'cb-goal-form' }, input, save);
  })();

  main.replaceChildren(h('section', { class: 'wrap section' },
    demo ? h('p', { class: 'notice notice--lamp trip-demo-note' }, 'Demo trip with made-up students.') : null,
    h('div', { class: 'trip-head' },
      h('div', {}, h('h1', { class: 'headline' }, trip.name),
        h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: () => printReport(trip, people) }, 'Print class report')),
      h('div', { class: 'trip-codecard' }, h('p', { class: 'small' }, 'Students join on the Field trips page with'), h('p', { class: 'trip-codecard__code' }, trip.code))),
    h('h2', { class: 'subhead trip-h2' }, 'Class progress'),
    h('p', { class: 'small' }, 'Filled: finished. Ringed: missed the last question.'),
    grid,
    // Two balanced columns: the class board on the left, where students are stuck and the rules on the right.
    h('div', { class: 'trip-cols' },
      h('div', { class: 'trip-col' }, boardBox, goalForm,
        h('section', { class: 'trip-rules-box' }, h('h2', { class: 'subhead trip-h2' }, 'House rules'),
          trip.house_rules?.length ? h('ol', { class: 'trip-rules-list' }, trip.house_rules.map((r) => h('li', {}, r))) : h('p', { class: 'small' }, 'No house rules yet.'))),
      h('div', { class: 'trip-col' },
        h('section', {}, h('h2', { class: 'subhead trip-h2' }, 'Lost & Found'), h('p', { class: 'small' }, 'Where students got stuck, most first.'), lost))),
    demo ? null : uploads(trip),
    demo ? null : h('section', {}, h('h2', { class: 'subhead trip-h2' }, 'Student exhibits'), exhibitsBox),
    h('p', { style: { marginTop: '3rem' } }, demo ? h('a', { class: 'btn btn--ghost', href: 'trip.html' }, 'Run your own trip') : h('button', { class: 'btn btn--ghost', type: 'button', onclick: () => start() }, 'All my trips'))));

  refreshBoard = classBoard(boardBox, trip.id, { title: 'Class leaderboard' });
  await refresh();
  if (!demo) {
    stopWatch = await S.watchRoster(trip.id, () => refresh().catch(() => {}));
    loadExhibits(trip, exhibitsBox);
  }
}

function rosterGrid(trip, people) {
  if (!people.length) return h('p', { class: 'lede' }, `No one has joined yet. Share the code ${trip.code}.`);
  const route = trip.route || [];
  return h('table', { class: 'trip-grid' },
    h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Student'), route.map((id) => h('th', { scope: 'col', title: roomInfo(id).title }, id)), h('th', { scope: 'col' }, 'XP'))),
    h('tbody', {}, people.map((p) => {
      const done = new Set(p.progress?.rooms || []);
      const stuck = new Set(p.progress?.stuck || []);
      return h('tr', {}, h('th', { scope: 'row' }, p.nickname),
        route.map((id) => h('td', {}, h('span', {
          class: 'trip-stop', 'data-wing': roomInfo(id).wing, 'data-done': done.has(id), 'data-stuck': stuck.has(id),
          title: `${p.nickname}: ${id} ${done.has(id) ? 'finished' : 'not yet'}${stuck.has(id) ? ', missed the last question' : ''}`,
        }))),
        h('td', { class: 'trip-xp' }, p.progress?.xp ?? 0));
    })));
}

function lostAndFound(trip, people) {
  const counts = {};
  for (const p of people) for (const id of p.progress?.stuck || []) counts[id] = [...(counts[id] || []), p.nickname];
  const rows = Object.entries(counts).sort((a, b) => b[1].length - a[1].length);
  if (!rows.length) return h('p', { class: 'lede' }, 'Nobody is stuck right now.');
  return h('ul', { class: 'trip-lost__list' }, rows.map(([id, names]) => h('li', {},
    h('a', { class: 'sign', 'data-wing': roomInfo(id).wing, href: `room.html?id=${id}` }, h('span', { class: 'sign__num' }, id), h('span', { class: 'sign__text' }, roomInfo(id).title)),
    h('span', { class: 'trip-lost__who' }, `${names.length} ${names.length === 1 ? 'student' : 'students'}: ${names.join(', ')}`))));
}

function uploads(trip) {
  const list = h('ul', { class: 'trip-files' });
  const input = h('input', { type: 'file', accept: 'image/*,application/pdf,text/plain' });
  const msg = h('p', { class: 'trip-msg', role: 'status' });
  async function load() {
    try {
      const files = await S.listUploads(trip.id);
      list.replaceChildren(...(files || []).map((f) => h('li', {}, h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: async () => window.open(await S.uploadUrl(trip.id, f.name), '_blank', 'noopener') }, f.name.replace(/^\d+-/, '')))));
    } catch (err) { msg.textContent = err.message; }
  }
  input.addEventListener('change', async () => {
    const file = input.files[0];
    if (!file) return;
    msg.textContent = 'Uploading…';
    try { await S.upload(trip.id, file); msg.textContent = ''; toast(`Uploaded ${file.name}.`); input.value = ''; load(); }
    catch (err) { msg.textContent = err.message; }
  });
  load();
  return h('section', {}, h('h2', { class: 'subhead trip-h2' }, 'Readings and images'),
    h('p', { class: 'small' }, 'Only students on this trip can open these. Up to 5 MB each.'),
    h('label', { class: 'field trip-upload' }, h('span', {}, 'Add a file'), input), msg, list);
}

async function loadExhibits(trip, box) {
  try {
    const items = await S.exhibits(trip.id);
    if (!items.length) { box.replaceChildren(h('p', { class: 'small' }, 'No student exhibits yet.')); return; }
    box.replaceChildren(h('ul', { class: 'trip-exhibits' }, items.map((x) => {
      const btn = h('button', { class: 'btn btn--small', type: 'button' }, x.approved ? 'Hide from class' : 'Approve');
      btn.addEventListener('click', async () => { await S.reviewExhibit(x.id, !x.approved); loadExhibits(trip, box); });
      return h('li', {}, h('details', {}, h('summary', {}, h('strong', {}, x.title), h('span', { class: 'small' }, ` by ${x.visitors?.nickname || 'a student'}${x.approved ? ', approved' : ', waiting'}`)),
        h('ul', { class: 'ts-cards' }, exhibitCard(x))), btn);
    })));
  } catch (err) { box.replaceChildren(h('p', { class: 'small' }, err.message)); }
}

/* ---------- Printable class report ---------- */
// One page a teacher can print or save: each student's rooms, XP and where they got stuck.
function printReport(trip, people) {
  document.querySelector('.trip-report')?.remove();
  const date = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  const total = people.reduce((a, p) => a + (p.progress?.rooms?.length || 0), 0);
  const report = h('section', { class: 'trip-report', 'aria-label': 'Class report' },
    h('h1', {}, `${trip.name}: class report`),
    h('p', {}, `${date}. ${people.length} ${people.length === 1 ? 'student' : 'students'}, ${total} rooms finished in all${trip.class_goal ? ` (class goal ${trip.class_goal})` : ''}.`),
    h('table', {},
      h('thead', {}, h('tr', {}, ['Student', 'Rooms finished', 'Route done', 'XP', 'Got stuck on'].map((t) => h('th', { scope: 'col' }, t)))),
      h('tbody', {}, people.map((p) => {
        const rooms = p.progress?.rooms || [];
        const route = (trip.route || []).filter((id) => rooms.includes(id)).length;
        return h('tr', {}, h('th', { scope: 'row' }, p.nickname), h('td', {}, String(rooms.length)),
          h('td', {}, `${route} of ${(trip.route || []).length}`), h('td', {}, String(p.progress?.xp ?? 0)),
          h('td', {}, (p.progress?.stuck || []).join(', ') || 'None'));
      }))),
    h('p', { class: 'small' }, 'From Glassbox field trips. Progress is what each student\'s browser last synced.'));
  document.body.append(report);
  window.addEventListener('afterprint', () => report.remove(), { once: true });
  window.print();
}

// Passport: wing tickets, rank, card collection, notebook, certificate, save codes, start over.
import { h, getJSON, toast, observeReveals, exhibits, roomPath } from '../shell.js';
import * as P from '../progress.js';
import * as A from '../achievements.js';
import { flashcardButton } from './flashcards.js';
import { progressBoard } from './progress-board.js';

const main = document.getElementById('main');
const dateFmt = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
let museum;
const roomFiles = new Map(); // id -> room JSON, for card titles and backs

init().catch((err) => {
  console.error(err);
  main.replaceChildren(h('section', { class: 'wrap section' },
    h('h1', { class: 'headline' }, "Your passport didn't open."),
    h('p', { class: 'lede', style: { marginTop: '1rem' } }, 'Refresh the page to try again. Your progress is still saved in this browser.')));
});

// Draw first, then redraw on every saved change; room files fill the card faces in afterwards.
async function init() {
  museum = await getJSON('data/museum.json');
  render();
  P.onChange(render);
  A.onChange(render);
  window.addEventListener('glassbox:profile', render); // a changed onboarding path
  // Fill earned cards with their real titles once the room files arrive
  const earned = P.cards();
  const results = await Promise.allSettled(earned.map((id) => getJSON(roomPath(id))));
  results.forEach((r, i) => { if (r.status === 'fulfilled') roomFiles.set(earned[i], r.value); });
  if (roomFiles.size) render();
}

// Redraw the whole passport, and put focus back on the control that was in use.
function render() {
  const keep = document.activeElement?.id;
  main.replaceChildren(
    h('section', { class: 'wrap pp-top' }, intro(), rankPanel()),
    progressBoard(museum),
    h('section', { class: 'wrap pp-section', 'aria-labelledby': 'pp-tickets' },
      h('h2', { class: 'subhead', id: 'pp-tickets' }, 'Your tickets'),
      h('div', { class: 'pp-tickets' }, museum.wings.map(ticket))),
    h('section', { class: 'wrap pp-section', 'aria-labelledby': 'pp-cards' },
      h('h2', { class: 'subhead', id: 'pp-cards' }, 'Card collection'),
      h('p', { class: 'pp-sub' }, `${P.cards().filter((id) => exhibits(museum).some((r) => r.id === id)).length} of ${exhibits(museum).length} cards`),
      flashcardButton(roomFiles),
      h('div', { class: 'pp-wall' }, cardRows().map(cardRow))),
    plaquesCase(),
    h('section', { class: 'wrap pp-section', 'aria-labelledby': 'pp-notes' }, notebook()),
    h('section', { class: 'wrap pp-section', 'aria-label': 'Certificate, save code and start over' }, desk()));
  if (keep) document.getElementById(keep)?.focus();
  observeReveals(main);
}

/* ---------- Top: who you are ---------- */

// Who you are: rooms finished, latches open, and whether the Curator Key is on.
function intro() {
  const done = P.ALL_ROOMS.filter(P.isDone).length, built = P.punches(5).length;
  return h('div', { class: 'pp-intro' },
    h('h1', { class: 'headline' }, 'Your passport'),
    h('p', { class: 'lede' }, done + built === 0
      ? 'No rooms finished yet.'
      : `${done} of 18 rooms finished${built ? `, ${built} of 6 in the Workshop,` : ''} and ${P.latches().length} of 3 latches open.`),
    P.isCurator() ? h('p', { class: 'notice notice--lamp pp-curator' }, 'Curator Key is on. ', h('a', { href: 'passport.html?key=off' }, 'Turn it off')) : null);
}

// The rank, and the XP still needed for the next one.
function rankPanel() {
  const r = P.rank();
  const pct = Math.round(r.progress * 100);
  return h('div', { class: 'pp-rank' },
    h('p', { class: 'label' }, 'Your rank'),
    h('p', { class: 'pp-rank__name' }, r.name),
    h('div', { class: 'pp-rank__bar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': pct, 'aria-label': r.next ? `Progress to ${r.next.name}` : 'Top rank reached' },
      h('span', { style: { width: `${pct}%` } })),
    h('p', { class: 'pp-rank__xp' }, r.next ? `${r.xp} XP, ${r.next.xp - r.xp} to ${r.next.name}` : `${r.xp} XP, the top rank`));
}

/* ---------- Tickets ---------- */

// One wing ticket: a room count and a punched hole for each finished room.
function ticket(wing) {
  const done = P.punches(wing.n);
  const latch = P.latches().includes(wing.n);
  return h('article', { class: 'ticket pp-ticket', 'data-wing': wing.n, 'aria-label': `Wing ${wing.numeral} ticket` },
    h('div', { class: 'ticket__main' },
      h('p', { class: 'pp-ticket__wing' }, h('a', { href: `wing.html?w=${wing.n}`, title: wing.name, 'aria-label': `Wing ${wing.numeral}: ${wing.name}` }, `Wing ${wing.numeral}`)),
      h('p', { class: 'pp-ticket__count' }, `${done.length} of 6 rooms`),
      h('ol', { class: 'punches' }, wing.rooms.map((r) => {
        const isDone = P.isDone(r.id);
        return h('li', { class: 'punch', 'data-done': isDone, title: `${r.id} ${r.title}${isDone ? ' (done)' : ''}` },
          h('a', { href: `room.html?id=${r.id}`, 'aria-label': `${r.id} ${r.title}${isDone ? ', done' : ', not yet'}` }, r.id.split('.')[1]));
      }))),
    h('div', { class: 'ticket__stub pp-ticket__stub' },
      h('span', { class: 'punch', 'data-done': latch, 'data-gold': latch, 'aria-hidden': 'true' }, wing.numeral),
      h('a', { class: 'pp-ticket__latch', href: `room.html?id=${wing.escape.id}`, title: wing.escape.title, 'aria-label': `${wing.escape.title}: latch ${latch ? 'open' : 'shut'}` }, latch ? 'Open' : 'Shut')));
}

/* ---------- Cards ---------- */

// One row per wing, with the Tool Gallery in its wing, then rows for the Lab and the Workshop.
function cardRows() {
  const all = exhibits(museum);
  return [
    ...museum.wings.map((w) => ({ n: w.n, label: `Wing ${w.numeral}`, items: all.filter((r) => r.wing === w.n) })),
    ...(museum.lab ? [{ n: 4, label: museum.lab.name, items: all.filter((r) => r.wing === 4) }] : []),
    ...(museum.workshop ? [{ n: 5, label: museum.workshop.name, items: all.filter((r) => r.wing === 5) }] : []),
    ...(museum.undercroft ? [{ n: 6, label: museum.undercroft.name, items: all.filter((r) => r.wing === 6) }] : []),
  ];
}

function cardRow(row) {
  return h('div', { class: 'pp-cardrow', 'data-wing': row.n },
    h('p', { class: 'pp-cardrow__label' }, row.label),
    h('ul', { class: 'pp-cardrow__list', role: 'list' }, row.items.map((r) => h('li', {}, card(r)))));
}

function card(r) {
  const earned = P.cards().includes(r.id);
  const file = roomFiles.get(r.id);
  const title = file?.card?.title || r.title;
  if (!earned) {
    return h('div', { class: 'gcard pp-card', 'data-tilt': '', 'data-earned': 'no', role: 'img', 'aria-label': `${r.id} ${r.title}: not earned yet` },
      h('div', { class: 'gcard__inner' },
        h('div', { class: 'gcard__face gcard__face--back' }, h('span', { class: 'pp-card__num' }, r.id))));
  }
  return h('a', { class: 'gcard pp-card', 'data-tilt': '', 'data-earned': 'yes', 'data-flipped': true, href: `room.html?id=${r.id}`, 'aria-label': `${title} card from ${r.id} ${r.title}` },
    h('div', { class: 'gcard__inner' },
      h('div', { class: 'gcard__face gcard__face--back', 'aria-hidden': 'true' }),
      h('div', { class: 'gcard__face gcard__face--front' },
        h('div', { class: 'gcard__art', 'data-wing': r.wing, 'aria-hidden': 'true' }, // Lab cards are wing 4, Workshop 5, Undercroft 6
          h('span', { class: 'gcard__glyph' }, r.id)),
        h('p', { class: 'gcard__title pp-card__title' }, title))));
}

/* ---------- Plaques: a compact medal case ---------- */

function plaquesCase() {
  const c = A.counts();
  const earned = A.list().filter((s) => s.earned).sort((a, b) => b.shown - a.shown).slice(0, 12);
  return h('section', { class: 'wrap pp-section pp-plaques', 'aria-labelledby': 'pp-plaques' },
    h('div', { class: 'pp-head' },
      h('div', {},
        h('h2', { class: 'subhead', id: 'pp-plaques' }, 'Plaques'),
        h('p', { class: 'pp-sub' }, `${c.earned} of ${c.total} earned, ${c.secrets} of ${c.secretTotal} secrets`)),
      h('a', { class: 'btn btn--ghost btn--small', href: 'plaques.html' }, 'Open the hall')),
    earned.length
      ? h('ul', { class: 'ach-case', role: 'list' }, earned.map((s) => h('li', {},
        h('a', { href: `plaques.html#${s.id}`, title: s.def.title, 'aria-label': `${s.def.title}, ${A.TIERS[s.shown]}` }, A.miniPlaque(s, { size: 'md' })))))
      : h('div', { class: 'ach-case' }, h('p', { class: 'ach-case__empty' }, 'None yet. Finish rooms, make predictions and play Freeplay to earn them.')));
}

/* ---------- Notebook ---------- */

function notebook() {
  const notes = P.notes();
  return h('div', { class: 'pp-notebook', 'aria-labelledby': 'pp-notes' },
    h('h2', { class: 'subhead', id: 'pp-notes' }, 'Notebook'),
    notes.length
      ? h('ol', { class: 'pp-notes' }, [...notes].reverse().map((n) => h('li', {},
        h('p', { class: 'pp-notes__text' }, n.text),
        h('p', { class: 'small' }, dateFmt.format(new Date(n.at))))))
      : h('p', { class: 'pp-notes__empty' }, 'No notes yet. Save one at the end of any room.'));
}

/* ---------- Desk: certificate, freeplay, save code, start over ---------- */

function desk() {
  const left = P.ALL_ROOMS.filter((id) => !P.isDone(id)).length;
  const ready = left === 0 || P.isCurator();
  const codeOut = h('textarea', { id: 'pp-code-out', class: 'input pp-code', rows: 3, readonly: true, hidden: true, 'aria-label': 'Your save code' });
  const copyBtn = h('button', { class: 'btn btn--ghost btn--small', type: 'button', hidden: true }, 'Copy code');
  const makeBtn = h('button', { id: 'pp-make', class: 'btn btn--small', type: 'button' }, 'Make a save code');
  makeBtn.addEventListener('click', async () => {
    codeOut.value = await P.exportCode();
    codeOut.hidden = false; copyBtn.hidden = false;
    codeOut.select();
  });
  copyBtn.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(codeOut.value); toast('Save code copied.'); }
    catch { codeOut.select(); toast('Select the code and copy it.'); }
  });

  const codeIn = h('textarea', { id: 'pp-code-in', class: 'input pp-code', rows: 3, placeholder: 'Paste a code that starts with G' });
  const msg = h('p', { class: 'small', role: 'status' });
  const loadBtn = h('button', { class: 'btn btn--small', type: 'button' }, 'Load this code');
  loadBtn.addEventListener('click', async () => {
    if (!codeIn.value.trim()) { codeIn.focus(); return; }
    if (!confirm('Replace the progress in this browser with this code?')) return;
    try { await P.importCode(codeIn.value); toast('Save code loaded.'); }
    catch { msg.textContent = "That code didn't load. Copy all of it and try again."; }
  });

  const resetBtn = h('button', { class: 'btn btn--ghost btn--small pp-reset', type: 'button' }, 'Start over');
  resetBtn.addEventListener('click', () => {
    if (!confirm('Clear every punch, card, latch and note in this browser? This can’t be undone.')) return;
    P.reset();
    toast('Passport cleared.');
  });

  return h('div', { class: 'pp-desk' },
    h('div', { class: 'pp-desk__block' },
      h('h2', { class: 'subhead' }, 'Certificate'),
      ready
        ? h('p', {}, 'All 18 rooms finished.')
        : h('p', {}, `${left} rooms left before you can print it.`),
      h('div', { class: 'btn-row' },
        ready ? h('a', { class: 'btn btn--small', href: 'certificate.html' }, 'Open my certificate')
          : h('a', { class: 'btn btn--ghost btn--small', href: 'certificate.html' }, 'See what’s left'))),
    h('div', { class: 'pp-desk__block' },
      h('h2', { class: 'subhead' }, 'Save code'),
      h('p', {}, 'Move your progress to another device.'),
      h('div', { class: 'btn-row' }, makeBtn, copyBtn), codeOut,
      h('details', { class: 'pp-load' },
        h('summary', {}, 'Load a code'),
        h('label', { class: 'field pp-code-field' }, h('span', {}, 'Save code'), codeIn),
        h('div', { class: 'btn-row' }, loadBtn), msg)),
    h('div', { class: 'pp-desk__block' },
      h('h2', { class: 'subhead' }, 'Start over'),
      h('p', {}, 'Clear this browser’s progress.'),
      h('div', { class: 'btn-row' }, resetBtn)));
}

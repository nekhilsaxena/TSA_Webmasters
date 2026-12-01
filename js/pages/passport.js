// Passport: wing tickets, rank, card collection, notebook, certificate, save codes, start over.
import { h, getJSON, toast, observeReveals } from '../shell.js';
import * as P from '../progress.js';
import * as A from '../achievements.js';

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

async function init() {
  museum = await getJSON('data/museum.json');
  render();
  P.onChange(render);
  A.onChange(render);
  // Fill earned cards with their real titles once the room files arrive
  const earned = P.cards();
  const results = await Promise.allSettled(earned.map((id) => getJSON(`data/rooms/${id}.json`)));
  results.forEach((r, i) => { if (r.status === 'fulfilled') roomFiles.set(earned[i], r.value); });
  if (roomFiles.size) render();
}

function render() {
  const keep = document.activeElement?.id;
  main.replaceChildren(
    h('section', { class: 'wrap pp-top' }, intro(), rankPanel()),
    h('section', { class: 'wrap pp-section', 'aria-labelledby': 'pp-tickets' },
      h('h2', { class: 'subhead', id: 'pp-tickets' }, 'Your tickets'),
      h('p', { class: 'pp-sub' }, 'Each room you finish punches its wing ticket. The gold punch on the stub is that wing’s escape room latch.'),
      h('div', { class: 'pp-tickets' }, museum.wings.map(ticket))),
    h('section', { class: 'wrap pp-section', 'aria-labelledby': 'pp-cards' },
      h('h2', { class: 'subhead', id: 'pp-cards' }, 'Card collection'),
      h('p', { class: 'pp-sub' }, `${P.cards().length} of 21 cards. Finish a room to turn its card over.`),
      h('div', { class: 'pp-wall' }, museum.wings.map(cardRow))),
    plaquesCase(),
    h('section', { class: 'wrap pp-section pp-split' }, notebook(), desk()));
  if (keep) document.getElementById(keep)?.focus();
  observeReveals(main);
}

/* ---------- Top: who you are ---------- */

function intro() {
  const done = P.ALL_ROOMS.filter(P.isDone).length;
  return h('div', { class: 'pp-intro' },
    h('h1', { class: 'headline' }, 'Your passport'),
    h('p', { class: 'lede' }, done === 0
      ? 'Nothing punched yet. Pick a wing in the lobby and your first room will show up here.'
      : `${done} of 18 rooms finished and ${P.latches().length} of 3 latches open.`),
    P.isCurator() ? h('p', { class: 'notice notice--lamp pp-curator' }, 'Curator Key is on: everything is unlocked for judging. ', h('a', { href: 'passport.html?key=off' }, 'Turn it off')) : null);
}

function rankPanel() {
  const r = P.rank();
  const pct = Math.round(r.progress * 100);
  return h('div', { class: 'pp-rank' },
    h('p', { class: 'label' }, 'Your rank'),
    h('p', { class: 'pp-rank__name' }, r.name),
    h('p', { class: 'pp-rank__xp' }, `${r.xp} XP`),
    h('div', { class: 'pp-rank__bar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': pct, 'aria-label': r.next ? `Progress to ${r.next.name}` : 'Top rank reached' },
      h('span', { style: { width: `${pct}%` } })),
    h('p', { class: 'small' }, r.next ? `${r.next.xp - r.xp} XP to ${r.next.name}` : 'The top rank. The museum is yours.'),
    h('ol', { class: 'pp-rank__ladder', 'aria-label': 'All ranks' }, P.RANK_LIST.map((x) => h('li', {
      'data-reached': r.xp >= x.xp ? '' : false, 'aria-current': x.name === r.name ? 'step' : false,
    }, x.name))));
}

/* ---------- Tickets ---------- */

function ticket(wing) {
  const done = P.punches(wing.n);
  const latch = P.latches().includes(wing.n);
  return h('article', { class: 'ticket pp-ticket', 'data-wing': wing.n, 'aria-label': `Wing ${wing.numeral} ticket` },
    h('div', { class: 'ticket__main' },
      h('p', { class: 'pp-ticket__wing' }, h('a', { href: `wing.html?w=${wing.n}` }, `Wing ${wing.numeral}: ${wing.name}`)),
      h('p', { class: 'pp-ticket__count' }, `${done.length} of 6 rooms punched`),
      h('ol', { class: 'punches' }, wing.rooms.map((r) => {
        const isDone = P.isDone(r.id);
        return h('li', { class: 'punch', 'data-done': isDone, title: `${r.id} ${r.title}${isDone ? ' (done)' : ''}` },
          h('a', { href: `room.html?id=${r.id}`, 'aria-label': `${r.id} ${r.title}${isDone ? ', done' : ', not yet'}` }, r.id.split('.')[1]));
      }))),
    h('div', { class: 'ticket__stub pp-ticket__stub' },
      h('span', { class: 'punch', 'data-done': latch, 'data-gold': latch, 'aria-hidden': 'true' }, wing.numeral),
      h('p', { class: 'pp-ticket__latch' }, latch ? 'Latch open' : 'Latch shut'),
      h('a', { class: 'small', href: `room.html?id=${wing.escape.id}` }, wing.escape.title)));
}

/* ---------- Cards ---------- */

function cardRow(wing) {
  const items = [...wing.rooms, { ...wing.escape, escape: true }];
  return h('div', { class: 'pp-cardrow', 'data-wing': wing.n },
    h('p', { class: 'pp-cardrow__label' }, `Wing ${wing.numeral}`),
    h('ul', { class: 'pp-cardrow__list', role: 'list' }, items.map((r) => h('li', {}, card(r)))));
}

function card(r) {
  const earned = P.cards().includes(r.id);
  const file = roomFiles.get(r.id);
  const title = file?.card?.title || r.title;
  if (!earned) {
    return h('div', { class: 'gcard pp-card', 'data-earned': 'no', role: 'img', 'aria-label': `${r.id} ${r.title}: not earned yet` },
      h('div', { class: 'gcard__inner' },
        h('div', { class: 'gcard__face gcard__face--back' }, h('span', { class: 'pp-card__num' }, r.id))));
  }
  return h('a', { class: 'gcard pp-card', 'data-earned': 'yes', 'data-flipped': true, href: `room.html?id=${r.id}`, 'aria-label': `${title} card from ${r.id} ${r.title}` },
    h('div', { class: 'gcard__inner' },
      h('div', { class: 'gcard__face gcard__face--back', 'aria-hidden': 'true' }),
      h('div', { class: 'gcard__face gcard__face--front' },
        h('div', { class: 'gcard__art', 'data-wing': r.id.split('.')[0].length, 'aria-hidden': 'true' },
          h('span', { class: 'gcard__glyph' }, r.id)),
        h('p', { class: 'gcard__id' }, r.id),
        h('p', { class: 'gcard__title pp-card__title' }, title))));
}

/* ---------- Plaques: a compact medal case ---------- */

function plaquesCase() {
  const c = A.counts();
  const earned = A.list().filter((s) => s.earned).sort((a, b) => b.shown - a.shown).slice(0, 12);
  return h('section', { class: 'wrap pp-section', 'aria-labelledby': 'pp-plaques' },
    h('h2', { class: 'subhead', id: 'pp-plaques' }, 'Plaques'),
    h('p', { class: 'pp-sub' }, `${c.earned} of ${c.total} plaques earned, ${c.secrets} of ${c.secretTotal} secrets found. Turn them in 3D, engrave your name and fit upgrades in the Plaque Hall.`),
    earned.length
      ? h('ul', { class: 'ach-case', role: 'list' }, earned.map((s) => h('li', {},
        h('a', { href: `plaques.html#${s.id}`, 'aria-label': `${s.def.title}, ${A.TIERS[s.shown]}` }, A.miniPlaque(s, { size: 'md' }), h('span', {}, s.def.title)))))
      : h('div', { class: 'ach-case' }, h('p', { class: 'ach-case__empty' }, 'The case is empty. Make your first prediction in any room to cast a bronze plaque.')),
    h('div', { class: 'btn-row', style: { marginTop: 'var(--s-4)' } }, h('a', { class: 'btn btn--ghost btn--small', href: 'plaques.html' }, 'Open the Plaque Hall')));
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
      : h('p', { class: 'pp-notes__empty' }, 'Empty for now. At the end of every room you can save one line you want to remember, and it lands here.'));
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
    if (!confirm('Loading a code replaces the progress saved in this browser. Load it?')) return;
    try { await P.importCode(codeIn.value); toast('Save code loaded.'); }
    catch { msg.textContent = "That code didn't work. Check that you copied all of it."; }
  });

  const resetBtn = h('button', { class: 'btn btn--ghost btn--small pp-reset', type: 'button' }, 'Start over');
  resetBtn.addEventListener('click', () => {
    if (!confirm('Start over? This clears every punch, card, latch and note saved in this browser. It cannot be undone.')) return;
    P.reset();
    toast('Your passport is blank again.');
  });

  return h('div', { class: 'pp-desk' },
    h('div', { class: 'pp-desk__block' },
      h('h2', { class: 'subhead' }, 'Certificate'),
      ready
        ? h('p', {}, 'All eighteen rooms are finished. Your certificate is ready to print.')
        : h('p', {}, `Finish all 18 rooms to print a certificate. ${left} ${left === 1 ? 'room' : 'rooms'} to go.`),
      h('div', { class: 'btn-row' },
        ready ? h('a', { class: 'btn', href: 'certificate.html' }, 'Open my certificate')
          : h('a', { class: 'btn btn--ghost', href: 'certificate.html' }, 'See what is left'),
        h('a', { class: 'btn btn--ghost', href: 'freeplay.html' }, 'Play Freeplay'))),
    h('div', { class: 'pp-desk__block' },
      h('h2', { class: 'subhead' }, 'Save code'),
      h('p', {}, 'Your progress lives in this browser. A save code carries it to another device.'),
      h('div', { class: 'btn-row' }, makeBtn, copyBtn), codeOut,
      h('label', { class: 'field pp-code-field' }, h('span', {}, 'Have a code from another device?'), codeIn),
      h('div', { class: 'btn-row' }, loadBtn), msg),
    h('div', { class: 'pp-desk__block' },
      h('h2', { class: 'subhead' }, 'Start over'),
      h('p', {}, 'Clear this browser’s passport and walk the museum fresh.'),
      resetBtn));
}

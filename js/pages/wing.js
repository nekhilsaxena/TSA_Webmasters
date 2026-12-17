// Wing page: wing intro on its color, then the wing drawn as a corridor of rooms ending at the escape room.
import { h, getJSON, observeReveals } from '../shell.js';
import * as P from '../progress.js';
import { capstoneSection } from './capstone.js';
import { HALL, emblem, dressHero, dressVault } from './halls.js';

const main = document.getElementById('main');
// The wing number from ?w=. The page checks it before it draws anything.
const n = Number(new URLSearchParams(location.search).get('w'));

init().catch((err) => {
  console.error(err);
  notFound("The wing didn't load. Reload the page.");
});

// Load the index, find this wing, then redraw on every saved change.
async function init() {
  const museum = await getJSON('data/museum.json');
  const wing = museum.wings.find((w) => w.n === n);
  if (!wing) {
    notFound('Glassbox has wings I, II and III.');
    return;
  }
  document.title = `Wing ${wing.numeral}: ${wing.name} · Glassbox`;
  document.body.dataset.wing = wing.n;
  if (HALL[wing.n]) document.body.dataset.hall = HALL[wing.n];
  render(museum, wing);
  P.onChange(() => render(museum, wing));
}

// A wrong wing number still leaves a way back to the museum.
function notFound(message) {
  document.title = 'Wing not found · Glassbox';
  main.replaceChildren(h('section', { class: 'wrap section wing-missing' },
    h('h1', { class: 'headline' }, "There's no wing by that number."),
    h('p', { class: 'lede' }, message),
    h('p', { class: 'btn-row' },
      h('a', { class: 'btn', href: 'index.html' }, 'Back to the museum'),
      h('a', { class: 'btn btn--ghost', href: 'wing.html?w=1' }, 'Start in Wing I'))));
}

function render(museum, wing) {
  const top = hero(wing);
  main.replaceChildren(...[top, plan(museum, wing), capstoneSection(wing)].filter(Boolean));
  dressHero(top, wing.n);
  const vault = main.querySelector('.wing-room--escape .wing-room__door');
  if (HALL[wing.n] && vault) dressVault(vault);
  observeReveals(main);
}

/* ---------- Intro band ---------- */

// The intro band: numeral, name, the wing ticket and the wing's object.
function hero(wing) {
  const done = P.punches(wing.n);
  const latch = P.latches().includes(wing.n);
  const img = h('img', { src: wing.object, alt: wing.objectAlt, decoding: 'async', fetchpriority: 'high', width: 640, height: 640 });
  const object = h('div', { class: 'wing-hero__object' }, img);
  img.addEventListener('error', () => object.remove(), { once: true });

  return h('section', { class: 'band wing-hero', 'aria-labelledby': 'wing-title' },
    h('div', { class: 'wrap wing-hero__grid' },
      h('div', { class: 'wing-hero__text' },
        h('a', { class: 'wing-hero__crumb', href: 'index.html' }, 'Back to the museum'),
        h('p', { class: 'wing-hero__numeral', 'aria-hidden': 'true' }, wing.numeral),
        h('h1', { class: 'display', id: 'wing-title', 'data-read': '' },
          h('span', { class: 'visually-hidden' }, `Wing ${wing.numeral}: `), wing.name),
        h('p', { class: 'wing-hero__intro', 'data-read': '' }, wing.intro),
        h('div', { class: 'ticket wing-ticket' },
          h('div', { class: 'ticket__main' },
            h('p', { class: 'label' }, `Wing ${wing.numeral} ticket`),
            h('p', { class: 'wing-ticket__count' }, `${done.length} of 6 rooms visited`),
            h('ol', { class: 'punches', 'aria-label': 'Rooms visited' }, wing.rooms.map((r) =>
              h('li', { class: 'punch', 'data-done': done.includes(r.id), title: `${r.id} ${r.title}` }, r.id.split('.')[1])))),
          h('div', { class: 'ticket__stub' },
            h('div', {},
              h('p', { class: 'wing-ticket__latch' }, latch ? 'Latch open' : 'Latch shut'),
              latch ? null : h('p', { class: 'small' }, `Escape room ${wing.escape.id} opens it`)))),
      ),
      object));
}

/* ---------- The corridor ---------- */

// The corridor: six rooms, then the escape room that opens the latch.
function plan(museum, wing) {
  const latch = P.latches().includes(wing.n);
  const doors = wing.rooms.map((r, i) => {
    const isDone = P.isDone(r.id);
    const side = i % 2 === 0 ? 'left' : 'right';
    return h('li', { class: `wing-room wing-room--${side}`, style: `--row: ${Math.floor(i / 2) + 1}; --mrow: ${i + 1}` },
      h('a', { class: 'wing-room__door', href: `room.html?id=${r.id}`, 'data-done': isDone },
        h('span', { class: 'sign wing-room__sign' },
          h('span', { class: 'sign__num' }, r.id),
          h('span', { class: 'sign__text' }, r.title)),
        emblem(r.id),
        h('span', { class: 'wing-room__hook' }, r.hook),
        h('span', { class: 'wing-room__state' }, isDone ? 'Visited' : '')));
  });

  const escape = h('li', { class: 'wing-room wing-room--escape', style: '--row: 4; --mrow: 7' },
    h('a', { class: 'wing-room__door', href: `room.html?id=${wing.escape.id}`, 'data-done': latch },
      h('span', { class: 'sign wing-room__sign' },
        h('span', { class: 'sign__num' }, wing.escape.id),
        h('span', { class: 'sign__text' }, wing.escape.title, h('small', {}, 'Escape room'))),
      emblem(wing.escape.id),
      h('span', { class: 'wing-room__hook' }, P.escapeOpen(wing.n) ? wing.escape.hook : `Opens after ${P.ESCAPE_NEEDS} rooms in this wing. ${wing.escape.hook}`),
      h('span', { class: 'wing-room__state' }, latch ? 'Solved' : '')));

  const others = museum.wings.filter((w) => w.n !== wing.n);
  return h('section', { class: 'wrap section wing-floor', 'aria-labelledby': 'floor-title' },
    h('div', { class: 'wing-floor__head reveal' },
      h('h2', { class: 'subhead', id: 'floor-title' }, `Floor plan of Wing ${wing.numeral}`)),
    h('div', { class: 'wing-plan reveal' },
      h('div', { class: 'wing-plan__corridor', 'aria-hidden': 'true' },
        h('span', { class: 'wing-plan__here' }, h('span', { class: 'wing-plan__dot' }), 'You are here')),
      h('ol', { class: 'wing-plan__rooms' }, doors, escape)),
    museum.toolGallery?.wing === wing.n ? h('p', { class: 'wing-also reveal' }, 'Also in this wing: ',
      h('a', { href: `room.html?id=${museum.toolGallery.id}` }, `${museum.toolGallery.id} ${museum.toolGallery.title}`), `. ${museum.toolGallery.hook}`) : null,
    h('nav', { class: 'wing-next reveal', 'aria-label': 'Other wings' },
      h('a', { class: 'btn btn--ghost', href: 'index.html?view=blackbox' }, 'See the Black Box'),
      others.map((w) => h('a', { class: 'sign wing-next__sign', 'data-wing': w.n, href: `wing.html?w=${w.n}` },
        h('span', { class: 'sign__num' }, w.numeral),
        h('span', { class: 'sign__text' }, `Wing ${w.numeral}: ${w.name}`))),
      museum.lab ? h('a', { class: 'sign wing-next__sign', 'data-wing': 4, href: 'classic.html#lab' },
        h('span', { class: 'sign__num' }, museum.lab.numeral),
        h('span', { class: 'sign__text' }, museum.lab.name)) : null,
      museum.workshop ? h('a', { class: 'sign wing-next__sign', 'data-wing': 5, href: 'classic.html#workshop' },
        h('span', { class: 'sign__num' }, museum.workshop.numeral),
        h('span', { class: 'sign__text' }, museum.workshop.name)) : null));
}

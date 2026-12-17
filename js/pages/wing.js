// Wing page: wing intro on its color, then the wing drawn as a corridor of rooms ending at the escape room.
import { h, getJSON, observeReveals } from '../shell.js';
import * as P from '../progress.js';
import { capstoneSection } from './capstone.js';
import { HALL, emblem, dressHero, dressDoors, hallSection } from './halls.js';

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
  // The Lab and the Workshop upstairs and the Undercroft below get pages of their own too: arches end them, not an escape room
  const area = [museum.lab, museum.workshop, museum.undercroft].find((a) => a?.n === n);
  const wing = museum.wings.find((w) => w.n === n)
    ?? (area ? { ...area, rooms: area.stations ?? area.rooms, area: true } : null);
  if (!wing) {
    notFound('Glassbox has wings I, II and III, the Lab and the Workshop upstairs, and the Undercroft below.');
    return;
  }
  document.title = `${named(wing)} · Glassbox`;
  document.body.dataset.wing = wing.n;
  if (HALL[wing.n]) document.body.dataset.hall = HALL[wing.n];
  render(museum, wing);
  P.onChange(() => render(museum, wing));
}

// The ticket stub of an upstairs hall, where a wing's says whether its latch is open
const STUB = { 4: ['Stays here', 'Every model trains in your browser'], 5: ['Your toolkit', 'Each room hangs a tool on the rack'], 6: ['Expert dig', 'Code and math by every picture'] };

const named = (w) => (w.area ? w.name : `Wing ${w.numeral}: ${w.name}`);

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
  main.replaceChildren(...[top, plan(museum, wing), hallSection(wing.n), capstoneSection(wing)].filter(Boolean));
  dressHero(top, wing.n);
  dressDoors(main, wing.n);
  observeReveals(main);
}

/* ---------- Intro band ---------- */

// The intro band: numeral, name, the wing ticket and the wing's object.
function hero(wing) {
  const done = wing.rooms.filter((r) => P.isDone(r.id)).map((r) => r.id);
  const latch = P.latches().includes(wing.n);
  const img = wing.object ? h('img', { src: wing.object, alt: wing.objectAlt, decoding: 'async', fetchpriority: 'high', width: 640, height: 640 }) : null;
  const object = img ? h('div', { class: 'wing-hero__object' }, img) : null;
  img?.addEventListener('error', () => object.remove(), { once: true });
  const noun = wing.stations ? 'stations' : 'rooms';
  const [stub, note] = STUB[wing.n] ?? [];

  return h('section', { class: 'band wing-hero', 'aria-labelledby': 'wing-title' },
    h('div', { class: 'wrap wing-hero__grid' },
      h('div', { class: 'wing-hero__text' },
        h('a', { class: 'wing-hero__crumb', href: 'index.html' }, 'Back to the museum'),
        h('p', { class: 'wing-hero__numeral', 'aria-hidden': 'true' }, wing.numeral),
        h('h1', { class: 'display', id: 'wing-title', 'data-read': '' },
          wing.area ? null : h('span', { class: 'visually-hidden' }, `Wing ${wing.numeral}: `), wing.name),
        h('p', { class: 'wing-hero__intro', 'data-read': '' }, wing.intro),
        h('div', { class: 'ticket wing-ticket' },
          h('div', { class: 'ticket__main' },
            h('p', { class: 'label' }, `${wing.area ? wing.name : `Wing ${wing.numeral}`} ticket`),
            h('p', { class: 'wing-ticket__count' }, `${done.length} of ${wing.rooms.length} ${noun} visited`),
            h('ol', { class: 'punches', 'aria-label': `${wing.stations ? 'Stations' : 'Rooms'} visited` }, wing.rooms.map((r) =>
              h('li', { class: 'punch', 'data-done': done.includes(r.id), title: `${r.id} ${r.title}` }, r.id.split('.')[1])))),
          h('div', { class: 'ticket__stub' },
            wing.escape ? h('div', {},
              h('p', { class: 'wing-ticket__latch' }, latch ? 'Latch open' : 'Latch shut'),
              latch ? null : h('p', { class: 'small' }, `Escape room ${wing.escape.id} opens it`))
              : h('div', {},
                h('p', { class: 'wing-ticket__latch' }, stub),
                h('p', { class: 'small' }, note)))),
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

  const end = Math.ceil(wing.rooms.length / 2) + 1;
  const escape = wing.area ? arches(museum, wing, end, wing.rooms.length + 1) : h('li', { class: 'wing-room wing-room--escape', style: '--row: 4; --mrow: 7' },
    h('a', { class: 'wing-room__door', href: `room.html?id=${wing.escape.id}`, 'data-done': latch },
      h('span', { class: 'sign wing-room__sign' },
        h('span', { class: 'sign__num' }, wing.escape.id),
        h('span', { class: 'sign__text' }, wing.escape.title, h('small', {}, 'Escape room'))),
      emblem(wing.escape.id),
      h('span', { class: 'wing-room__hook' }, P.escapeOpen(wing.n) ? wing.escape.hook : `Opens after ${P.ESCAPE_NEEDS} rooms in this wing. ${wing.escape.hook}`),
      h('span', { class: 'wing-room__state' }, latch ? 'Solved' : '')));

  const others = museum.wings.filter((w) => w.n !== wing.n);
  const where = wing.area ? wing.name : `Wing ${wing.numeral}`;
  return h('section', { class: 'wrap section wing-floor', 'aria-labelledby': 'floor-title' },
    h('div', { class: 'wing-floor__head reveal' },
      h('h2', { class: 'subhead', id: 'floor-title' }, `Floor plan of ${where}`)),
    h('div', { class: 'wing-plan reveal' },
      h('div', { class: 'wing-plan__corridor', 'aria-hidden': 'true' },
        h('span', { class: 'wing-plan__here' }, h('span', { class: 'wing-plan__dot' }), 'You are here')),
      h('ol', { class: 'wing-plan__rooms' }, doors, escape)),
    museum.toolGallery?.wing === wing.n ? h('p', { class: 'wing-also reveal' }, emblem(museum.toolGallery.id), h('span', {}, 'Also in this wing: ',
      h('a', { href: `room.html?id=${museum.toolGallery.id}` }, `${museum.toolGallery.id} ${museum.toolGallery.title}`), `. ${museum.toolGallery.hook}`)) : null,
    h('nav', { class: 'wing-next reveal', 'aria-label': 'Other wings' },
      h('a', { class: 'btn btn--ghost', href: 'index.html?view=blackbox' }, 'See the Black Box'),
      others.map((w) => h('a', { class: 'sign wing-next__sign', 'data-wing': w.n, href: `wing.html?w=${w.n}` },
        h('span', { class: 'sign__num' }, w.numeral),
        h('span', { class: 'sign__text' }, `Wing ${w.numeral}: ${w.name}`))),
      museum.lab && museum.lab.n !== wing.n ? h('a', { class: 'sign wing-next__sign', 'data-wing': 4, href: `wing.html?w=${museum.lab.n}` },
        h('span', { class: 'sign__num' }, museum.lab.numeral),
        h('span', { class: 'sign__text' }, museum.lab.name)) : null,
      museum.workshop && museum.workshop.n !== wing.n ? h('a', { class: 'sign wing-next__sign', 'data-wing': 5, href: `wing.html?w=${museum.workshop.n}` },
        h('span', { class: 'sign__num' }, museum.workshop.numeral),
        h('span', { class: 'sign__text' }, museum.workshop.name)) : null));
}

// The end of an upstairs or downstairs hall: the Lab's arches to the Workshop and the Auditorium, the Workshop's back to
// the Lab, the Undercroft's back up its stair to the rotunda.
function arches(museum, wing, row, mrow) {
  const arch = (href, n, numeral, title, hook) => h('a', { class: 'wing-room__door wing-arch', href, 'data-wing': n },
    h('span', { class: 'sign wing-room__sign' }, numeral ? h('span', { class: 'sign__num' }, numeral) : null, h('span', { class: 'sign__text' }, title, h('small', {}, 'Through the arch'))),
    h('span', { class: 'wing-room__hook' }, hook));
  const ends = wing.n === museum.lab?.n
    ? [museum.workshop ? arch(`wing.html?w=${museum.workshop.n}`, museum.workshop.n, museum.workshop.numeral, museum.workshop.name, 'Use AI well, and build your own.') : null,
      arch('auditorium.html', 3, null, 'The Auditorium', 'Take a seat for the Expedition, a film about how AI works.')]
    : wing.n === museum.workshop?.n ? [arch(`wing.html?w=${museum.lab.n}`, museum.lab.n, museum.lab.numeral, museum.lab.name, 'Back to the stations where you train models yourself.')]
    : [arch('classic.html', wing.n, null, 'The rotunda', 'Back up the twenty steps, under the dome.')];
  return h('li', { class: `wing-room wing-room--arches${ends.length === 1 ? ' wing-room--arch' : ''}`, style: `--row: ${row}; --mrow: ${mrow}` }, ends);
}

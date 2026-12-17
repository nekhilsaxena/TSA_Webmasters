// Lobby without 3D: the rotunda hero and plan (rotunda.js), the Black Box, a band for every area, audio guide.
import { h, getJSON, observeReveals, speak, toast } from '../shell.js';
import * as P from '../progress.js';
import { mountRank, mountHero, mountStage, mountPlan } from './rotunda.js';
import { HALL } from './halls.js';
import { glasshouse } from './hall-menagerie.js';

const main = document.getElementById('main');

init().catch((err) => {
  console.error(err);
  main.querySelector('[data-wings]')?.replaceChildren(h('div', { class: 'wrap section' },
    h('p', { class: 'notice' }, "The wing directory didn't load. Reload the page, or go straight to ",
      h('a', { href: 'wing.html?w=1' }, 'Wing I'), '.')));
});

// Load the museum index, then draw the parts of the lobby page.
async function init() {
  const museum = await getJSON('data/museum.json');
  mountRank();
  mountHero(museum);
  mountStage();
  mountPlan(museum);
  renderBlackBox(museum);
  renderWings(museum);
  mountGuide(museum);
  renderFailures();
  import('../onboarding.js').then((o) => o.maybeAsk({ onDone: (ids) => { location.href = `room.html?id=${ids[0]}`; } })).catch((err) => console.error(err));
  if (P.isCurator()) toast('Curator Key on. Every room and latch is open in this browser.');
  P.onChange(() => { renderBlackBox(museum); renderWings(museum); });
  observeReveals();
}

/* ---------- The Black Box ---------- */

// The Black Box drawing, swapped for a render when img/map/blackbox-<n>.webp loads.
function renderBlackBox(museum) {
  const sec = main.querySelector('[data-blackbox]');
  const open = P.latches();
  const n = open.length;
  const all = n === 3;

  const box = h('div', { class: 'bbox', 'data-open': all, 'aria-hidden': 'true' },
    h('div', { class: 'bbox__top' }),
    h('div', { class: 'bbox__lid' }),
    h('div', { class: 'bbox__body' }),
    museum.wings.map((w) => h('span', { class: 'latch', 'data-wing': w.n, 'data-open': open.includes(w.n) },
      h('span', { class: 'latch__plate' }), h('span', { class: 'latch__hasp' }))),
    h('div', { class: 'bbox__feet' }));
  const stage = h('div', { class: 'bbox-stage' }, box);

  // A rendered photo of the box replaces the drawing once it exists.
  const photo = h('img', { class: 'bbox-photo', src: `img/map/blackbox-${n}.webp`, alt: '', decoding: 'async' });
  photo.addEventListener('load', () => { stage.replaceChildren(photo); stage.classList.add('bbox-stage--photo'); }, { once: true });

  const status = all ? 'All three latches are open.' : n === 0 ? 'All three latches are shut.' : `${n} of 3 latches open.`;
  sec.replaceChildren(h('div', { class: 'wrap lobby-box__inner' },
    h('div', { class: 'lobby-box__head' },
      h('h2', { class: 'headline', id: 'blackbox-title', 'data-read': '' }, 'The Black Box'),
      h('p', { class: 'lobby-box__status', role: 'status' }, status)),
    stage,
    h('ul', { class: 'latch-list' }, museum.wings.map((w) => {
      const isOpen = open.includes(w.n);
      return h('li', { class: 'latch-list__item', 'data-wing': w.n, 'data-open': isOpen },
        h('span', { class: 'latch-list__state' }, `Wing ${w.numeral} latch ${isOpen ? 'open' : 'shut'}`),
        h('a', { href: `room.html?id=${w.escape.id}` }, w.escape.title));
    })),
    h('div', { class: 'lobby-box__copy walltext', 'data-read': '' },
      all
        ? [h('p', {}, 'The lid is up. Every wing is solved.'),
          h('p', { class: 'btn-row lobby-box__actions' },
            h('a', { class: 'btn', href: 'passport.html' }, 'See your progress'),
            h('a', { class: 'btn btn--ghost', href: 'certificate.html' }, 'Your certificate'))]
        : [h('p', {}, `Each wing ends in an escape room. It opens after ${P.ESCAPE_NEEDS} rooms in that wing; solve it to open the wing's latch.`)])));
  observeReveals(sec);
}

/* ---------- Wing bands ---------- */

function renderWings(museum) {
  const holder = main.querySelector('[data-wings]');
  // In floor order, like the plan: the ground floor, then upstairs, then below
  holder.replaceChildren(
    floorSign('Ground floor', 'The rotunda, three wings and the glasshouse'),
    ...museum.wings.map((w) => wingBand(w, museum)),
    featureBand({ id: 'menagerie', n: 7, numeral: 'VII', name: 'The Menagerie', href: 'menagerie.html', cta: 'Enter the Menagerie', extra: glasshouse(),
      intro: 'Raise small creatures with real neural network brains. Choose their senses, pick what they learn from, test them somewhere new and fix them when they fail.' }),
    floorSign('Upstairs', 'Up the grand staircase from the rotunda'),
    upperBand(museum.lab, 'lab', 'Stations'), upperBand(museum.workshop, 'workshop', 'Rooms'),
    featureBand({ id: 'auditorium', name: 'The Auditorium', href: 'auditorium.html', cta: 'Take a seat',
      intro: 'A velvet theatre through the arch in the Lab wall, where the Expedition plays as a film about what is inside the box.' }),
    floorSign('Below', 'Down the stair in the rotunda wall'),
    upperBand(museum.undercroft, 'undercroft', 'Stations'));
  observeReveals(holder);
}

function wingBand(w, museum) {
  const done = P.punches(w.n);
  const latch = P.latches().includes(w.n);
  const img = h('img', { src: w.object, alt: w.objectAlt, loading: 'lazy', decoding: 'async', width: 640, height: 640 });
  const object = h('div', { class: 'lobby-wing__object' }, img);
  img.addEventListener('error', () => object.remove(), { once: true });

  return h('section', { class: 'band lobby-wing', 'data-wing': w.n, 'data-hall': HALL[w.n] || false, id: `wing-${w.n}`, 'aria-labelledby': `wing-${w.n}-title` },
    h('div', { class: 'wrap' },
      h('div', { class: 'lobby-wing__grid reveal' },
        h('div', { class: 'lobby-wing__head' },
          h('p', { class: 'lobby-wing__numeral', 'aria-hidden': 'true' }, w.numeral),
          h('h2', { class: 'headline', id: `wing-${w.n}-title` }, h('span', { class: 'visually-hidden' }, `Wing ${w.numeral}: `), w.name),
          h('p', { class: 'lobby-wing__intro' }, w.intro),
          h('div', { class: 'lobby-wing__ticket' },
            h('ol', { class: 'punches', 'aria-label': `${done.length} of 6 rooms visited` }, w.rooms.map((r) =>
              h('li', { class: 'punch', 'data-done': done.includes(r.id), title: r.title }, r.id.split('.')[1]))),
            h('p', {}, `${done.length} of 6 rooms visited`)),
          h('p', { class: 'btn-row' }, h('a', { class: 'btn lobby-wing__walk', href: `wing.html?w=${w.n}` }, `Walk through Wing ${w.numeral}`))),
        object),
      h('ul', { class: 'lobby-signs reveal', 'aria-label': `Rooms in Wing ${w.numeral}` },
        w.rooms.map((r) => {
          const isDone = P.isDone(r.id);
          return h('li', {}, h('a', { class: 'sign lobby-sign', href: `room.html?id=${r.id}`, 'data-done': isDone },
            h('span', { class: 'sign__num' }, r.id),
            h('span', { class: 'sign__text' }, r.title, h('small', {}, isDone ? 'Visited' : r.hook))));
        }),
        museum.toolGallery?.wing === w.n ? h('li', {}, h('a', { class: 'sign lobby-sign', href: `room.html?id=${museum.toolGallery.id}`, 'data-done': P.isDone(museum.toolGallery.id) },
          h('span', { class: 'sign__num' }, museum.toolGallery.id),
          h('span', { class: 'sign__text' }, museum.toolGallery.title, h('small', {}, P.isDone(museum.toolGallery.id) ? 'Visited' : museum.toolGallery.hook)))) : null,
        h('li', { class: 'lobby-signs__escape' }, h('a', { class: 'sign lobby-sign lobby-sign--escape', href: `room.html?id=${w.escape.id}`, 'data-done': latch },
          h('span', { class: 'sign__num' }, w.escape.id),
          h('span', { class: 'sign__text' }, `Escape room: ${w.escape.title}`,
            h('small', {}, latch ? 'Solved' : P.escapeOpen(w.n) ? w.escape.hook : `Opens after ${P.ESCAPE_NEEDS} rooms`)))))));
}

// A carved floor marker between groups of bands, like the directory in the rotunda.
const floorSign = (name, where) => h('p', { class: 'lobby-floor' }, h('span', { class: 'lobby-floor__name' }, name), h('span', {}, where));

// An area that opens its own page rather than rooms: the Menagerie and the Auditorium.
function featureBand({ id, n, numeral, name, intro, href, cta, extra = null }) {
  return h('section', { class: `band lobby-wing lobby-wing--${id}`, 'data-wing': n || false, id, 'aria-labelledby': `${id}-title` },
    h('div', { class: 'wrap' }, h('div', { class: 'lobby-wing__head reveal' },
      numeral ? h('p', { class: 'lobby-wing__numeral', 'aria-hidden': 'true' }, numeral) : null,
      h('h2', { class: 'headline', id: `${id}-title` }, name),
      h('p', { class: 'lobby-wing__intro' }, intro),
      h('p', { class: 'btn-row' }, h('a', { class: 'btn lobby-wing__walk', href }, cta))), extra));
}

// Upstairs: the Lab, five stations where the visitor trains real models in the browser, and the Workshop beside it.
// The way into an upstairs or downstairs hall that has a page of its own
const ENTER = { lab: 'Climb to the Lab', workshop: 'Step into the Workshop', undercroft: 'Go down to the Undercroft' };

function upperBand(lab, id, noun) {
  if (!lab) return null;
  return h('section', { class: 'band lobby-wing', 'data-wing': lab.n, 'data-hall': HALL[lab.n] || false, id, 'aria-labelledby': `${id}-title` },
    h('div', { class: 'wrap' },
      h('div', { class: 'lobby-wing__head reveal' },
        h('p', { class: 'lobby-wing__numeral', 'aria-hidden': 'true' }, lab.numeral),
        h('h2', { class: 'headline', id: `${id}-title` }, lab.name),
        h('p', { class: 'lobby-wing__intro' }, lab.intro),
        ENTER[HALL[lab.n]] ? h('p', { class: 'btn-row' }, h('a', { class: 'btn lobby-wing__walk', href: `wing.html?w=${lab.n}` }, ENTER[HALL[lab.n]])) : null),
      h('ul', { class: 'lobby-signs reveal', 'aria-label': `${noun} in ${lab.name}` },
        (lab.stations || lab.rooms).map((r) => {
          const isDone = P.isDone(r.id);
          return h('li', {}, h('a', { class: 'sign lobby-sign', href: `room.html?id=${r.id}`, 'data-done': isDone },
            h('span', { class: 'sign__num' }, r.id),
            h('span', { class: 'sign__text' }, r.title, h('small', {}, isDone ? 'Visited' : r.hook))));
        }))));
}

/* ---------- Hall of Failures: object labels on a wall, grouped by year ---------- */

async function renderFailures() {
  const wall = main.querySelector('[data-failures]');
  let items;
  try {
    items = await getJSON('data/failures.json');
  } catch (err) {
    console.error(err);
    wall.closest('section').hidden = true;
    return;
  }
  const years = [...new Set(items.map((f) => f.year))].sort((a, b) => a - b);
  wall.replaceChildren(...years.map((year) => h('section', { class: 'failure-year reveal', 'aria-labelledby': `failures-${year}` },
    h('h3', { class: 'failure-year__num', id: `failures-${year}` }, year),
    h('ul', { class: 'failure-year__labels' }, items.filter((f) => f.year === year).map(failureLabel)))));
  observeReveals(wall);
}

function failureLabel(f) {
  const s = f.source || {};
  return h('li', { class: 'failure' },
    h('h4', { class: 'failure__title' }, f.title),
    h('p', { class: 'failure__what' }, f.what),
    h('p', { class: 'failure__lesson' }, f.lesson),
    s.url ? h('p', { class: 'failure__source' },
      h('a', { href: s.url, rel: 'noopener' }, s.title),
      [s.publisher, s.year].filter(Boolean).map((x) => `, ${x}`).join('')) : null);
}

/* ---------- Audio guide ---------- */

function mountGuide(museum) {
  const btn = main.querySelector('[data-guide]');
  const script = [
    'Welcome to Glassbox, a museum for opening the black box of AI.',
    'You are standing in the lobby. Ahead of you, in the middle of the hall, is the Black Box. It has three latches, and each one opens when you finish a wing\'s escape room.',
    ...museum.wings.map((w) => `Wing ${w.numeral}, ${w.name}. ${w.intro}`),
    'Every room asks you to make a guess, try an exhibit with your own hands, and answer one question before you leave. Each room you finish punches your ticket.',
    'Your progress stays in this browser, and nothing here needs a login.',
  ].join(' ');
  main.querySelector('[data-guide-script]').textContent = script;

  if (!('speechSynthesis' in window)) {
    btn.hidden = true;
    main.querySelector('.lobby-guide__script').open = true;
    return;
  }
  const reset = () => { btn.setAttribute('aria-pressed', 'false'); btn.textContent = 'Start the audio guide'; };
  btn.addEventListener('click', () => {
    if (btn.getAttribute('aria-pressed') === 'true') { speechSynthesis.cancel(); reset(); return; }
    btn.setAttribute('aria-pressed', 'true');
    btn.textContent = 'Stop the audio guide';
    speak(script, { onend: reset });
  });
}

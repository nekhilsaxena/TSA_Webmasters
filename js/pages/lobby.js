// Lobby: museum map with pins, the Black Box, three wing bands, audio guide.
import { h, getJSON, observeReveals, speak, toast } from '../shell.js';
import * as P from '../progress.js';

const main = document.getElementById('main');

// Where pins sit when img/map/pins.json is missing. These match the drawn floor plan below.
const DEFAULT_PINS = { 'wing-1': [17, 52], 'wing-2': [50, 21], 'wing-3': [83, 52], blackbox: [50, 58], here: [50, 91] };

init().catch((err) => {
  console.error(err);
  main.querySelector('[data-wings]')?.replaceChildren(h('div', { class: 'wrap section' },
    h('p', { class: 'notice' }, "The wing directory didn't load. Reload the page, or go straight to ",
      h('a', { href: 'wing.html?w=1' }, 'Wing I'), '.')));
});

// Load the museum index, then draw the parts of the lobby page.
async function init() {
  const museum = await getJSON('data/museum.json');
  mountMap(museum);
  renderBlackBox(museum);
  renderWings(museum);
  mountGuide(museum);
  renderFailures();
  import('../onboarding.js').then((o) => o.maybeAsk({ onDone: (ids) => { location.href = `room.html?id=${ids[0]}`; } })).catch((err) => console.error(err));
  if (P.isCurator()) toast('Curator Key on. Every room and latch is open in this browser.');
  P.onChange(() => { renderBlackBox(museum); renderWings(museum); });
  observeReveals();
}

/* ---------- Map ---------- */

// Pins on the map. Without the render, a drawn floor plan stands in.
async function mountMap(museum) {
  const frame = main.querySelector('[data-map]');
  const img = frame.querySelector('img');
  const loaded = await new Promise((resolve) => {
    if (img.complete) return resolve(img.naturalWidth > 0);
    img.addEventListener('load', () => resolve(true), { once: true });
    img.addEventListener('error', () => resolve(false), { once: true });
  });
  let pins = DEFAULT_PINS;
  if (loaded) {
    const custom = await getJSON('img/map/pins.json').catch(() => null);
    if (custom) pins = { ...DEFAULT_PINS, ...custom };
  } else {
    img.remove();
    frame.insertAdjacentHTML('afterbegin', floorPlanSVG());
    frame.classList.add('lobby-map__frame--plan');
  }

  // Pin positions as percentages, so they follow the picture at any width.
  const at = (key) => ({ left: `${pins[key][0]}%`, top: `${pins[key][1]}%` });
  for (const w of museum.wings) {
    const done = P.punches(w.n).length;
    frame.append(h('a', { class: 'pin map-pin', href: `#wing-${w.n}`, 'data-wing': w.n, style: at(`wing-${w.n}`) },
      h('span', { class: 'map-pin__num' }, w.numeral),
      h('span', { class: 'map-pin__name' }, w.name,
        h('small', {}, done ? `${done} of 6 rooms visited` : '6 rooms and an escape room'))));
  }
  frame.append(h('a', { class: 'pin map-pin map-pin--box', href: '#blackbox', style: at('blackbox') },
    h('span', { class: 'map-pin__num' }, h('span', { class: 'map-pin__cube', 'aria-hidden': 'true' })),
    h('span', { class: 'map-pin__name' }, 'The Black Box', h('small', {}, `${P.latches().length} of 3 latches open`))));
  frame.append(h('span', { class: 'map-here', style: at('here') },
    h('span', { class: 'map-here__dot', 'aria-hidden': 'true' }), 'You are here'));

  // When the pins shrink to numerals, the names are listed under the map.
  frame.after(h('ul', { class: 'lobby-map__legend', 'aria-hidden': 'true' },
    museum.wings.map((w) => h('li', {}, h('a', { class: 'sign', 'data-wing': w.n, href: `#wing-${w.n}`, tabindex: '-1' },
      h('span', { class: 'sign__num' }, w.numeral), h('span', { class: 'sign__text' }, w.name))))));
  fitPins(frame);
}

/* Full plates need room. On a phone, or when a bigger text size or wider reading font makes two plates
   touch or run off the screen, they shrink to numerals (css/pages/lobby.css, .lobby-map[data-compact]). */
function fitPins(frame) {
  const figure = frame.closest('.lobby-map');
  const phone = matchMedia('(max-width: 640px)');
  const crowded = () => {
    const gap = 6;
    const rects = [...frame.querySelectorAll('.map-pin, .map-here')].map((p) => p.getBoundingClientRect());
    const right = document.documentElement.clientWidth;
    return rects.some((a, i) => a.left < 0 || a.right > right || rects.slice(i + 1).some((b) =>
      a.left < b.right + gap && b.left < a.right + gap && a.top < b.bottom + gap && b.top < a.bottom + gap));
  };
  const fit = () => {
    figure.removeAttribute('data-compact');
    if (phone.matches || crowded()) figure.setAttribute('data-compact', '');
  };
  fit();
  let queued = false;
  const refit = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; fit(); }); } };
  addEventListener('resize', refit);
  addEventListener('glassbox:settings', refit);
  document.fonts?.addEventListener?.('loadingdone', refit);
}

// A drawn plan in SVG, used only when the map picture is missing.
function floorPlanSVG() {
  // A quiet top-down plan of the building. Wing rooms are drawn as cells, six per wing plus the escape room.
  const cells = (x, y, w, hgt, cols, rows) => {
    let out = '';
    for (let c = 1; c < cols; c++) out += `<line x1="${x + (w / cols) * c}" y1="${y}" x2="${x + (w / cols) * c}" y2="${y + hgt}"/>`;
    for (let r = 1; r < rows; r++) out += `<line x1="${x}" y1="${y + (hgt / rows) * r}" x2="${x + w}" y2="${y + (hgt / rows) * r}"/>`;
    return out;
  };
  return `<svg class="floorplan" viewBox="0 0 1000 700" role="img" aria-label="Floor plan of the museum: Wing I on the left, Wing II at the back, Wing III on the right, the Black Box in the central hall and the entrance at the front.">
    <rect class="fp-floor" x="40" y="40" width="920" height="620" rx="6"/>
    <rect class="fp-wing fp-w1" x="70" y="210" width="210" height="420"/>
    <rect class="fp-wing fp-w2" x="300" y="70" width="400" height="190"/>
    <rect class="fp-wing fp-w3" x="720" y="210" width="210" height="420"/>
    <g class="fp-cells">
      ${cells(70, 210, 210, 340, 2, 3)}<line x1="70" y1="550" x2="280" y2="550"/>
      ${cells(300, 70, 320, 190, 3, 2)}<line x1="620" y1="70" x2="620" y2="260"/>
      ${cells(720, 210, 210, 340, 2, 3)}<line x1="720" y1="550" x2="930" y2="550"/>
    </g>
    <rect class="fp-hall" x="300" y="280" width="400" height="350"/>
    <g class="fp-box"><rect x="455" y="370" width="90" height="70" rx="3"/><line x1="470" y1="392" x2="530" y2="392"/></g>
    <path class="fp-door" d="M450 630 h100"/>
    <path class="fp-walk" d="M500 628 V470 M500 360 V300 M420 330 H300 M580 330 H700 M500 300 V262"/>
  </svg>`;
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
  holder.replaceChildren(...museum.wings.map((w) => wingBand(w, museum)), upperBand(museum.lab, 'lab', 'Stations'), upperBand(museum.workshop, 'workshop', 'Rooms'));
  observeReveals(holder);
}

function wingBand(w, museum) {
  const done = P.punches(w.n);
  const latch = P.latches().includes(w.n);
  const img = h('img', { src: w.object, alt: w.objectAlt, loading: 'lazy', decoding: 'async', width: 640, height: 640 });
  const object = h('div', { class: 'lobby-wing__object' }, img);
  img.addEventListener('error', () => object.remove(), { once: true });

  return h('section', { class: 'band lobby-wing', 'data-wing': w.n, id: `wing-${w.n}`, 'aria-labelledby': `wing-${w.n}-title` },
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

// Upstairs: the Lab, five stations where the visitor trains real models in the browser, and the Workshop beside it.
function upperBand(lab, id, noun) {
  if (!lab) return null;
  return h('section', { class: 'band lobby-wing', 'data-wing': lab.n, id, 'aria-labelledby': `${id}-title` },
    h('div', { class: 'wrap' },
      h('div', { class: 'lobby-wing__head reveal' },
        h('p', { class: 'lobby-wing__numeral', 'aria-hidden': 'true' }, lab.numeral),
        h('h2', { class: 'headline', id: `${id}-title` }, lab.name),
        h('p', { class: 'lobby-wing__intro' }, lab.intro)),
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

// bring all the room and lesson sources to the visitor desk
import { h, getJSON, roomPath } from '../shell.js';

const list = document.getElementById('sources-list');

/* print just the part you chose */
// pick the section before opening the print window
document.querySelectorAll('[data-print]').forEach((btn) => btn.addEventListener('click', () => {
  document.body.dataset.printing = btn.dataset.print;
  window.print();
}));
window.addEventListener('afterprint', () => { delete document.body.dataset.printing; });
// use desk.html?print=reflection for the reflection PDF
const printParam = new URLSearchParams(location.search).get('print');
if (printParam) document.body.dataset.printing = printParam;

/* put the credits together */
loadSources().catch((err) => {
  console.error(err);
  list.replaceChildren(h('p', { class: 'notice' }, "The source list didn't load. Each room still lists its own sources under its exhibit."));
});

// give each source a key so we only list it once
const keyOf = (s) => (typeof s === 'string' ? s : (s.url || s.title || '')).trim().toLowerCase().replace(/\/+$/, '');

// list each source under the first room that used it
async function loadSources() {
  const museum = await getJSON('data/museum.json');
  // include every exhibit that uses sources
  const tool = museum.toolGallery;
  const floor = (f, n, where) => (f ? { n, numeral: f.numeral, name: f.name, rooms: f.stations, lab: true, where } : null);
  const lab = floor(museum.lab, 4, 'upstairs'), under = floor(museum.undercroft, 6, 'below');
  const groups = [
    ...museum.wings.map((w) => ({ ...w, list: [...w.rooms, ...(tool && tool.wing === w.n ? [tool] : []), w.escape] })),
    ...(lab ? [{ ...lab, list: lab.rooms }] : []),
    ...(museum.workshop ? [{ ...museum.workshop, lab: true, where: 'upstairs', list: museum.workshop.rooms }] : []),
    ...(under ? [{ ...under, list: under.rooms }] : []),
  ];
  const rooms = groups.flatMap((w) => w.list.map((r) => ({ ...r, wing: w })));
  const pathFor = roomPath;
  // pull in the extra credits from each lesson file
  const lessonFor = (id) => (/\.E$/.test(id) ? null : getJSON(`data/learn/${id}.json`).catch(() => null));
  const [files, lessons, failures] = await Promise.all([
    Promise.allSettled(rooms.map((r) => getJSON(pathFor(r.id)))),
    Promise.all(rooms.map((r) => lessonFor(r.id))),
    getJSON('data/failures.json').catch(() => []),
  ]);

  // find where each source showed up first
  const seen = new Map(); // remember which rooms used it
  const byRoom = new Map(); // group new sources by room
  files.forEach((res, i) => {
    if (res.status !== 'fulfilled') return;
    const id = rooms[i].id;
    const own = [];
    for (const s of [...(res.value.sources || []), ...lessonSources(lessons[i])]) {
      const k = keyOf(s);
      if (!k) continue;
      if (seen.has(k)) { if (!seen.get(k).includes(id)) seen.get(k).push(id); continue; }
      seen.set(k, [id]);
      own.push(s);
    }
    byRoom.set(id, own);
  });

  const jump = []; // keep a link and count for each wing beside the list
  const wings = groups.map((w) => {
    const items = w.list.filter((r) => byRoom.get(r.id)?.length);
    if (!items.length) return null;
    const count = items.reduce((n, r) => n + byRoom.get(r.id).length, 0);
    jump.push(jumpLink(`src-${w.n}`, w.lab ? w.name : `Wing ${w.numeral}`, w.lab ? w.where[0].toUpperCase() + w.where.slice(1) : w.name, count, w.n));
    return h('section', { class: 'desk-wing', 'data-wing': w.n, id: `src-${w.n}` },
      h('h3', { class: 'desk-wing__name' }, w.lab ? `${w.name} (${w.where})` : `Wing ${w.numeral}: ${w.name}`),
      items.map((r) => h('div', { class: 'desk-room' },
        h('p', { class: 'desk-room__name' },
          h('a', { href: `room.html?id=${r.id}` }, h('span', { class: 'desk-room__id' }, r.id), ` ${r.title}`)),
        h('ul', { class: 'desk-refs', role: 'list' }, byRoom.get(r.id).map((s) => ref(s, seen.get(keyOf(s)).slice(1)))))));
  }).filter(Boolean);

  const fails = (Array.isArray(failures) ? failures : []).filter((f) => f.source);
  if (fails.length) jump.push(jumpLink('src-hall', 'Hall of Failures', 'Real cases', fails.length));
  const hall = fails.length ? h('section', { class: 'desk-wing desk-wing--hall', id: 'src-hall' },
    h('h3', { class: 'desk-wing__name' }, 'Hall of Failures'),
    h('ul', { class: 'desk-refs', role: 'list' }, fails.map((f) => ref(f.source, [], `${f.year ? `${f.year}, ` : ''}${f.title}`)))) : null;

  const total = seen.size + fails.length;
  document.getElementById('sources-jump')?.replaceChildren(h('ul', { role: 'list' }, jump));
  list.replaceChildren(
    h('p', { class: 'desk-count' },
      h('span', { class: 'desk-count__num' }, String(total)),
      h('span', { class: 'desk-count__text' }, `sources across ${byRoom.size} rooms${fails.length ? ' and the Hall of Failures' : ''}`)),
    ...wings, hall);
}

/** credit the reading material and the video channel */
function lessonSources(lesson) {
  if (!lesson) return [];
  const v = lesson.video;
  const video = v?.youtube
    ? [{ title: v.title, publisher: `${v.channel}, YouTube (video in the Learn step)`, url: `https://www.youtube.com/watch?v=${encodeURIComponent(v.youtube)}` }]
    : [];
  return [...(lesson.sources || []), ...video];
}

// show the source count in the side link
function jumpLink(id, name, note, count, wing) {
  return h('li', { 'data-wing': wing },
    h('a', { href: `#${id}` },
      h('span', { class: 'desk-jump__name' }, name),
      h('span', { class: 'desk-jump__note' }, note),
      h('span', { class: 'desk-jump__count' }, String(count), h('span', { class: 'visually-hidden' }, ' sources'))));
}

// link the title when we have a URL
function ref(s, alsoIn, context) {
  const src = typeof s === 'string' ? { title: s } : s;
  const title = src.url
    ? h('a', { href: src.url, target: '_blank', rel: 'noopener' }, src.title || src.url)
    : h('span', {}, src.title);
  const meta = [src.publisher, src.year].filter(Boolean).join(', ');
  return h('li', { class: 'desk-ref' },
    h('p', { class: 'desk-ref__title' }, title),
    meta ? h('p', { class: 'desk-ref__meta' }, meta) : null,
    context ? h('p', { class: 'desk-ref__meta' }, `For: ${context}`) : null,
    alsoIn.length ? h('p', { class: 'desk-ref__also' }, `Also used in ${andList(alsoIn)}`) : null);
}

const andList = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/* read one entry per workday from data/worklog.json */
const longDate = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'long', day: 'numeric', year: 'numeric' });
const SHOWN = 5; // how many tasks to show before folding the rest

getJSON('data/worklog.json').then((log) => {
  const total = log.reduce((a, d) => a + d.commits, 0);
  document.getElementById('worklog-list').replaceChildren(
    h('p', { class: 'desk-prose' }, `${log.length} working days and ${total} saved changes, oldest first. The full history is in the project's git log.`),
    h('ol', { class: 'desk-log', role: 'list' }, log.map((d) => h('li', { class: 'desk-log__day' },
      h('p', { class: 'desk-log__date' }, longDate.format(new Date(`${d.date}T12:00:00`)),
        h('span', { class: 'desk-log__count' }, `${d.commits} ${d.commits === 1 ? 'change' : 'changes'}`)),
      h('ul', { class: 'desk-log__work' }, d.work.slice(0, SHOWN).map((w) => h('li', {}, w))),
      d.work.length > SHOWN ? h('details', { class: 'desk-log__more' },
        h('summary', {}, `${d.work.length - SHOWN} more`),
        h('ul', { class: 'desk-log__work' }, d.work.slice(SHOWN).map((w) => h('li', {}, w)))) : null))));
}).catch((err) => {
  console.error(err);
  document.getElementById('worklog-list').replaceChildren(h('p', { class: 'notice' }, "The work log didn't load. Reload the page to try again."));
});

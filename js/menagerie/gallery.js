// The hall of glass cases: every creature handed over lives on in a vitrine, running its own brain on its job site.
// Default export: the hall's cases (mounted below the request desk). mountCase: one case inspected (gallery-case.js).
import { h } from '../shell.js';
import { settleIn } from '../motion.js';
import { habitat, theatre } from './gallery-sim.js';
import { opening, pct, servedLine, jobName } from './gallery-case.js';
import { mountCases3D } from './hall-cases.js';

export { mountCase } from './gallery-case.js';

function vitrine(c, ctx) {
  const canvas = h('canvas', { class: 'mg-gallery__habitat', 'aria-hidden': 'true' });
  const brain = h('canvas', { class: 'mg-gallery__brain', 'aria-hidden': 'true' });
  const el = h('button', {
    class: 'mg-gallery__case', type: 'button',
    'aria-label': `${c.name}, ${jobName(c).toLowerCase()}. ${servedLine(c)}. Open its case.`,
  },
  h('span', { class: 'mg-gallery__cornice', 'aria-hidden': 'true' }),
  h('span', { class: 'mg-gallery__vitrine' }, canvas, brain, h('span', { class: 'mg-gallery__glass', 'aria-hidden': 'true' })),
  h('span', { class: 'mg-gallery__base' },
    h('span', { class: 'mg-gallery__label' },
      h('span', { class: 'mg-gallery__name' }, c.name, c.seal ? h('span', { class: 'mg-gallery__seal', title: 'Gold seal: as small as the job needed' }) : null),
      h('span', { class: 'mg-gallery__job' }, jobName(c)),
      h('span', { class: 'mg-gallery__served' }, servedLine(c)),
      h('span', { class: 'mg-gallery__scores' },
        h('span', null, 'Grounds ', h('b', null, pct(c.train))),
        h('span', null, 'Job site ', h('b', null, pct(c.test)))))));
  el.addEventListener('click', () => {
    const r = el.querySelector('.mg-gallery__vitrine').getBoundingClientRect();
    opening.origin = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    ctx.go('case', { case: c.id });
  });
  return { el, canvas, brain, hab: habitat(c) };
}

function empty() {
  const plinth = () => h('li', { class: 'mg-gallery__plinth' },
    h('span', { class: 'mg-gallery__cover', 'aria-hidden': 'true' }),
    h('span', { class: 'mg-gallery__stone', 'aria-hidden': 'true' }, h('span', { class: 'mg-gallery__tag' }, 'Reserved')));
  return h('div', { class: 'mg-gallery__empty' },
    h('ul', { class: 'mg-gallery__plinths', 'aria-hidden': 'true' }, plinth(), plinth(), plinth()),
    h('p', { class: 'mg-gallery__invite' }, 'Every creature you hand over ends up here.'));
}

export default function mount(el, ctx) {
  if (ctx.stage) return mountCases3D(el, ctx); // the cases in 3D; below are the flat cases for browsers without WebGL
  const cases = [...ctx.store.load().cases].sort((a, b) => (b.born || 0) - (a.born || 0));
  el.classList.add('mg-gallery');
  if (!cases.length) { el.hidden = true; return () => {}; } // nothing to show before the first hand-over
  el.append(h('div', { class: 'mg-gallery__head' },
    h('h2', { class: 'mg-h2', id: 'mg-cases-h' }, 'Your cases'),
    cases.length ? h('p', { class: 'mg-lede' }, `${cases.length} ${cases.length === 1 ? 'creature lives' : 'creatures live'} here, each still doing its job. Open a case to watch it think.`) : null));
  if (!cases.length) { el.append(empty()); return () => {}; }

  const items = [];
  for (const c of cases) {
    try { items.push(vitrine(c, ctx)); } catch (err) { console.warn(`Case ${c.id} could not be set up`, err); }
  }
  const list = h('ul', { class: 'mg-gallery__grid' }, items.map((it) => h('li', null, it.el)));
  el.append(list);
  settleIn([...list.children], 120);
  return theatre(items, { calm: ctx.calm });
}

// One case inspected: the creature in a big habitat on its job site, its brain beside it lit by what it does,
// and its story on a plaque. mountCase(el, ctx) with ctx.params.case = the creature's id.
import { h } from '../shell.js';
import { unfold } from '../motion.js';
import { JOBS } from './jobs.js';
import { PARTS, energyCost } from './parts.js';
import { habitat, paint, paintBrain } from './gallery-sim.js';
import { mountCase3D } from './hall-case.js';
import { room } from './hall-room.js';

/** Where the hall's case was clicked, so the inspected case unfolds out of it. Set by the hall, read once here. */
export const opening = { origin: null };

export const pct = (x) => `${Math.round((x || 0) * 100)}%`;
const lower = (s) => (s ? s[0].toLowerCase() + s.slice(1) : '');
export const servedLine = (c) => `Served ${lower(c.request?.client?.name) || 'a visitor'}`;
export const jobName = (c) => JOBS[c.request?.job]?.name || 'Creature';

const meter = (label, value, wing) => h('div', { class: 'mg-meter' },
  h('div', { class: 'mg-meter__label' }, h('span', null, label), h('span', null, pct(value))),
  h('div', { class: 'mg-meter__bar', role: 'img', 'aria-label': `${label}: ${pct(value)}` },
    h('div', { class: `mg-meter__fill${wing ? ' mg-meter__fill--wing' : ''}`, style: { width: pct(value) } })));

const fact = (term, ...desc) => h('div', null, h('dt', null, term), h('dd', null, ...desc));

function plaque(c) {
  const b = c.body || { senses: [], neurons: 0 };
  const senses = b.senses.map((id) => PARTS[id]?.name || id).join(', ');
  const back = c.returned || 0;
  return h('section', { class: 'mg-panel mg-case__plaque', 'aria-labelledby': 'mg-case-story' },
    h('h3', { class: 'mg-case__sub', id: 'mg-case-story' }, 'Its story'),
    h('figure', { class: 'mg-case__request' },
      h('blockquote', null, h('p', null, c.request?.text || 'A creature raised for the gallery.')),
      h('figcaption', null, c.request?.client?.name || 'A visitor', c.request?.client?.role ? h('span', null, c.request.client.role) : null)),
    h('dl', { class: 'mg-case__facts' },
      fact('Senses', senses || 'None'),
      fact('Brain', `${b.neurons} neurons`),
      fact('Moves on', b.move === 'fins' ? 'Fins' : 'Legs'),
      fact('Energy', `${energyCost(b)} a second`),
      fact('Raised for', `${c.gen || 0} generations`),
      fact('Sent back', back ? `${back} ${back === 1 ? 'time' : 'times'}` : 'Never')),
    h('div', { class: 'mg-case__meters' },
      meter('On its grounds', c.train),
      meter('On the job site', c.test, true)),
    c.seal ? h('p', { class: 'mg-case__seal' }, h('span', { class: 'mg-gallery__seal', 'aria-hidden': 'true' }), 'Gold seal: it did the job at or under par, as small as the job needed.') : null);
}

export function mountCase(el, ctx) {
  const id = ctx.params.case || ctx.params.id;
  const c = ctx.store.load().cases.find((x) => x.id === id);
  el.classList.add('mg-case');
  const back = h('button', { class: 'btn btn--ghost', type: 'button', onclick: () => ctx.go('hall') }, 'Back to the hall');
  if (!c) {
    if (ctx.stage) room(ctx.stage);
    el.append(h('section', { class: ctx.stage ? 'mg-hud mg-hud--tl' : null },
      h('h2', { class: ctx.stage ? 'mg-hud__title' : 'mg-h2' }, 'This case is empty'),
      h('p', { class: ctx.stage ? 'mg-hud__text' : 'mg-lede' }, 'The creature that lived here has been released.'), h('div', { class: 'btn-row' }, back)));
    return () => {};
  }
  if (ctx.stage) return mountCase3D(el, ctx, c);

  const arena = h('canvas', { class: 'mg-arena mg-case__arena', role: 'img', 'aria-label': `${c.name} at work on its job site` });
  const brainCv = h('canvas', { class: 'mg-case__brain', role: 'img', 'aria-label': `${c.name}'s brain, lit by what it senses and does` });
  const sees = h('button', { class: 'btn btn--ghost btn--small', type: 'button', 'aria-pressed': 'true' }, 'Show what it sees');
  const stage = h('div', { class: 'mg-case__stage' },
    h('div', { class: 'mg-case__vitrine' }, arena, h('span', { class: 'mg-gallery__glass', 'aria-hidden': 'true' })),
    h('div', { class: 'mg-case__controls' }, sees, h('p', { class: 'mg-case__day small', 'aria-live': 'off' }, 'Day 1')));
  const mind = h('section', { class: 'mg-case__mind', 'aria-labelledby': 'mg-case-brain' },
    h('h3', { class: 'mg-case__sub', id: 'mg-case-brain' }, 'Its brain, live'),
    brainCv,
    h('p', { class: 'small mg-case__key' }, 'Senses on the left, neurons in the middle, actions on the right. Bright lines are the connections firing now.'));

  const release = h('button', { class: 'btn btn--ghost btn--small mg-case__release', type: 'button' }, 'Release it');
  const confirm = h('div', { class: 'mg-case__confirm', role: 'group', 'aria-label': 'Release this creature', hidden: true },
    h('p', null, `Release ${c.name}? Its case will be empty for good. Your reputation stays.`),
    h('div', { class: 'btn-row' },
      h('button', { class: 'btn btn--wing btn--small', type: 'button', onclick: () => {
        ctx.store.update((s) => { s.cases = s.cases.filter((x) => x.id !== c.id); });
        ctx.go('hall');
      } }, `Release ${c.name}`),
      h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: () => { confirm.hidden = true; release.hidden = false; release.focus(); } }, 'Keep it')));
  release.addEventListener('click', () => { release.hidden = true; confirm.hidden = false; confirm.querySelector('button').focus(); });

  el.append(
    h('header', { class: 'mg-case__head' },
      h('p', { class: 'mg-case__kicker' }, `${jobName(c)}. ${servedLine(c)}`),
      h('h2', { class: 'mg-case__name' }, c.name, c.seal ? h('span', { class: 'mg-gallery__seal', title: 'Gold seal' }) : null)),
    h('div', { class: 'mg-case__show' }, stage, mind),
    plaque(c),
    h('div', { class: 'btn-row mg-case__actions' },
      h('button', { class: 'btn btn--wing', type: 'button', onclick: () => ctx.go('bench', { case: c.id }) }, 'Look inside its brain'),
      back, release),
    confirm);

  // The case opens out of the vitrine that was clicked in the hall
  const vit = stage.firstChild;
  if (opening.origin) { unfold(vit, opening.origin); opening.origin = null; }

  let hab;
  try { hab = habitat(c); } catch (err) { console.warn(`Case ${c.id} could not be set up`, err); return () => {}; }
  const day = stage.querySelector('.mg-case__day');
  let seeing = true, raf = 0, last = 0, loop = hab.loop;
  sees.addEventListener('click', () => { seeing = !seeing; sees.setAttribute('aria-pressed', String(seeing)); draw(); });
  const draw = () => {
    paint(hab, arena, { rays: seeing, attention: seeing });
    paintBrain(hab, brainCv, { labels: brainCv.clientWidth >= 380, pad: 12 });
    if (hab.loop !== loop) { loop = hab.loop; day.textContent = `Day ${loop}`; }
  };
  // The simulation is the exhibit, not decoration, so it keeps running in Calm mode (the spec's rule for the sim)
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    if (now - last < 1000 / 30) return;
    last = now;
    hab.advance(1);
    draw();
  };
  const run = () => { cancelAnimationFrame(raf); raf = document.hidden ? 0 : requestAnimationFrame(frame); };
  document.addEventListener('visibilitychange', run);
  addEventListener('resize', draw);
  draw();
  run();
  return () => { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', run); removeEventListener('resize', draw); };
}

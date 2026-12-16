// Screen: raise. First the visitor picks one to three grounds (the training data), then watches evolution
// raise the creature's brain on them (raise-run.js). Works on the store's `active` creature.
// Contract: docs/superpowers/specs/2026-12-16-menagerie-design.md
import { h } from '../shell.js';
import { settleIn } from '../motion.js';
import { GROUNDS, JOBS } from './jobs.js';
import { createWorld } from './world.js';
import { drawWorld, fit } from './draw.js';
import { hashSeed } from './rng.js';
import { mountRun } from './raise-run.js';

const MAX = 3;
const pct = (x) => `${Math.round(x * 100)}%`;
const lower = (s) => s[0].toLowerCase() + s.slice(1);

/** The compact header: who it is, who asked, what for. Shared by both phases. */
function header(a) {
  const r = a.request, job = JOBS[r.job];
  return h('header', { class: 'mg-raise-head mg-panel' },
    h('ol', { class: 'mg-steps', 'aria-label': 'Steps' },
      ['Request', 'Body', 'Raise', 'Prove', 'Hand over'].map((s) => h('li', { 'aria-current': s === 'Raise' ? 'step' : null }, s))),
    h('div', { class: 'mg-raise-head__row' },
      h('div', { class: 'mg-raise-head__who' },
        h('p', { class: 'mg-raise-head__kicker' }, `${job?.name || 'Creature'} for ${lower(r.client.name)}`),
        h('h2', { class: 'mg-raise-head__name' }, a.name || 'Your creature')),
      h('p', { class: 'mg-raise-head__target' }, h('span', {}, 'Needs'), h('strong', {}, pct(r.target)), h('span', {}, `at ${lower(r.site.name)}`))),
    h('blockquote', { class: 'mg-raise-head__quote' }, r.text));
}

/** Phase one: the grounds as tiles with a small top-down preview, next to the client's hints. */
function picker(el, ctx, chosen, onRaise) {
  const a = ctx.store.load().active, r = a.request;
  const status = h('p', { class: 'mg-raise-pick__count', role: 'status' });
  const go = h('button', { class: 'btn btn--wing', type: 'button' }, 'Raise it here');
  const tiles = Object.values(GROUNDS).map((g) => {
    const cv = h('canvas', { class: 'mg-raise-tile__map', 'aria-hidden': 'true' });
    const tile = h('button', { class: 'mg-raise-tile', type: 'button', 'aria-pressed': String(chosen.includes(g.id)), 'data-id': g.id },
      cv,
      h('span', { class: 'mg-raise-tile__name' }, g.name),
      h('span', { class: 'mg-raise-tile__blurb' }, g.blurb),
      h('span', { class: 'mg-raise-tile__mark', 'aria-hidden': 'true' }));
    tile.addEventListener('click', () => {
      const i = chosen.indexOf(g.id);
      if (i >= 0) chosen.splice(i, 1);
      else if (chosen.length < MAX) chosen.push(g.id);
      else { status.textContent = 'Three grounds at most. Take one away first.'; return; }
      sync();
    });
    return { tile, cv, g };
  });
  function sync() {
    for (const { tile, g } of tiles) tile.setAttribute('aria-pressed', String(chosen.includes(g.id)));
    go.disabled = !chosen.length;
    status.textContent = chosen.length
      ? `${chosen.length} of ${MAX} chosen. ${chosen.length > 1 ? 'Each generation takes longer, but it sees more.' : 'Quick to raise, but it only knows this one place.'}`
      : 'Choose at least one.';
  }
  go.addEventListener('click', () => onRaise([...chosen]));
  const grid = h('div', { class: 'mg-raise-pick__grid' }, tiles.map((t) => t.tile));
  // The hints come before the tiles on a phone; the bar with the count and the button stays in view while picking
  el.append(
    h('section', { class: 'mg-raise-pick', 'aria-labelledby': 'mg-raise-pick-h' },
      h('div', { class: 'mg-raise-pick__head' },
        h('h2', { class: 'mg-h2', id: 'mg-raise-pick-h' }, 'Choose its grounds'),
        h('p', { class: 'mg-lede' }, 'A creature learns only from the places it grows up in. Pick one to three. More grounds make each generation slower, but it sees more.')),
      h('aside', { class: 'mg-raise-hints mg-panel', 'aria-labelledby': 'mg-raise-hints-h' },
        h('h3', { class: 'mg-raise-hints__h', id: 'mg-raise-hints-h' }, 'What the client mentioned'),
        h('p', { class: 'mg-raise-hints__site' }, `The job site is ${lower(r.site.name)}.`),
        h('ul', { class: 'mg-raise-hints__list' }, r.hints.map((t) => h('li', {}, t)))),
      grid,
      h('div', { class: 'mg-raise-pick__bar' }, status,
        h('div', { class: 'btn-row' }, go, h('button', { class: 'mg-raise-link', type: 'button', onclick: () => ctx.go('design') }, 'Change the body')))));
  sync();
  // Draw each preview once it has a size: the same kind of arena it will grow up in, seen from above
  for (const { cv, g } of tiles) {
    const world = createWorld(g, r, hashSeed(r.seed, 'preview', g.id));
    drawWorld(cv.getContext('2d'), world, fit(cv, world), {});
  }
  settleIn([...grid.children]);
  ctx.note('grounds');
}

export default function mount(el, ctx) {
  const a = ctx.store.load().active;
  if (!a) { ctx.go('hall'); return () => {}; }
  el.classList.add('mg-raise');
  const body = h('div', { class: 'mg-raise-body' });
  el.append(header(a), body);
  let stop = null;
  const chosen = (a.grounds || []).filter((id) => GROUNDS[id]).slice(0, MAX);

  function showPicker() {
    stop?.(); stop = null;
    body.replaceChildren();
    picker(body, ctx, chosen, (grounds) => {
      ctx.store.update((s) => { if (s.active) s.active.grounds = grounds; });
      showRun();
    });
  }
  function showRun() {
    body.replaceChildren();
    stop = mountRun(body, ctx, { onGrounds: showPicker });
  }
  // A creature already raising on chosen grounds goes straight back to the arena
  if (chosen.length && a.gen > 0) showRun(); else showPicker();
  return () => { stop?.(); stop = null; };
}

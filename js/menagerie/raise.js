// Screen: raise. First the visitor picks one to three grounds (the training data), each shown in 3D behind the
// picker as it is chosen, then watches evolution raise the creature's brain on them (raise-run.js). Works on the
// store's `active` creature. Contract: docs/superpowers/specs/2026-12-16-menagerie-design.md
import { h } from '../shell.js';
import { settleIn } from '../motion.js';
import { GROUNDS, JOBS } from './jobs.js';
import { createWorld } from './world.js';
import { drawWorld, fit } from './draw.js';
import { hashSeed } from './rng.js';
import { mountRun } from './raise-run.js';
import { farOf } from './raise-stage.js';
import { createArena } from './stage/arena.js';

const MAX = 3;
const pct = (x) => `${Math.round(x * 100)}%`;
const lower = (s) => s[0].toLowerCase() + s.slice(1);

/** The compact header: who it is, who asked, what for. The picker also shows the client's words. */
function header(a, quote) {
  const r = a.request, job = JOBS[r.job];
  return h('header', { class: 'mg-raise-head' },
    h('ol', { class: 'mg-steps', 'aria-label': 'Steps' },
      ['Request', 'Body', 'Raise', 'Prove', 'Hand over'].map((s) => h('li', { 'aria-current': s === 'Raise' ? 'step' : null }, s))),
    h('p', { class: 'mg-hud__kicker' }, `${job?.name || 'Creature'} for ${lower(r.client.name)}`),
    h('h2', { class: 'mg-hud__title mg-raise-head__name' }, a.name || 'Your creature'),
    h('p', { class: 'mg-raise-head__target' }, h('span', {}, 'Needs'), h('strong', {}, pct(r.target)), h('span', {}, `at ${lower(r.site.name)}`)),
    quote ? h('blockquote', { class: 'mg-raise-head__quote' }, r.text) : null);
}

/** Phase one: the grounds as compact tiles; the one in focus stands behind the HUD in 3D (or a 2D map). */
function picker(el, ctx, chosen, onRaise) {
  const a = ctx.store.load().active, r = a.request, stage = ctx.stage;
  const status = h('p', { class: 'mg-raise-pick__count', role: 'status' });
  const about = h('p', { class: 'mg-raise-pick__about' });
  const flat = stage ? null : h('canvas', { class: 'mg-arena mg-raise-pick__map', 'aria-hidden': 'true' });
  const go = h('button', { class: 'btn btn--wing btn--small', type: 'button' }, 'Raise it here');
  let shown = null, arena = null;
  // Show a sample of a ground: the same kind of arena it will grow up in
  function preview(g) {
    if (shown === g.id) return;
    shown = g.id;
    about.replaceChildren(h('strong', {}, g.name), ` ${g.blurb}`);
    const world = createWorld(g, r, hashSeed(r.seed, 'preview', g.id));
    if (!stage) { drawWorld(flat.getContext('2d'), world, fit(flat, world), {}); return; }
    const old = arena, first = !old;
    arena = createArena(world);
    stage.set.add(arena.group);
    if (old) { stage.set.remove(old.group); old.dispose(); }
    stage.light(arena.lighting());
    const p = arena.pose();
    if (first) stage.fly(farOf(p), 0);
    stage.fly(p, first ? 1600 : 700).then(() => { if (arena) stage.orbit(true, { yaw: 0.9 }); });
    stage.describe(`A sample of ${lower(g.name)}, seen from above. ${g.blurb}`);
  }
  const tiles = Object.values(GROUNDS).map((g) => {
    const tile = h('button', { class: 'mg-raise-tile', type: 'button', 'aria-pressed': String(chosen.includes(g.id)), 'data-id': g.id },
      h('span', { class: 'mg-raise-tile__name' }, g.name),
      h('span', { class: 'visually-hidden' }, g.blurb),
      h('span', { class: 'mg-raise-tile__mark', 'aria-hidden': 'true' }));
    tile.addEventListener('focus', () => preview(g));
    tile.addEventListener('click', () => {
      preview(g);
      const i = chosen.indexOf(g.id);
      if (i >= 0) chosen.splice(i, 1);
      else if (chosen.length < MAX) chosen.push(g.id);
      else { status.textContent = 'Three grounds at most. Take one away first.'; return; }
      sync();
    });
    return { tile, g };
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
  el.append(
    h('section', { class: 'mg-hud mg-hud--tl mg-raise-info', 'aria-label': 'The request' }, header(a, true),
      h('div', { class: 'mg-raise-hints' },
        h('h3', { class: 'mg-raise-hints__h' }, 'What the client mentioned'),
        h('p', { class: 'mg-raise-hints__site' }, `The job site is ${lower(r.site.name)}.`),
        h('ul', { class: 'mg-raise-hints__list' }, r.hints.map((t) => h('li', {}, t))))),
    h('section', { class: 'mg-hud mg-hud--tr mg-raise-pick', 'aria-labelledby': 'mg-raise-pick-h' },
      h('h2', { class: 'mg-hud__title', id: 'mg-raise-pick-h' }, 'Choose its grounds'),
      h('p', { class: 'mg-hud__text' }, 'A creature learns only from the places it grows up in. Pick one to three.'),
      grid, flat, about, status,
      h('div', { class: 'btn-row' }, go, h('button', { class: 'mg-raise-link', type: 'button', onclick: () => ctx.go('design') }, 'Change the body'))));
  sync();
  preview(GROUNDS[chosen[0]] || tiles[0].g);
  settleIn([...grid.children]);
  ctx.note('grounds');
  return () => { if (arena) { stage.set.remove(arena.group); arena.dispose(); arena = null; } };
}

export default function mount(el, ctx) {
  const a = ctx.store.load().active;
  if (!a) { ctx.go('hall'); return () => {}; }
  el.classList.add('mg-raise');
  let stop = null;
  const chosen = (a.grounds || []).filter((id) => GROUNDS[id]).slice(0, MAX);

  function swap(fn) { stop?.(); stop = null; ctx.stage?.orbit(false); el.replaceChildren(); stop = fn(); }
  function showPicker() {
    swap(() => picker(el, ctx, chosen, (grounds) => {
      ctx.store.update((s) => { if (s.active) s.active.grounds = grounds; });
      showRun();
    }));
  }
  function showRun() { swap(() => mountRun(el, ctx, { onGrounds: showPicker, head: header(a, false) })); }
  // A creature already raising on chosen grounds goes straight back to the arena
  if (chosen.length && a.gen > 0) showRun(); else showPicker();
  return () => { stop?.(); stop = null; };
}

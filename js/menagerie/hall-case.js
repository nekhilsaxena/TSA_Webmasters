// One case inspected, in 3D: the camera comes close in the gallery, where the creature's case has opened out into a
// model of its job site on a marble plinth in the aisle, and the creature works there on its own brain, a new day
// each time the last one ends. The HUD carries its plaque, its brain live, and the actions. Mounted by
// gallery-case.js when the page has a 3D stage.
import { h } from '../shell.js';
import { MAT } from './stage/look.js';
import { createArena } from './stage/arena.js';
import { createCreature } from './stage/creature.js';
import { DT } from './world.js';
import { PARTS } from './parts.js';
import { habitat, paintBrain } from './gallery-sim.js';
import { servedLine, jobName, scoreLine, taughtLine } from './gallery-case.js';
import { room, view, fly, fit, tintOf, PLINTH } from './hall-room.js';

const fact = (term, value, wide) => h('div', wide ? { class: 'mg-hall-facts__wide' } : null, h('dt', null, term), h('dd', null, value));
const seal = () => h('span', { class: 'mg-gallery__seal', 'aria-hidden': 'true' });

function plinth(stage, pw, pd, ph) {
  const { THREE } = stage, g = new THREE.Group();
  const box = (w, hh, d, m, y) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), m); o.position.y = y; o.castShadow = o.receiveShadow = true; g.add(o); };
  box(pw + 0.2, 0.12, pd + 0.2, MAT.walnut, 0.06);
  box(pw, ph - 0.16, pd, MAT.marble, 0.12 + (ph - 0.16) / 2);
  box(pw + 0.06, 0.04, pd + 0.06, MAT.gilt, ph - 0.02);
  return g;
}

function plaque(c) {
  const b = c.body || { senses: [], neurons: 0 }, back = c.returned || 0;
  return h('section', { class: 'mg-hud mg-hud--tl mg-hall-panel mg-hall-plaque', 'aria-labelledby': 'mg-case-name' },
    h('p', { class: 'mg-hud__kicker' }, `${jobName(c)}. ${servedLine(c)}`),
    h('h2', { class: 'mg-hud__title mg-hall-plaque__name', id: 'mg-case-name' }, c.name, c.seal ? seal() : null),
    c.request?.text ? h('blockquote', { class: 'mg-hall-plaque__quote' }, h('p', null, c.request.text)) : null,
    h('dl', { class: 'mg-hall-facts' },
      scoreLine(c) ? fact('Proving', scoreLine(c), true) : null,
      taughtLine(c) ? fact('Taught with', taughtLine(c)) : null,
      fact('Sent back', back ? `${back} ${back === 1 ? 'time' : 'times'}` : 'Never'),
      fact('Senses', b.senses.map((id) => PARTS[id]?.name || id).join(', ') || 'None'),
      fact('Brain', `${b.neurons} neurons`)),
    c.seal ? h('p', { class: 'mg-hall-card__small mg-hall-plaque__seal' }, seal(), 'Gold seal: it did the job at or under par.') : null);
}

export function mountCase3D(el, ctx, c) {
  const { stage, go } = ctx, { THREE } = stage;
  room(stage);
  let hab;
  try { hab = habitat(c); } catch (err) {
    console.warn(`Case ${c.id} could not be set up`, err);
    el.append(plaque(c));
    return () => {};
  }

  // The plinth in the aisle, and the job site shrunk onto it
  const [px, pz] = PLINTH, { w, h: d } = hab.world, k = Math.min(2.6 / w, 1.8 / d), PH = 0.8;
  const stand = plinth(stage, (w + 3) * k + 0.1, (d + 3) * k + 0.1, PH);
  stand.position.set(px, 0, pz);
  const holder = new THREE.Group();
  holder.scale.setScalar(k); holder.position.set(px, PH + 0.31 * k, pz);
  const lamp = new THREE.PointLight('#FFF1D6', 2.2, 6, 1.4);
  lamp.position.set(px, 3, pz + 0.6);
  stage.set.add(stand, holder, lamp);
  const rig = createCreature(c.body, { brain: hab.agent.brain, tint: tintOf(c) });
  let arena = null, loop = 0;
  function newDay() { // each day is a fresh seed of the site, so the arena is rebuilt around the creature
    if (arena) { arena.group.remove(rig.group); holder.remove(arena.group); arena.dispose(); }
    arena = createArena(hab.world);
    arena.group.add(rig.group);
    holder.add(arena.group);
    arena.follow(hab.agent);
    loop = hab.loop;
    day.textContent = `Day ${loop}. Drag to look around.`;
  }

  /* ---------- HUD ---------- */
  const day = h('p', { class: 'mg-hint' });
  const brainCv = h('canvas', { class: 'mg-hall-brain', role: 'img', 'aria-label': `${c.name}'s brain, lit by what it senses and does` });
  const sees = h('button', { class: 'btn btn--ghost btn--small', type: 'button', 'aria-pressed': 'true' }, 'Show what it sees');
  const release = h('button', { class: 'btn btn--ghost btn--small', type: 'button' }, 'Release it');
  const confirm = h('div', { role: 'group', 'aria-labelledby': 'mg-case-release', hidden: true },
    h('p', { class: 'mg-hud__text', id: 'mg-case-release' }, `Release ${c.name}? Its case will be empty for good. Your reputation stays.`),
    h('div', { class: 'btn-row' },
      h('button', { class: 'btn btn--wing btn--small', type: 'button', onclick: () => {
        ctx.store.update((s) => { s.cases = s.cases.filter((x) => x.id !== c.id); });
        view.at = 'gallery'; go('hall');
      } }, `Release ${c.name}`),
      h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: () => { confirm.hidden = true; actions.hidden = false; release.focus(); } }, 'Keep it')));
  const actions = h('div', { class: 'btn-row' },
    h('button', { class: 'btn btn--wing btn--small', type: 'button', onclick: () => go('bench', { case: c.id }) }, 'Open it on the brain bench'),
    sees,
    h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: () => { view.at = 'gallery'; go('hall'); } }, 'Back to the hall'),
    release);
  let seeing = true;
  sees.addEventListener('click', () => { seeing = !seeing; sees.setAttribute('aria-pressed', String(seeing)); });
  release.addEventListener('click', () => { actions.hidden = true; confirm.hidden = false; confirm.querySelector('button').focus(); });
  el.append(plaque(c),
    h('section', { class: 'mg-hud mg-hud--tr mg-hall-mind', 'aria-labelledby': 'mg-case-brain' },
      h('h3', { class: 'mg-hud__kicker', id: 'mg-case-brain' }, 'Its brain, live'), brainCv,
      h('p', { class: 'mg-hall-card__small' }, 'Senses on the left, neurons in the middle, actions on the right.')),
    h('section', { class: 'mg-hud mg-hud--br mg-hall-actions', 'aria-label': 'What to do' }, actions, confirm),
    day);
  newDay();

  // The simulation is the exhibit, so it keeps running in Calm mode; only the bobbing and blinking stop
  let acc = 0, paintAt = 0, gone = false;
  stage.onFrame((dt, t) => {
    acc += dt;
    for (let s = 0; acc >= DT && s < 3; s++) { acc -= DT; hab.advance(1); }
    if (hab.loop !== loop) newDay();
    rig.place(hab.agent);
    if (!stage.calm) rig.animate(dt, t);
    arena.update(hab.agent);
    arena.rays(hab.agent, seeing);
    if ((paintAt -= dt) <= 0) { paintAt = 1 / 15; paintBrain(hab, brainCv, { labels: brainCv.clientWidth >= 300, pad: 8 }); }
  });

  const S = Math.max(w * 0.55, d) * k;
  stage.describe(`${c.name} the ${jobName(c).toLowerCase()}, at work on a model of ${hab.req.site.name.replace(/^The /, 'the ')} set out on a marble plinth in the gallery. Its glass body shows its brain lighting up as it senses and acts.`);
  fly(stage, fit(stage, { pos: [px, PH + S * 1.3, pz + S * 1.5], look: [px, PH - 0.1, pz + 0.1], fov: 40 }, 1.4), 1400)
    .then(() => { if (!gone) stage.orbit(true, { yaw: 0.9, pitch: [0.3, 1.3] }); });
  return () => { gone = true; arena.group.remove(rig.group); arena.dispose(); rig.dispose(); };
}

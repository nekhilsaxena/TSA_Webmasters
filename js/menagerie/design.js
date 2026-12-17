// Choose the body. On the 3D stage it is a workbench: the creature on a gilt turntable and a tray of six parts;
// click a part to fit it (it flies onto the body), click a fitted part to take it off. The HUD has the same parts
// as buttons, the neuron count, the energy tally and par. Without WebGL: tiles, a slider and 2D canvases.
// Body parts are brain parts: every sense adds inputs and costs energy.
import { h } from '../shell.js';
import { sheen } from '../motion.js';
import { PARTS, SENSE_ORDER, OUTPUTS, NEURONS, inputCount, memoryCells, energyCost, unlocked } from './parts.js';
import { brainFor, resize, fromJSON, toJSON, newState } from './brain.js';
import { createWorld, createAgent } from './world.js';
import { GROUNDS } from './jobs.js';
import { rowOf } from './store.js';
import { suggestOf } from './goal.js';
import { drawWorld, drawCreature, drawBrain, fit } from './draw.js';
import { workbench, TRAY } from './workbench-scene.js';

const ordered = (senses) => SENSE_ORDER.filter((id) => senses.includes(id));
const same = (a, b) => !!b && a.neurons === b.neurons && a.move === b.move && ordered(a.senses).join() === ordered(b.senses).join();
const sum = (ids) => ids.reduce((n, id) => n + PARTS[id].cost, 0);
// The most a body can cost, for the energy meter's scale
const MAX_ENERGY = 1 + NEURONS.max * NEURONS.cost + sum(SENSE_ORDER) + PARTS.fins.cost;
const LEGS = { name: 'Legs', teach: 'Legs walk anywhere dry and cost nothing extra, but they cannot cross water.', cost: 0 };

export default function mount(el, ctx) {
  const { store, go, note, calm, params, stage } = ctx;
  const s = store.load(), active = s.active;
  const request = active ? active.request : s.desk.find((r) => r.id === params.request);
  if (!request) {
    el.append(h('div', { class: `mg-panel${stage ? ' mg-hud mg-hud--top' : ''}` }, h('p', { class: 'mg-lede' }, 'That request is no longer on the desk.'),
      h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: () => go('hall') }, 'Back to the desk')));
    return () => {};
  }
  const open = unlocked(s.rep), was = active?.body;
  const row = rowOf(s.served), suggest = suggestOf(request);
  // The body starts as the client suggests it; the grounds likewise (only from the third creature)
  const body = was ? { senses: ordered(was.senses), neurons: was.neurons, move: was.move || 'legs' }
    : { senses: ordered(suggest.body.senses), neurons: suggest.body.neurons, move: suggest.body.move || 'legs' };
  const chosen = ((active?.grounds || []).filter((id) => GROUNDS[id]).length ? active.grounds.filter((id) => GROUNDS[id]) : suggest.grounds.filter((id) => GROUNDS[id])).slice(0, 3);
  const raised = !!(active?.brain && active.gen);
  let touchedNeurons = false;
  note('body');
  if (row.grounds) note('grounds');   // one note shows at a time: if body's is up, this one comes at the next visit

  /* ---------- Controls (the same in the HUD and the flat page) ---------- */
  const say = h('p', { class: 'mg-design-say', role: 'status' });
  const meta = (id) => {
    const p = PARTS[id];
    if (!open.includes(id)) return `Unlocks at reputation ${p.unlock}`;
    return `${row.par ? `${p.cost} energy, ` : ''}${p.inputs ? `${p.inputs} ${id === 'memory' ? 'memory cells' : stage ? 'inputs' : 'brain inputs'}` : `no ${stage ? '' : 'brain '}inputs`}`;
  };
  const tile = (id) => {
    const b = h('button', { class: `mg-design-tile${stage ? ' mg-design-tile--hud' : ''}`, type: 'button', 'data-part': id, disabled: !open.includes(id), 'aria-pressed': 'false' },
      h('span', { class: 'mg-design-tile__name' }, PARTS[id].name),
      stage ? null : h('span', { class: 'mg-design-tile__teach' }, PARTS[id].teach),
      h('span', { class: 'mg-design-tile__meta' }, meta(id)));
    b.addEventListener('click', () => toggle(id));
    return b;
  };
  // On the stage the six tray parts (fins among them); on the flat page five senses, then legs or fins
  const tiles = (stage ? TRAY : SENSE_ORDER).map(tile);
  const moveTile = (id) => {
    const p = id === 'fins' ? PARTS.fins : LEGS;
    const b = h('button', { class: 'mg-design-tile mg-design-tile--move', type: 'button', 'data-move': id, disabled: id === 'fins' && !open.includes('fins'), 'aria-pressed': 'false' },
      h('span', { class: 'mg-design-tile__name' }, p.name),
      h('span', { class: 'mg-design-tile__teach' }, p.teach),
      h('span', { class: 'mg-design-tile__meta' }, id === 'fins' ? meta('fins') : (row.par ? '0 energy, ' : '') + 'no brain inputs'));
    b.addEventListener('click', () => { if (body.move === id) return; body.move = id; sheen(b); update('fins'); });
    return b;
  };
  const moveTiles = stage ? [] : ['legs', 'fins'].map(moveTile);

  const nOut = h('output', { for: 'mg-design-n', class: 'mg-design-n__value', 'aria-live': 'polite' });
  const slider = h('input', { type: 'range', id: 'mg-design-n', min: NEURONS.min, max: NEURONS.max, step: 1, value: body.neurons });
  slider.addEventListener('input', () => setNeurons(Number(slider.value)));
  const less = h('button', { class: 'btn btn--ghost btn--small mg-design-step', type: 'button', 'aria-label': 'Fewer neurons', onclick: () => setNeurons(body.neurons - 1) }, '−');
  const more = h('button', { class: 'btn btn--ghost btn--small mg-design-step', type: 'button', 'aria-label': 'More neurons', onclick: () => setNeurons(body.neurons + 1) }, '+');
  function setNeurons(n) {
    body.neurons = Math.max(NEURONS.min, Math.min(NEURONS.max, n));
    if (!touchedNeurons) { touchedNeurons = true; note('neurons'); }
    update();
  }

  const tally = h('p', { class: 'mg-design-tally' });
  const fill = h('div', { class: 'mg-meter__fill mg-meter__fill--wing' });
  const parMark = h('span', { class: 'mg-design-par', 'aria-hidden': 'true' });
  const energyLabel = h('span');
  const energy = h('div', { class: 'mg-meter mg-design-energy' },
    h('div', { class: 'mg-meter__label' }, h('span', null, 'Energy per step'), energyLabel),
    h('div', { class: 'mg-meter__bar' }, fill, parMark));
  const parLine = h('p', { class: 'mg-design-parline' });
  if (!row.par) { energy.hidden = true; parLine.hidden = true; } // energy and par arrive with the third creature
  const warn = h('p', { class: 'mg-design-warn', hidden: true },
    'Changing the body means raising it again. Its brain keeps the connections that still fit; the new ones start small and random.');
  const raise = h('button', { class: 'btn btn--wing', type: 'button' }, stage ? 'Into the glasshouse' : 'Raise it');
  raise.addEventListener('click', commit);
  const back = h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: () => go('hall') }, active ? 'Back to the hall' : 'Back to the desk');

  function toggle(id) {
    const p = PARTS[id];
    if (!open.includes(id)) { say.textContent = `${p.name} unlocks at reputation ${p.unlock}.`; return; }
    const had = id === 'fins' ? body.move === 'fins' : body.senses.includes(id);
    if (had && id !== 'fins' && body.senses.length === 1) { say.textContent = 'A creature needs at least one sense.'; return; }
    if (id === 'fins') body.move = had ? 'legs' : 'fins';
    else body.senses = ordered(had ? body.senses.filter((x) => x !== id) : [...body.senses, id]);
    say.textContent = `${p.name} ${had ? 'removed' : 'added'}.${!had && stage ? ` ${p.teach}` : ''}`;
    if (!had) {
      const b = tiles.find((t) => t.dataset.part === id);
      if (b) sheen(b);
      if (id === 'memory') note('memory');
      if (id === 'antennae') note('attention');
    }
    update(id);
  }

  function update(moved) {
    for (const b of tiles) b.setAttribute('aria-pressed', String(b.dataset.part === 'fins' ? body.move === 'fins' : body.senses.includes(b.dataset.part)));
    for (const b of moveTiles) b.setAttribute('aria-pressed', String(body.move === b.dataset.move));
    slider.value = body.neurons;
    less.disabled = body.neurons <= NEURONS.min; more.disabled = body.neurons >= NEURONS.max;
    nOut.textContent = `${body.neurons} neurons`;
    const nIn = inputCount(body), mem = memoryCells(body), e = energyCost(body), par = request.par;
    tally.replaceChildren(
      h('span', null, h('strong', null, nIn), ` ${nIn === 1 ? 'input' : 'inputs'}`, mem ? ` + ${mem} memory` : ''),
      h('span', { class: 'mg-design-tally__arrow', 'aria-hidden': 'true' }),
      h('span', null, h('strong', null, body.neurons), ' neurons'),
      h('span', { class: 'mg-design-tally__arrow', 'aria-hidden': 'true' }),
      h('span', null, h('strong', null, OUTPUTS.length), ` outputs (${OUTPUTS.join(', ').toLowerCase()})`),
      row.par ? h('span', { class: 'mg-design-tally__wires' }, `${(nIn + mem + 1) * body.neurons + (body.neurons + 1) * OUTPUTS.length} connections`) : '');
    energyLabel.textContent = e.toFixed(2);
    fill.style.width = `${Math.min(100, (e / MAX_ENERGY) * 100)}%`;
    if (par && row.par) {
      parMark.style.left = `${Math.min(100, (par.energy / MAX_ENERGY) * 100)}%`;
      const dn = body.neurons - par.neurons, de = Math.round((e - par.energy) * 100) / 100;
      parLine.textContent = `Par is ${par.neurons} neurons and ${par.energy} energy. `
        + (dn <= 0 && de <= 0 ? 'This body is at or under par: pass with it and it earns a gold seal.'
          : `This body is over par by ${[dn > 0 ? `${dn} ${dn === 1 ? 'neuron' : 'neurons'}` : '', de > 0 ? `${de.toFixed(2)} energy` : ''].filter(Boolean).join(' and ')}.`);
    }
    warn.hidden = !(raised && !same(body, was));
    view.sync(body, moved);
  }

  function commit() {
    const final = { senses: ordered(body.senses), neurons: body.neurons, move: body.move };
    store.update((st) => {
      if (!st.active) { const a = store.start(st, request.id, final); if (a && row.grounds) a.grounds = [...chosen]; return; }
      const a = st.active, moved = row.grounds && chosen.join() !== (a.grounds || []).join();
      if (row.grounds) a.grounds = [...chosen];
      if (!same(final, a.body)) {
        a.body = final;
        // The brain is resized, keeping what fits (a head start); its scores are void until it is raised again
        if (a.brain) a.brain = toJSON(resize(fromJSON(a.brain), final));
        if (Array.isArray(a.lessons)) a.lessons = a.lessons.map((l) => ({ ...l, steps: [] })); // the steps fit the old senses; what they preferred stays
        a.train = 0; a.test = null;
      } else if (!moved) return;
      // New body or new grounds: the next practice grows from this brain, and Before and "ready" are measured again; the picks stay
      a.elite = []; a.now = null; a.ready = false;
    });
    go('raise');
  }

  /* ---------- Layout ---------- */
  const names = suggest.body.senses.map((id) => PARTS[id].name.toLowerCase());
  const lede = `The client suggests ${names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0]}.`;
  // Where it practises: one to three grounds, from the third creature on
  const groundTiles = row.grounds ? Object.values(GROUNDS).map((g) => {
    const b = h('button', { class: `mg-design-tile mg-design-tile--ground${stage ? ' mg-design-tile--hud' : ''}`, type: 'button', 'aria-pressed': String(chosen.includes(g.id)), 'data-ground': g.id },
      h('span', { class: 'mg-design-tile__name' }, g.name), h('span', { class: stage ? 'visually-hidden' : 'mg-design-tile__meta' }, g.blurb)); // short tiles on the stage; the blurb is still read aloud
    b.addEventListener('click', () => {
      const i = chosen.indexOf(g.id);
      if (i >= 0 && chosen.length > 1) chosen.splice(i, 1);
      else if (i < 0 && chosen.length < 3) chosen.push(g.id);
      else gsay.textContent = i >= 0 ? 'It needs at least one ground.' : 'Three grounds at most. Take one away first.';
      for (const t of groundTiles) t.setAttribute('aria-pressed', String(chosen.includes(t.dataset.ground)));
    });
    return b;
  }) : [];
  const gsay = h('p', { class: 'mg-design-say', role: 'status' }); // its own line, next to the tiles it answers
  const groundSet = row.grounds ? h('div', { class: stage ? 'mg-design-grounds' : 'mg-design-set' },
    h('h3', { class: 'mg-design-n__label', id: 'mg-design-gl' }, 'Where it practises'),
    h('div', { class: 'mg-design-tiles mg-design-tiles--hud', role: 'group', 'aria-labelledby': 'mg-design-gl' }, groundTiles), gsay) : null;
  const hints = request.hints?.length ? h('ul', { class: 'mg-design-hints', 'aria-label': 'Hints' }, request.hints.map((x) => h('li', null, x))) : null;
  const name = active?.name || 'a creature not yet named';
  let view;
  if (stage) {
    el.append(
      h('section', { class: 'mg-hud mg-hud--tl mg-design-hud', 'aria-labelledby': 'mg-design-h' },
        h('h2', { class: 'mg-hud__title', id: 'mg-design-h' }, 'Choose the body'),
        h('p', { class: 'mg-hud__text' }, lede), hints,
        h('div', { class: 'mg-design-tiles mg-design-tiles--hud', role: 'group', 'aria-label': 'Parts in the tray' }, tiles), say),
      h('section', { class: 'mg-hud mg-hud--br mg-design-hud mg-design-hud--brain', 'aria-label': 'Its brain and energy' },
        groundSet,
        h('div', { class: 'mg-design-n mg-design-n--hud' }, h('span', { class: 'mg-design-n__label', id: 'mg-design-nl' }, 'Neurons'),
          h('div', { class: 'mg-design-stepper', role: 'group', 'aria-labelledby': 'mg-design-nl' }, less, nOut, more)),
        tally, energy, parLine, warn, h('div', { class: 'btn-row' }, raise, back)),
      h('p', { class: 'mg-hint' }, 'Click a part in the tray to fit it; click a fitted part to take it off.'));
    view = workbench(stage, el, body, { toggle, open, name });
  } else {
    view = flat(body, calm);
    el.append(
      h('div', { class: 'mg-design' },
        h('div', { class: 'mg-design-look' },
          h('figure', { class: 'mg-design-plinth' }, view.stage, h('figcaption', null, active?.name || 'A creature not yet named')),
          h('figure', { class: 'mg-design-brainbox' }, h('figcaption', null, 'Its brain: inputs, neurons, outputs'), view.brain)),
        h('div', { class: 'mg-design-controls' },
          h('header', { class: 'mg-design-head' }, h('h2', { class: 'mg-h2' }, 'Choose the body'), h('p', { class: 'mg-lede' }, lede), hints),
          h('fieldset', { class: 'mg-design-set' },
            h('legend', null, 'Senses'),
            h('p', { class: 'mg-design-help' }, 'Each sense is a set of numbers flowing into the brain. Pick at least one.'),
            h('div', { class: 'mg-design-tiles' }, tiles), say),
          h('fieldset', { class: 'mg-design-set' }, h('legend', null, 'Moves on'), h('div', { class: 'mg-design-tiles mg-design-tiles--two' }, moveTiles)),
          groundSet,
          h('div', { class: 'mg-design-set mg-design-n' },
            h('label', { for: 'mg-design-n', class: 'mg-design-n__label' }, 'Neurons in its brain'), nOut, slider, tally, energy, parLine),
          warn,
          h('div', { class: 'btn-row' }, raise, back))));
  }
  update();
  return () => view.dispose();
}

/* ---------- Without WebGL: the creature on a small marble floor, and a tiny brain diagram ---------- */
function flat(body, calm) {
  const world = createWorld({ size: [6, 4], foods: {}, floor: 'marble', light: 1 }, {}, 7);
  const stage = h('canvas', { class: 'mg-arena mg-design-stage', role: 'img', 'aria-label': '' });
  const brain = h('canvas', { class: 'mg-design-brain', role: 'img', 'aria-label': '' });
  let agent = null, heading = -Math.PI / 2, t = 0, raf = 0, last = 0;
  function paint() {
    const g = stage.getContext('2d'), view = fit(stage, world);
    drawWorld(g, world, view, { agent });
    drawCreature(g, agent, view, { rays: body.senses.includes('eyes'), attention: false });
  }
  function paintBrain() {
    const dpr = window.devicePixelRatio || 1, w = Math.round(brain.clientWidth * dpr), ht = Math.round(brain.clientHeight * dpr);
    if (brain.width !== w || brain.height !== ht) { brain.width = w; brain.height = ht; }
    const g = brain.getContext('2d'), p = 6 * dpr;
    g.clearRect(0, 0, w, ht);
    drawBrain(g, agent.brain, newState(agent.brain), { x: p, y: p, w: w - 2 * p, h: ht - 2 * p }, { labels: false });
  }
  function tick(now) {
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now; t += dt;
    // A gentle look around, as if the creature were trying out its new senses
    heading = -Math.PI / 2 + Math.sin(t * 0.7) * 0.9 + Math.sin(t * 0.23) * 0.5;
    agent.heading = heading;
    agent.x = world.w / 2 + Math.sin(t * 0.4) * 0.6;
    paint();
    raf = requestAnimationFrame(tick);
  }
  const ro = new ResizeObserver(() => { if (agent) { if (calm) paint(); paintBrain(); } });
  ro.observe(stage); ro.observe(brain);
  return {
    stage, brain,
    sync(next) {
      agent = createAgent(next, brainFor(next, 1), world, null);
      agent.x = world.w / 2; agent.y = world.h / 2; agent.heading = heading;
      stage.setAttribute('aria-label', `Your creature, with ${next.senses.map((id) => PARTS[id].name.toLowerCase()).join(', ')} and ${next.move}.`);
      brain.setAttribute('aria-label', `Its brain: ${inputCount(next) + memoryCells(next)} inputs, ${next.neurons} hidden neurons, ${OUTPUTS.length} outputs.`);
      if (calm) paint();
      else if (!raf) raf = requestAnimationFrame(tick);
      paintBrain();
    },
    dispose() { cancelAnimationFrame(raf); ro.disconnect(); },
  };
}

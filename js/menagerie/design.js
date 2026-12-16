// Choose the body: senses are toggle tiles, neurons a slider. A live preview shows the creature growing its parts,
// and a tiny brain diagram shows its shape. Body parts are brain parts: every sense adds inputs and costs energy.
import { h } from '../shell.js';
import { sheen } from '../motion.js';
import { PARTS, SENSE_ORDER, OUTPUTS, NEURONS, inputCount, memoryCells, energyCost, unlocked } from './parts.js';
import { brainFor, resize, fromJSON, toJSON, newState } from './brain.js';
import { createWorld, createAgent } from './world.js';
import { JOBS } from './jobs.js';
import { drawWorld, drawCreature, drawBrain, fit } from './draw.js';

const STEPS = ['Request', 'Body', 'Raise', 'Prove', 'Hand over'];
const ordered = (senses) => SENSE_ORDER.filter((id) => senses.includes(id));
const same = (a, b) => !!b && a.neurons === b.neurons && a.move === b.move && ordered(a.senses).join() === ordered(b.senses).join();
const sum = (ids) => ids.reduce((n, id) => n + PARTS[id].cost, 0);
// The most a body can cost, for the energy meter's scale
const MAX_ENERGY = 1 + NEURONS.max * NEURONS.cost + sum(SENSE_ORDER) + PARTS.fins.cost;
const LEGS = { name: 'Legs', teach: 'Legs walk anywhere dry and cost nothing extra, but they cannot cross water.', cost: 0 };

export default function mount(el, ctx) {
  const { store, go, note, calm, params } = ctx;
  const s = store.load(), active = s.active;
  const request = active ? active.request : s.desk.find((r) => r.id === params.request);
  if (!request) {
    el.append(h('div', { class: 'mg-panel' }, h('p', { class: 'mg-lede' }, 'That request is no longer on the desk.'),
      h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: () => go('hall') }, 'Back to the desk')));
    return () => {};
  }
  const open = unlocked(s.rep), was = active?.body;
  const body = was ? { senses: ordered(was.senses), neurons: was.neurons, move: was.move || 'legs' }
    : { senses: ['nose', 'eyes'], neurons: Math.max(NEURONS.min, Math.min(NEURONS.max, (request.par?.neurons || 4) + 2)), move: 'legs' };
  const raised = !!(active?.brain && active.gen);
  let touchedNeurons = false;
  note('body');

  /* ---------- Preview: a small marble floor with the creature on it ---------- */
  const world = createWorld({ size: [6, 4], foods: {}, floor: 'marble', light: 1 }, {}, 7);
  const stage = h('canvas', { class: 'mg-arena mg-design-stage', role: 'img', 'aria-label': '' });
  const brainCv = h('canvas', { class: 'mg-design-brain', role: 'img', 'aria-label': '' });
  let agent = null, heading = -Math.PI / 2, t = 0, raf = 0, last = 0;
  function makeAgent() {
    agent = createAgent(body, brainFor(body, 1), world, null);
    agent.x = world.w / 2; agent.y = world.h / 2; agent.heading = heading;
  }
  function paint() {
    const g = stage.getContext('2d'), view = fit(stage, world);
    drawWorld(g, world, view, { agent });
    drawCreature(g, agent, view, { rays: body.senses.includes('eyes'), attention: false });
  }
  function paintBrain() {
    const dpr = window.devicePixelRatio || 1, w = Math.round(brainCv.clientWidth * dpr), ht = Math.round(brainCv.clientHeight * dpr);
    if (brainCv.width !== w || brainCv.height !== ht) { brainCv.width = w; brainCv.height = ht; }
    const g = brainCv.getContext('2d'), p = 6 * dpr;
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

  /* ---------- Controls ---------- */
  const say = h('p', { class: 'mg-design-say', role: 'status' });
  const tile = (id) => {
    const p = PARTS[id], locked = !open.includes(id);
    const b = h('button', { class: 'mg-design-tile', type: 'button', 'data-part': id, disabled: locked, 'aria-pressed': 'false' },
      h('span', { class: 'mg-design-tile__name' }, p.name),
      h('span', { class: 'mg-design-tile__teach' }, p.teach),
      h('span', { class: 'mg-design-tile__meta' }, locked ? `Unlocks at reputation ${p.unlock}`
        : `${p.cost} energy, ${p.inputs} ${id === 'memory' ? 'memory cells' : 'brain inputs'}`));
    b.addEventListener('click', () => toggle(id, b));
    return b;
  };
  const senseTiles = SENSE_ORDER.map(tile);
  const moveTile = (id) => {
    const p = id === 'fins' ? PARTS.fins : LEGS, locked = id === 'fins' && !open.includes('fins');
    const b = h('button', { class: 'mg-design-tile mg-design-tile--move', type: 'button', 'data-move': id, disabled: locked, 'aria-pressed': 'false' },
      h('span', { class: 'mg-design-tile__name' }, p.name),
      h('span', { class: 'mg-design-tile__teach' }, p.teach),
      h('span', { class: 'mg-design-tile__meta' }, locked ? `Unlocks at reputation ${p.unlock}` : `${p.cost} energy, no brain inputs`));
    b.addEventListener('click', () => { if (body.move === id) return; body.move = id; sheen(b); update(); });
    return b;
  };
  const moveTiles = ['legs', 'fins'].map(moveTile);

  const slider = h('input', { type: 'range', id: 'mg-design-n', min: NEURONS.min, max: NEURONS.max, step: 1, value: body.neurons });
  const nOut = h('output', { for: 'mg-design-n', class: 'mg-design-n__value' });
  slider.addEventListener('input', () => {
    body.neurons = Number(slider.value);
    if (!touchedNeurons) { touchedNeurons = true; note('neurons'); }
    update();
  });

  const tally = h('p', { class: 'mg-design-tally' });
  const fill = h('div', { class: 'mg-meter__fill mg-meter__fill--wing' });
  const parMark = h('span', { class: 'mg-design-par', 'aria-hidden': 'true' });
  const energyLabel = h('span');
  const energy = h('div', { class: 'mg-meter mg-design-energy' },
    h('div', { class: 'mg-meter__label' }, h('span', null, 'Energy per second'), energyLabel),
    h('div', { class: 'mg-meter__bar' }, fill, parMark));
  const parLine = h('p', { class: 'mg-design-parline' });
  const warn = h('p', { class: 'mg-design-warn', hidden: true },
    'Changing the body means raising it again. Its brain keeps the connections that still fit; the new ones start small and random.');
  const raise = h('button', { class: 'btn btn--wing', type: 'button' }, 'Raise it');
  raise.addEventListener('click', commit);

  function toggle(id, b) {
    const on = body.senses.includes(id);
    if (on && body.senses.length === 1) { say.textContent = 'A creature needs at least one sense.'; return; }
    body.senses = ordered(on ? body.senses.filter((x) => x !== id) : [...body.senses, id]);
    say.textContent = `${PARTS[id].name} ${on ? 'removed' : 'added'}.`;
    if (!on) { sheen(b); if (id === 'memory') note('memory'); if (id === 'antennae') note('attention'); }
    update();
  }

  function update() {
    for (const b of senseTiles) b.setAttribute('aria-pressed', String(body.senses.includes(b.dataset.part)));
    for (const b of moveTiles) b.setAttribute('aria-pressed', String(body.move === b.dataset.move));
    slider.value = body.neurons;
    nOut.textContent = `${body.neurons} neurons`;
    const nIn = inputCount(body), mem = memoryCells(body), e = energyCost(body), par = request.par;
    tally.replaceChildren(
      h('span', null, h('strong', null, nIn), ` ${nIn === 1 ? 'input' : 'inputs'}`, mem ? ` + ${mem} memory` : ''),
      h('span', { class: 'mg-design-tally__arrow', 'aria-hidden': 'true' }),
      h('span', null, h('strong', null, body.neurons), ' neurons'),
      h('span', { class: 'mg-design-tally__arrow', 'aria-hidden': 'true' }),
      h('span', null, h('strong', null, OUTPUTS.length), ` outputs (${OUTPUTS.join(', ').toLowerCase()})`));
    energyLabel.textContent = e.toFixed(2);
    fill.style.width = `${Math.min(100, (e / MAX_ENERGY) * 100)}%`;
    if (par) {
      parMark.style.left = `${Math.min(100, (par.energy / MAX_ENERGY) * 100)}%`;
      const dn = body.neurons - par.neurons, de = Math.round((e - par.energy) * 100) / 100;
      parLine.textContent = `Par is ${par.neurons} neurons and ${par.energy} energy. `
        + (dn <= 0 && de <= 0 ? 'This body is at or under par: pass with it and it earns a gold seal.'
          : `This body is over par by ${[dn > 0 ? `${dn} ${dn === 1 ? 'neuron' : 'neurons'}` : '', de > 0 ? `${de.toFixed(2)} energy` : ''].filter(Boolean).join(' and ')}.`);
    }
    warn.hidden = !(raised && !same(body, was));
    makeAgent();
    stage.setAttribute('aria-label', `Your creature, with ${body.senses.map((id) => PARTS[id].name.toLowerCase()).join(', ')} and ${body.move}.`);
    brainCv.setAttribute('aria-label', `Its brain: ${nIn + mem} inputs, ${body.neurons} hidden neurons, ${OUTPUTS.length} outputs.`);
    if (calm) paint();
    paintBrain();
  }

  function commit() {
    const final = { senses: ordered(body.senses), neurons: body.neurons, move: body.move };
    store.update((st) => {
      if (!st.active) { store.start(st, request.id, final); return; }
      const a = st.active;
      if (same(final, a.body)) return;
      a.body = final;
      // The brain is resized, keeping what fits (a head start); its scores are void until it is raised again
      if (a.brain) a.brain = toJSON(resize(fromJSON(a.brain), final));
      a.train = 0; a.test = null; a.history = [];
    });
    go('raise');
  }

  /* ---------- Layout ---------- */
  const job = JOBS[request.job] || { name: request.job };
  el.append(
    h('ol', { class: 'mg-steps', 'aria-label': 'Steps' }, STEPS.map((n) => h('li', n === 'Body' ? { 'aria-current': 'step' } : null, n))),
    h('div', { class: 'mg-design' },
      h('div', { class: 'mg-design-look' },
        h('figure', { class: 'mg-design-plinth' }, stage,
          h('figcaption', null, active?.name || 'A creature not yet named')),
        h('figure', { class: 'mg-design-brainbox' },
          h('figcaption', null, 'Its brain: inputs, neurons, outputs'), brainCv)),
      h('div', { class: 'mg-design-controls' },
        h('header', { class: 'mg-design-head' },
          h('h2', { class: 'mg-h2' }, 'Choose the body'),
          h('p', { class: 'mg-lede' }, `${job.name} for ${request.client.name.replace(/^The /, 'the ')}. `,
            `Needs a score of ${Math.round(request.target * 100)}%.`),
          request.hints?.length ? h('ul', { class: 'mg-design-hints', 'aria-label': 'Hints' }, request.hints.map((x) => h('li', null, x))) : null),
        h('fieldset', { class: 'mg-design-set' },
          h('legend', null, 'Senses'),
          h('p', { class: 'mg-design-help' }, 'Each sense is a set of numbers flowing into the brain. Pick at least one.'),
          h('div', { class: 'mg-design-tiles' }, senseTiles), say),
        h('fieldset', { class: 'mg-design-set' },
          h('legend', null, 'Moves on'),
          h('div', { class: 'mg-design-tiles mg-design-tiles--two' }, moveTiles)),
        h('div', { class: 'mg-design-set mg-design-n' },
          h('label', { for: 'mg-design-n', class: 'mg-design-n__label' }, 'Neurons in its brain'), nOut, slider,
          tally, energy, parLine),
        warn,
        h('div', { class: 'btn-row' }, raise,
          h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: () => go('hall') }, active ? 'Back to the hall' : 'Back to the desk')))));

  update();
  if (!calm) raf = requestAnimationFrame(tick);
  const ro = new ResizeObserver(() => { if (calm) paint(); paintBrain(); });
  ro.observe(stage); ro.observe(brainCv);
  return () => { cancelAnimationFrame(raf); ro.disconnect(); };
}

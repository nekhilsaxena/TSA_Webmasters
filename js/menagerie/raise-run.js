// The raise screen's arena: evolution runs headless a generation at a time (each one yields to the page)
// while the arena replays the newest generation: the population as ghosts, the best brain solid.
// Calm mode replays nothing; it draws the best creature's whole path as a still after each generation.
import { h } from '../shell.js';
import { GROUNDS } from './jobs.js';
import { createWorld, createAgent, step, STEPS } from './world.js';
import { createTrainer } from './evolve.js';
import { toJSON, fromJSON } from './brain.js';
import { drawWorld, drawCreature, fit, palette } from './draw.js';
import { hashSeed } from './rng.js';

const KEEP = 200, SAVE_EVERY = 5, PLATEAU = 12, TRAIL = 90;
const SPEED = { watch: 3, fast: 10 };          // simulation steps per animation frame
const pct = (x) => `${Math.round(x * 100)}%`;
const lower = (s) => s[0].toLowerCase() + s.slice(1);
const frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

/** A small line chart: best (gilt) and mean (faint) score per generation, the target dashed. */
function curve() {
  const NS = 'http://www.w3.org/2000/svg', W = 320, H = 150, L = 34, T = 10, B = 22, R = 8;
  const el = (tag, attrs) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); return n; };
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'mg-raise-curve__svg', role: 'img' });
  const y = (v) => T + (1 - v) * (H - T - B);
  for (const v of [0, 0.5, 1]) {
    svg.append(el('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'mg-raise-curve__grid' }));
    const t = el('text', { x: L - 6, y: y(v) + 4, class: 'mg-raise-curve__tick', 'text-anchor': 'end' }); t.textContent = pct(v); svg.append(t);
  }
  const target = el('line', { x1: L, x2: W - R, class: 'mg-raise-curve__target' });
  const tLabel = el('text', { x: L + 4, class: 'mg-raise-curve__tick mg-raise-curve__tick--target' });
  const mean = el('polyline', { class: 'mg-raise-curve__mean' }), best = el('polyline', { class: 'mg-raise-curve__best' });
  const xl = el('text', { x: L, y: H - 4, class: 'mg-raise-curve__tick' });
  const dot = el('circle', { r: 3.5, class: 'mg-raise-curve__dot' });
  svg.append(target, tLabel, mean, best, dot, xl);
  return {
    svg,
    draw(hist, goal, gen) {
      target.setAttribute('y1', y(goal)); target.setAttribute('y2', y(goal));
      tLabel.setAttribute('y', y(goal) - 5); tLabel.textContent = `Target ${pct(goal)}`;
      const span = Math.max(10, hist.length - 1), x = (i) => L + (i / span) * (W - L - R);
      const pts = (k) => hist.map((e, i) => `${x(i).toFixed(1)},${y(e[k]).toFixed(1)}`).join(' ');
      best.setAttribute('points', pts('best')); mean.setAttribute('points', pts('mean'));
      const last = hist[hist.length - 1];
      xl.textContent = !last ? 'Generations' : hist.length > 1 ? `Generations ${hist[0].gen} to ${gen}` : `Generation ${gen}`;
      dot.setAttribute('cx', last ? x(hist.length - 1) : -10); dot.setAttribute('cy', last ? y(last.best) : -10);
      svg.setAttribute('aria-label', last ? `Training curve. Best score ${pct(last.best)}, average ${pct(last.mean)}, target ${pct(goal)}.` : 'Training curve, empty until the first generation.');
    },
  };
}

export function mountRun(el, ctx, { onGrounds }) {
  const a0 = ctx.store.load().active, req = a0.request, body = a0.body, grounds = a0.grounds.filter((id) => GROUNDS[id]);
  const calm = ctx.calm;
  let history = (a0.history || []).slice(-KEEP), base = a0.gen || 0, peak = 0, since = 0;
  let speed = 'watch', running = false, busy = false, training = false, alive = true, sees = false, raf = 0, wake = null;
  const seedBrain = a0.brain && a0.gen > 0 ? fromJSON(a0.brain) : null;   // a head start: fine-tuning
  const trainer = createTrainer({ body, request: req, grounds, seedBrain, size: 24, seed: hashSeed(req.seed, 'raise', base, grounds.join()) });
  if (seedBrain) ctx.note('retrain');
  const gen = () => base + trainer.gen;

  /* ---------- Layout ---------- */
  const canvas = h('canvas', { class: 'mg-arena mg-raise-arena', role: 'img', 'aria-label': 'The arena' });
  const where = h('p', { class: 'mg-raise-stage__where' });
  const genEl = h('strong', { class: 'mg-raise-gen__n' }, String(gen()));
  const bestEl = h('dd', {}, '–'), meanEl = h('dd', {}, '–');
  const runBtn = h('button', { class: 'btn btn--wing', type: 'button' });
  const seeBtn = h('button', { class: 'btn btn--ghost btn--small', type: 'button', 'aria-pressed': 'false' }, 'Show what it sees');
  const speeds = Object.keys(SPEED).map((k) => h('button', { class: 'mg-raise-speed__opt', type: 'button', 'aria-pressed': String(k === speed), 'data-speed': k }, k === 'watch' ? 'Watch' : 'Fast'));
  const proveBtn = h('button', { class: 'btn btn--wing', type: 'button' }, 'Prove it');
  const chart = curve();
  el.append(h('div', { class: 'mg-raise-run' },
    h('figure', { class: 'mg-raise-stage' }, canvas,
      h('figcaption', { class: 'mg-raise-stage__cap' }, where,
        h('span', { class: 'mg-raise-key' }, h('i', { class: 'mg-raise-key__best' }), 'Best brain'),
        calm ? h('span', { class: 'mg-raise-key' }, h('i', { class: 'mg-raise-key__trail' }), 'Its path')
          : h('span', { class: 'mg-raise-key' }, h('i', { class: 'mg-raise-key__ghost' }), `The other ${trainer.population.length - 1}`))),
    h('div', { class: 'mg-raise-side mg-panel' },
      h('p', { class: 'mg-raise-gen' }, h('span', {}, 'Generation'), genEl),
      h('dl', { class: 'mg-raise-scores' }, h('div', {}, h('dt', {}, 'Best'), bestEl), h('div', {}, h('dt', {}, 'Average'), meanEl), h('div', {}, h('dt', {}, 'Target'), h('dd', {}, pct(req.target)))),
      h('div', { class: 'btn-row mg-raise-controls' }, runBtn,
        calm ? null : h('div', { class: 'mg-raise-speed', role: 'group', 'aria-label': 'Speed' }, speeds), seeBtn),
      h('figure', { class: 'mg-raise-curve' }, chart.svg,
        h('figcaption', { class: 'mg-raise-curve__key' },
          h('span', { class: 'mg-raise-key' }, h('i', { class: 'mg-raise-key__best' }), 'Best'),
          h('span', { class: 'mg-raise-key' }, h('i', { class: 'mg-raise-key__mean' }), 'Average'),
          h('span', { class: 'mg-raise-key' }, h('i', { class: 'mg-raise-key__target' }), 'Target'))),
      h('div', { class: 'btn-row mg-raise-next' }, proveBtn,
        h('button', { class: 'mg-raise-link', type: 'button', onclick: () => { save(); onGrounds(); } }, 'Change the grounds'),
        h('button', { class: 'mg-raise-link', type: 'button', onclick: () => { save(); ctx.go('design'); } }, 'Change the body')))));

  function labels() {
    runBtn.textContent = running ? 'Pause raising' : trainer.gen || base ? 'Go on raising' : 'Start raising';
    proveBtn.disabled = gen() < 1;
    genEl.textContent = String(gen());
    const last = history[history.length - 1];
    if (last) { bestEl.textContent = pct(last.best); meanEl.textContent = pct(last.mean); }
    chart.draw(history, req.target, gen());
  }

  /* ---------- Playback: one real episode of the newest population on one of the grounds ---------- */
  let show = null, episode = 0, view = null;
  const pal = palette();
  function newShow() {
    const gid = grounds[episode % grounds.length];
    const world = createWorld(GROUNDS[gid], req, hashSeed(req.seed, 'show', episode));
    const [best, ...rest] = trainer.population;   // after a generation the best brain is first (elitism)
    show = { world, gid, best: createAgent(body, best, world), ghosts: rest.map((b) => createAgent(body, b, world)), t: 0, trail: [] };
    view = fit(canvas, world);
    where.textContent = `Generation ${gen()} on ${lower(GROUNDS[gid].name)}`;
    episode++;
  }
  function paint() {
    const g = canvas.getContext('2d'), { world, best, ghosts, trail } = show;
    g.clearRect(0, 0, canvas.width, canvas.height);   // grounds differ in shape; clear the last one's margins
    drawWorld(g, world, view, { agent: best });
    if (trail.length > 1) {
      g.save();
      g.strokeStyle = pal.gilt; g.lineWidth = Math.max(1.5, view.scale * 0.08); g.lineCap = g.lineJoin = 'round';
      g.globalAlpha = 0.55; g.setLineDash(calm ? [] : [view.scale * 0.15, view.scale * 0.2]);
      g.beginPath(); trail.forEach(([x, y], i) => (i ? g.lineTo : g.moveTo).call(g, x * view.scale + view.ox, y * view.scale + view.oy)); g.stroke();
      g.restore();
    }
    for (const a of ghosts) drawCreature(g, a, view, { ghost: true });
    drawCreature(g, best, view, { rays: sees, attention: sees, glow: 1 });
  }
  function advance(n) {
    for (let i = 0; i < n && show.t < STEPS; i++, show.t++) {
      step(show.world, [show.best, ...show.ghosts]);
      if (show.t % 3 === 0) { show.trail.push([show.best.x, show.best.y]); if (!calm && show.trail.length > TRAIL) show.trail.shift(); }
    }
  }
  function tick() {
    raf = requestAnimationFrame(tick);
    if (!show || (show.t >= STEPS && !training)) newShow();   // each new episode shows the newest generation
    if (show.t < STEPS) { advance(SPEED[speed]); if (show.t >= STEPS) wake?.(); }
    paint();
  }
  // Calm: the best creature's whole path as a still, redrawn after each generation (no ghosts, no motion)
  function still() {
    episode = Math.max(0, gen() - 1);
    newShow(); show.ghosts = [];
    advance(STEPS); paint();
  }

  /* ---------- Training: headless, a generation at a time, yielding between them ---------- */
  async function loop() {
    if (busy) return;
    busy = true;
    while (alive && running && !document.hidden) {
      // Watching: one generation per replayed episode, so every step of progress can be seen
      if (!calm && speed === 'watch') await new Promise((r) => { wake = r; });
      wake = null;
      if (!alive || !running || document.hidden) break;
      training = true;
      const e = await trainer.generation();
      training = false;
      if (!alive) break;
      after(e);
      await frame();
    }
    busy = false;
  }
  function after(e) {
    history.push({ gen: gen(), best: e.best, mean: e.mean });
    if (history.length > KEEP) history = history.slice(-KEEP);
    // Plateau: the best score, averaged over 5 generations (one lucky arena is not progress), stops climbing
    const recent = history.slice(-5), avg = recent.reduce((t, x) => t + x.best, 0) / recent.length;
    if (avg > peak + 0.01) { peak = avg; since = 0; } else since++;
    if (trainer.gen === 1) ctx.note('evolution');
    if (since === PLATEAU) ctx.note('plateau');
    if (trainer.gen % SAVE_EVERY === 0) save();
    labels();
    if (calm) still();
  }
  function save() {
    if (!trainer.gen) return;
    ctx.store.update((s) => {
      if (!s.active) return;
      Object.assign(s.active, { brain: toJSON(trainer.best.brain), gen: gen(), history: history.slice(-KEEP), train: trainer.best.score, grounds });
    });
  }

  /* ---------- Controls ---------- */
  runBtn.addEventListener('click', () => { running = !running; labels(); if (running) loop(); else { wake?.(); save(); } });
  for (const b of speeds) b.addEventListener('click', () => {
    speed = b.dataset.speed;
    for (const o of speeds) o.setAttribute('aria-pressed', String(o === b));
    wake?.();
  });
  seeBtn.addEventListener('click', () => { sees = !sees; seeBtn.setAttribute('aria-pressed', String(sees)); if (calm && show) paint(); });
  proveBtn.addEventListener('click', () => { running = false; save(); ctx.go('prove'); });
  const onVis = () => { if (document.hidden) { wake?.(); save(); } else if (running) loop(); };
  document.addEventListener('visibilitychange', onVis);
  const ro = new ResizeObserver(() => { if (show) { view = fit(canvas, show.world); if (calm) paint(); } });
  ro.observe(canvas);

  labels();
  if (calm) still(); else raf = requestAnimationFrame(tick);
  return () => {
    alive = false; running = false; wake?.();
    cancelAnimationFrame(raf); ro.disconnect();
    document.removeEventListener('visibilitychange', onVis);
    save();
  };
}

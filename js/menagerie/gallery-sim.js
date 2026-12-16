// Live habitats for the glass cases: one creature running its own brain in a small world built from its job site.
// Shared by the hall (many small cases, see theatre()) and one case inspected (gallery-case.js).
import { createWorld, createAgent, step, STEPS, DT } from './world.js';
import { GROUNDS } from './jobs.js';
import { fromJSON } from './brain.js';
import { SENSE_ORDER } from './parts.js';
import { rng, hashSeed } from './rng.js';
import { drawWorld, drawCreature, drawBrain, fit, palette } from './draw.js';

const STOCK = { forage: 'orchard', courier: 'hall', survey: 'hall' };
const END = STEPS * DT - 1e-6;

// shortcut: store.retire() keeps only { id, client, job, text } of the request, so without a saved site
// the case falls back to a stock ground for its job; keep request.site (and good, bad, flags) in retire() to upgrade.
export function requestOf(c) {
  const r = c.request || {};
  const site = r.site || GROUNDS[STOCK[r.job]] || GROUNDS.orchard;
  return { good: [], bad: [], flags: 3, ...r, job: r.job || 'forage', site };
}

/** One creature in its habitat. Each loop is a fresh seed of the site, so it lives a new day every time. */
export function habitat(c) {
  const hab = { c, req: requestOf(c), brain: fromJSON(c.brain), loop: 0, world: null, agent: null, path: [], view: null, size: '' };
  // brains saved before senses were recorded still get labels on the brain drawing
  if (!hab.brain.senses) hab.brain.senses = SENSE_ORDER.filter((id) => id !== 'memory' && c.body.senses.includes(id));
  hab.reset = () => {
    const seed = hashSeed(c.id, 'case', hab.loop++);
    hab.world = createWorld(hab.req.site, hab.req, seed);
    hab.agent = createAgent(c.body, hab.brain, hab.world, rng(seed));
    hab.brain = hab.agent.brain; // createAgent may have fitted an old brain to the body
    hab.path = [[hab.agent.x, hab.agent.y]];
    hab.view = null;
  };
  hab.advance = (n = 1) => {
    for (let i = 0; i < n; i++) {
      if (hab.world.t >= END) hab.reset();
      step(hab.world, [hab.agent]);
      if (Math.round(hab.world.t / DT) % 4 === 0) hab.path.push([hab.agent.x, hab.agent.y]);
    }
  };
  // A whole day at once, for still frames: the creature where it ended up and the path it took.
  hab.day = () => { hab.reset(); hab.advance(STEPS - 1); };
  hab.reset();
  return hab;
}

/** Size a canvas's pixels to its box at the screen's pixel ratio (as draw.fit does). Returns true when they changed. */
export function sizeCanvas(canvas) {
  const dpr = devicePixelRatio || 1, w = Math.round(canvas.clientWidth * dpr), hgt = Math.round(canvas.clientHeight * dpr);
  if (!w || !hgt || (canvas.width === w && canvas.height === hgt)) return false;
  canvas.width = w; canvas.height = hgt;
  return true;
}

/** Draw the habitat: the site, the path it walked (faint gilt), then the creature. */
export function paint(hab, canvas, opt = {}) {
  const size = `${canvas.clientWidth}x${canvas.clientHeight}`;
  if (!hab.view || hab.size !== size) { hab.view = fit(canvas, hab.world); hab.size = size; }
  const ctx = canvas.getContext('2d'), v = hab.view;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawWorld(ctx, hab.world, v, { agent: hab.agent, cells: hab.req.job === 'survey' });
  if (opt.path !== false && hab.path.length > 1) {
    const p = palette();
    ctx.save();
    ctx.globalAlpha = opt.still ? 0.75 : 0.35;
    ctx.strokeStyle = p.gilt;
    ctx.lineWidth = Math.max(1, v.scale * 0.08);
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.setLineDash(opt.still ? [] : [v.scale * 0.15, v.scale * 0.25]);
    ctx.beginPath();
    hab.path.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](v.ox + x * v.scale, v.oy + y * v.scale));
    ctx.lineTo(v.ox + hab.agent.x * v.scale, v.oy + hab.agent.y * v.scale);
    ctx.stroke();
    ctx.restore();
  }
  drawCreature(ctx, hab.agent, v, { rays: !!opt.rays, attention: !!opt.attention, glow: opt.glow || 0 });
}

/** Draw the brain, lit by the creature's live activations. pad is in CSS pixels. */
export function paintBrain(hab, canvas, { labels = false, pad = 8 } = {}) {
  sizeCanvas(canvas);
  const ctx = canvas.getContext('2d'), dpr = canvas.width / (canvas.clientWidth || 1), p = pad * dpr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawBrain(ctx, hab.agent.brain, hab.agent.state, { x: p, y: p, w: canvas.width - 2 * p, h: canvas.height - 2 * p }, { labels });
}

/**
 * Run many small cases: only those on screen, at most `max` at once, at a gentle frame rate, paused while the tab
 * is hidden. Calm mode paints each case once as a still: the creature after a whole day, with the path it took.
 * items: [{ hab, canvas, brain, el }]. Returns a stop function.
 */
export function theatre(items, { calm = false, fps = 15, max = 6 } = {}) {
  const shown = new Set();
  let raf = 0, last = 0;
  const still = (it) => { paint(it.hab, it.canvas, { still: calm }); paintBrain(it.hab, it.brain); };
  if (calm) items.forEach((it) => { it.hab.day(); still(it); });
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const it = items.find((x) => x.el === e.target);
      if (e.isIntersecting) { shown.add(it); still(it); } else shown.delete(it);
    }
  }, { rootMargin: '80px' });
  items.forEach((it) => io.observe(it.el));
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    if (now - last < 1000 / fps) return;
    last = now;
    let n = 0;
    for (const it of items) {
      if (!shown.has(it) || n++ >= max) continue;
      it.hab.advance(1);
      paint(it.hab, it.canvas);
      paintBrain(it.hab, it.brain);
    }
  };
  const run = () => { cancelAnimationFrame(raf); raf = document.hidden || calm ? 0 : requestAnimationFrame(frame); };
  const onResize = () => { if (calm) items.forEach(still); };
  document.addEventListener('visibilitychange', run);
  addEventListener('resize', onResize);
  run();
  return () => {
    cancelAnimationFrame(raf);
    io.disconnect();
    document.removeEventListener('visibilitychange', run);
    removeEventListener('resize', onResize);
  };
}

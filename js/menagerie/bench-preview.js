// The brain bench's live arena: the creature works a fresh day at its job site with the brain on the bench.
// The brain object is shared, so an edit changes the creature mid-stride; each edit replays the same day,
// with the path it took before the edit left behind as a faint trail, so cause and effect sit side by side.
// Calm: nothing runs on its own; run() plays a whole day at once and draws its path.
import { createWorld, createAgent, step, STEPS } from './world.js';
import { points } from './points.js';
import { rng, hashSeed } from './rng.js';
import { drawWorld, drawCreature, fit } from './draw.js';

export function preview(canvas, { brain, body, request, calm, onStep }) {
  const ctx = canvas.getContext('2d'), css = getComputedStyle(canvas);
  const ink = { path: css.getPropertyValue('--gilt-hi').trim(), ghost: css.getPropertyValue('--tier-silver-lift').trim() };
  let day = 0, world, agent, view = null, width = 0, path = [], ghost = [], raf = 0, n = 0;

  function reset() {
    const seed = hashSeed(request.seed ?? request.id, 'bench', day);
    world = createWorld(request.site, request, seed);
    agent = createAgent(body, brain, world, rng(seed));
    path = [[agent.x, agent.y]]; n = 0; view = null;
  }
  function advance() {
    step(world, [agent]);
    if (++n % 3 === 0) path.push([agent.x, agent.y]);
  }
  const trail = (pts, color, alpha, dash) => {
    if (pts.length < 2) return;
    ctx.save();
    ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.lineWidth = Math.max(1, view.scale * 0.08);
    ctx.lineJoin = ctx.lineCap = 'round'; ctx.setLineDash(dash ? [view.scale * 0.12, view.scale * 0.22] : []);
    ctx.beginPath();
    pts.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](view.ox + x * view.scale, view.oy + y * view.scale));
    ctx.stroke();
    ctx.restore();
  };
  function paint() {
    if (!view || canvas.clientWidth !== width) { view = fit(canvas, world); width = canvas.clientWidth; } // fit() sizes the pixels too
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawWorld(ctx, world, view, { agent });
    trail(ghost, ink.ghost, 0.7, true);
    trail([...path, [agent.x, agent.y]], ink.path, 0.85, false);
    drawCreature(ctx, agent, view, { rays: body.senses.includes('eyes'), attention: body.senses.includes('antennae'), glow: 0.5 });
  }
  const report = () => onStep(agent, points(request, agent.tally), n >= STEPS);

  function frame() {
    if (n >= STEPS) { ghost = []; day++; reset(); }
    advance();
    paint();
    report();
    raf = requestAnimationFrame(frame);
  }
  // A whole day at once, for Calm mode and for replays there
  function whole() { while (n < STEPS) advance(); paint(); report(); }

  reset();
  if (calm) whole(); else raf = requestAnimationFrame(frame);

  return {
    /** The brain changed: replay this same day from the start, keeping the old path as a trail. */
    replay() { if (path.length > 10) ghost = path; reset(); if (calm) whole(); },
    /** Calm mode's "Run once": the next day, played at once. */
    next() { ghost = []; day++; reset(); whole(); },
    /** Window resized: draw again at the new size. */
    paint() { if (calm) paint(); },
    stop() { cancelAnimationFrame(raf); raf = 0; },
  };
}

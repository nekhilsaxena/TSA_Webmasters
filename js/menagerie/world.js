// Arenas and physics: build a museum space from a ground spec, then step creatures through it.
import { rng } from './rng.js';
import { sense, blocked, inputCount, memoryCells, energyCost } from './parts.js';
import { think, newState, resize } from './brain.js';
import { FOODS } from './jobs.js';

export const DT = 0.05, STEPS = 400, RADIUS = 0.45, MAX_SPEED = 3, MAX_TURN = 3, CELL = 2;
export const HOLD = 30; // messenger: steps it waits at the start while the lamp shows (1.5 s)
const LAMP_COLORS = [FOODS.redberry.color, FOODS.blueberry.color]; // cue 0 is red, cue 1 is blue

const dist2 = (a, b, x, y) => (a - x) * (a - x) + (b - y) * (b - y);

function maze(world, R) {
  const cols = Math.max(2, Math.floor(world.w / 4)), rows = Math.max(2, Math.floor(world.h / 4));
  const cw = world.w / cols, ch = world.h / rows, T = 0.5;
  const seen = new Uint8Array(cols * rows), open = new Set(), stack = [0];
  seen[0] = 1;
  while (stack.length) { // recursive backtracker
    const c = stack[stack.length - 1], x = c % cols, y = (c / cols) | 0;
    const next = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < cols && b < rows && !seen[b * cols + a]);
    if (!next.length) { stack.pop(); continue; }
    const [a, b] = next[Math.floor(R() * next.length)], n = b * cols + a;
    seen[n] = 1; open.add(Math.min(c, n) + ':' + Math.max(c, n)); stack.push(n);
  }
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const c = y * cols + x;
    if (x < cols - 1 && !open.has(c + ':' + (c + 1)) && R() > 0.2) world.walls.push({ x: (x + 1) * cw - T / 2, y: y * ch - T / 2, w: T, h: ch + T });
    if (y < rows - 1 && !open.has(c + ':' + (c + cols)) && R() > 0.2) world.walls.push({ x: x * cw - T / 2, y: (y + 1) * ch - T / 2, w: cw + T, h: T });
  }
}

// A free spot: inside the room, off walls and thorns, off water unless wet, apart from other things.
function spot(world, R, r, { wet = false, gap = 0.9, tries = 80 } = {}) {
  for (let i = 0; i < tries; i++) {
    let x, y;
    if (wet) { const p = world.water[Math.floor(R() * world.water.length)], a = R() * 6.283, d = Math.sqrt(R()) * p.r * 0.7; x = p.x + Math.cos(a) * d; y = p.y + Math.sin(a) * d; }
    else { x = r + R() * (world.w - 2 * r); y = r + R() * (world.h - 2 * r); }
    if (blocked(world, x, y, r, wet)) continue;
    if (world.start && dist2(x, y, world.start.x, world.start.y) < 4) continue;
    if (world.objects.some((o) => dist2(x, y, o.x, o.y) < gap * gap) || world.goals.some((o) => dist2(x, y, o.x, o.y) < 4)) continue;
    return { x, y };
  }
  return null;
}

export function createWorld(ground, request = {}, seed = 1) {
  const R = rng(seed), [gw, gh] = ground.size || [24, 16], msg = request.job === 'messenger';
  // A messenger works in one end of the room: a start by a lamp, and two doors on the far wall.
  const w = msg ? Math.max(12, Math.round(gw * 0.65)) : gw, h = msg ? Math.max(8, Math.round(gh * 0.65)) : gh;
  const world = { w, h, light: ground.light ?? 1, seed, objects: [], walls: [], water: [], thorns: [], goals: [], cells: null, t: 0, ground, start: null, avail: 0, job: request.job || 'forage',
    doors: [], lamp: null, cues: null, rounds: 0, lampColors: LAMP_COLORS };
  if (msg) {
    world.start = { x: 1.5, y: h / 2, heading: 0 };
    world.lamp = { x: 3.2, y: h / 2, r: 0.45 };
    world.doors = [{ x: w - 1, y: 1.6, r: 0.9, cue: 0, feat: LAMP_COLORS[0] }, { x: w - 1, y: h - 1.6, r: 0.9, cue: 1, feat: LAMP_COLORS[1] }];
    const far = Math.sqrt(dist2(world.start.x, world.start.y, world.doors[0].x, world.doors[0].y));
    world.rounds = Math.max(1, Math.floor((STEPS * DT) / (HOLD * DT + far / (MAX_SPEED * 0.8) + 0.5))); // rounds a brisk messenger fits in
    world.cues = new Uint8Array(16); // shuffled pairs: every two rounds show one red and one blue
    for (let k = 0; k < 8; k++) { const c = R() < 0.5 ? 0 : 1; world.cues[2 * k] = c; world.cues[2 * k + 1] = 1 - c; }
  }
  if (ground.layout === 'maze' && !msg) maze(world, R);
  for (let i = 0; i < (ground.walls || 0); i++) {
    const s = 1.2 + R() * 1.2, p = spot(world, R, s);
    if (p) world.walls.push({ x: p.x - s / 2, y: p.y - s / 2, w: s, h: s * (0.7 + R() * 0.6) });
  }
  for (let i = 0; i < (ground.water || 0); i++) {
    const r = 1.8 + R() * 1.4, p = spot(world, R, r * 0.8, { wet: false });
    if (p) world.water.push({ x: p.x, y: p.y, r });
  }
  for (let i = 0; i < (ground.thorns || 0); i++) {
    const r = 0.45 + R() * 0.35, p = spot(world, R, r + 0.5);
    if (p) world.thorns.push({ x: p.x, y: p.y, r });
  }
  if (msg) { // keep the ground around the start, the lamp and the doors clear of thorns
    const keep = (o) => [world.start, world.lamp, ...world.doors].every((p) => dist2(o.x, o.y, p.x, p.y) > 9);
    world.walls = []; world.water = []; // an open floor; only a thorny ground (5 or more bushes) keeps a few in the way
    world.thorns = world.thorns.filter(keep).slice(0, Math.max(0, (ground.thorns || 0) - 4));
  } else {
    const s = spot(world, R, 1) || { x: w / 2, y: h / 2 };
    world.start = { x: s.x, y: s.y, heading: R() * 6.283 };
  }
  const good = request.good || [];
  if (!msg) for (const kind in ground.foods || {}) {
    const f = FOODS[kind];
    if (!f) continue;
    for (let i = 0; i < ground.foods[kind]; i++) {
      const wet = world.water.length > 0 && R() < (ground.wet || 0), r = 0.2 + 0.3 * f.size;
      const p = spot(world, R, r, { wet });
      if (!p) continue;
      world.objects.push({ id: world.objects.length, kind, x: p.x, y: p.y, r, feat: f.feat, alive: true });
      if (good.includes(kind)) world.avail++;
    }
  }
  if (request.job === 'courier') {
    for (let i = 0; i < (request.flags || 3); i++) {
      const wet = world.water.length > 0 && R() < (ground.wet || 0) * 0.5;
      let p = null;
      for (let k = 0; k < 40 && !p; k++) { // spread the flags out
        const q = spot(world, R, 0.6, { wet, tries: 1 }), prev = world.goals[i - 1] || world.start;
        if (q && dist2(q.x, q.y, prev.x, prev.y) > 36) p = q;
      }
      p = p || spot(world, R, 0.6) || { x: w / 2, y: h / 2 };
      world.goals.push({ x: p.x, y: p.y, r: 0.6, order: i });
    }
  }
  const cols = Math.ceil(w / CELL), rows = Math.ceil(h / CELL), open = new Uint8Array(cols * rows);
  let n = 0;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (!blocked(world, Math.min(w - 0.3, (x + 0.5) * CELL), Math.min(h - 0.3, (y + 0.5) * CELL), 0.3, false, false)) { open[y * cols + x] = 1; n++; }
  }
  world.cells = { n, cols, rows, size: CELL, open, seen: new Uint8Array(cols * rows) };
  return world;
}

function newTally(world) {
  const t = { eaten: {}, flags: 0, thorns: 0, cells: 0, energy: 0, bumps: 0, near: 0, avail: world.avail, total: world.goals.length, open: world.cells.n, right: 0, wrong: 0, rounds: world.rounds };
  for (const k in FOODS) t.eaten[k] = 0;
  return t;
}

export function createAgent(body, brain, world, rand) {
  if (brain.nIn !== inputCount(body) || brain.nMem !== memoryCells(body) || brain.nHid !== body.neurons) brain = resize(brain, body, rand || rng(world.seed));
  const s = world.start, tally = newTally(world);
  const g = world.goals[0];
  return {
    x: s.x, y: s.y, heading: s.heading, speed: 0, energy: 0, body, brain, state: newState(brain),
    inputs: new Float32Array(Math.max(1, inputCount(body))), tally, attn: [], _pool: [], out: null,
    eaten: new Uint8Array(world.objects.length), seen: new Uint8Array(world.cells.open.length), rays: new Float32Array(5),
    next: 0, d0: g ? Math.hypot(g.x - s.x, g.y - s.y) : world.lamp ? world.w - 2.5 : 1, fx: s.x, fy: s.y, inThorn: false, bumping: false, cost: energyCost(body),
    round: 0, hold: world.lamp ? HOLD : 0, led: null, ledTally: null, steps: null,
  };
}

// Lead an agent to a point { x, y } (null lets go); it may bite only world.objects[bite]. What it earns goes to ledTally, never to tally.
export function lead(a, point, bite = null) {
  if (!point) { if (a.led && (a.next !== a.led.next || a.round !== a.led.round)) a.tally.near = 0; a.led = null; return; } // a taken flag or door leaves no credit for the next
  if (!a.led) { a.led = { px: 0, py: 0, bite: null, bit: null, y: [0, 0, 0], next: a.next, round: a.round }; a.steps = []; a.ledTally = newTally({ avail: 0, goals: [], cells: { n: 0 } }); }
  a.led.px = point.x; a.led.py = point.y; a.led.bite = bite;
}

function act(world, a, out) {
  const fins = a.body.move === 'fins', t = a.led ? a.ledTally : a.tally;
  if (a.hold > 0) { a.hold--; a.speed = 0; a.energy += a.cost * DT; t.energy = a.energy; return; } // held still while the lamp shows
  a.heading += out[0] * MAX_TURN * DT;
  let v = (out[1] + 1) * 0.5 * MAX_SPEED;
  if (fins) { let wet = false; for (const p of world.water) if (dist2(a.x, a.y, p.x, p.y) < p.r * p.r) wet = true; v *= wet ? 0.5 : 0.8; }
  if (a.inThorn) v *= 0.5;
  a.speed = v;
  const nx = a.x + Math.cos(a.heading) * v * DT, ny = a.y + Math.sin(a.heading) * v * DT;
  let bump = false;
  if (!blocked(world, nx, ny, RADIUS, fins, false)) { a.x = nx; a.y = ny; }
  else {
    bump = true; // slide along whatever is in the way
    if (!blocked(world, nx, a.y, RADIUS, fins, false)) a.x = nx;
    else if (!blocked(world, a.x, ny, RADIUS, fins, false)) a.y = ny;
  }
  if (bump && !a.bumping) t.bumps++;
  a.bumping = bump;
  let prick = false;
  for (const th of world.thorns) if (dist2(a.x, a.y, th.x, th.y) < (th.r + RADIUS * 0.6) ** 2) prick = true;
  if (prick && !a.inThorn) t.thorns++;
  a.inThorn = prick;
  if (a.led || out[2] > 0) {
    let best = -1, bd = Infinity, pass = false;
    const objs = world.objects, ch = Math.cos(a.heading), sh = Math.sin(a.heading);
    for (let i = 0; i < objs.length; i++) {
      if (a.eaten[i]) continue;
      const o = objs[i], dx = o.x - a.x, dy = o.y - a.y, d = dx * dx + dy * dy, reach = o.r + RADIUS + 0.15;
      // it bites what is in front of its mouth (within about 35 degrees), which is what its eyes see
      if (!(d < reach * reach && (d < 0.04 || dx * ch + dy * sh > 0.8 * Math.sqrt(d)))) continue;
      if (a.led && i !== a.led.bite) pass = true; // led: only the one it was told to bite
      else if (d < bd) { bd = d; best = i; }
    }
    if (best >= 0) { a.eaten[best] = 1; t.eaten[objs[best].kind]++; }
    if (a.led) a.led.bit = best >= 0 ? 0.9 : pass ? -0.9 : null;
  }
  const g = world.goals[a.next];
  if (g) {
    const d = Math.sqrt(dist2(g.x, g.y, a.x, a.y));
    if (d < g.r + RADIUS) {
      t.flags++; a.next++; t.near = 0;
      const n = world.goals[a.next];
      if (n) a.d0 = Math.max(1, Math.hypot(n.x - a.x, n.y - a.y));
    } else t.near = Math.max(t.near, Math.min(1, Math.max(0, 1 - d / a.d0)));
  }
  if (world.lamp) messenger(world, a, t);
  if (world.job !== 'survey') { a.energy += a.cost * DT; t.energy = a.energy; return; } // only surveyors map the floor
  const c = world.cells, R2 = 4, cx0 = Math.max(0, Math.floor((a.x - 2) / CELL)), cx1 = Math.min(c.cols - 1, Math.floor((a.x + 2) / CELL));
  const cy0 = Math.max(0, Math.floor((a.y - 2) / CELL)), cy1 = Math.min(c.rows - 1, Math.floor((a.y + 2) / CELL));
  for (let y = cy0; y <= cy1; y++) for (let x = cx0; x <= cx1; x++) {
    const i = y * c.cols + x;
    if (!c.open[i] || a.seen[i] || dist2(a.x, a.y, (x + 0.5) * CELL, (y + 0.5) * CELL) > R2) continue;
    a.seen[i] = 1; c.seen[i] = 1; t.cells++;
  }
  a.energy += a.cost * DT; t.energy = a.energy;
}

// At a door: right or wrong for this round's lamp, then back to the start for the next round.
function messenger(world, a, t) {
  let near = Infinity; // partial credit: how near it came to this round's door, never the other
  for (const d of world.doors) {
    const dd = Math.sqrt(dist2(a.x, a.y, d.x, d.y)), match = d.cue === world.cues[a.round % world.cues.length];
    if (match) near = dd;
    if (dd >= d.r + RADIUS) continue;
    if (match) t.right++; else t.wrong++;
    a.round++; a.x = world.start.x; a.y = world.start.y; a.heading = world.start.heading; a.hold = HOLD; t.near = 0;
    return;
  }
  t.near = Math.max(t.near, Math.min(1, Math.max(0, 1 - near / a.d0)));
}

// A led step: head for the point (brisk, turning no faster than usual, still when there), and record it as a lesson.
function follow(world, a, mem) {
  const L = a.led, dx = L.px - a.x, dy = L.py - a.y, still = dx * dx + dy * dy < 0.09, y = L.y, rec = a.hold === 0;
  let turn = 0;
  if (!still) { const e = Math.atan2(dy, dx) - a.heading; turn = Math.max(-1, Math.min(1, Math.atan2(Math.sin(e), Math.cos(e)) / (MAX_TURN * DT))); }
  y[0] = turn; y[1] = still ? -1 : 0.7; y[2] = 0;
  const x = a.inputs.slice();
  act(world, a, y);
  if (rec) a.steps.push({ x, mem, y: [turn, y[1], L.bit] });
}

export function step(world, agents) {
  for (let i = 0; i < agents.length; i++) {
    const a = agents[i], mem = a.led ? a.state.mem.slice() : null; // memory as the brain read it, for the lesson
    sense(a, world, a.brain);
    a.out = think(a.brain, a.inputs, a.state);
    if (a.led) follow(world, a, mem); else act(world, a, a.out);
  }
  world.t += DT;
}

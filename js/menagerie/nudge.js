// Stepping in: how long a player may lead a creature, what a lead was on and away from. Pure; time arrives as an argument.
import { lead, CELL } from './world.js';

export const HOLD_MS = 500, WAIT_MS = 3000; // lead for half a second, then 3 seconds with none; both on the player's clock

// idle -> following -> waiting -> idle. One clock serves all three creatures.
export function createClock() {
  let phase = 'idle', t0 = 0;
  const tick = (now) => {
    if (phase === 'following' && now - t0 >= HOLD_MS) { phase = 'waiting'; t0 += HOLD_MS; } // the wait counts from the true end
    if (phase === 'waiting' && now - t0 >= WAIT_MS) phase = 'idle';
    return phase;
  };
  return {
    press(now) { if (tick(now) !== 'idle') return false; phase = 'following'; t0 = now; return true; },
    release(now) { if (tick(now) === 'following') { phase = 'waiting'; t0 = now; } },
    tick,
    left: (now) => (tick(now) === 'idle' ? 0 : Math.max(0, 1 - (now - t0) / (phase === 'following' ? HOLD_MS : WAIT_MS))),
  };
}

const near = (p, o, r) => (p.x - o.x) ** 2 + (p.y - o.y) ** 2 < (r + 0.5) ** 2; // "on" a thing: within its radius plus half a unit

// What the point is on: { id, index } (index is the food to bite, else null), or null.
export function thingAt(world, agent, request, point) {
  if (point.x < 0 || point.y < 0 || point.x >= world.w || point.y >= world.h) return null;
  let best = null, bd = Infinity;
  world.objects.forEach((o, i) => {
    const d = (point.x - o.x) ** 2 + (point.y - o.y) ** 2;
    if (!agent.eaten[i] && near(point, o, o.r) && d < bd) { bd = d; best = { id: o.kind, index: i }; }
  });
  if (best) return best;
  if (world.thorns.some((t) => near(point, t, t.r))) return { id: 'thorns', index: null };
  if (world.goals.some((g) => near(point, g, g.r))) return { id: 'flags', index: null };
  for (const d of world.doors) if (near(point, d, d.r)) return { id: d.cue === world.cues[agent.round % world.cues.length] ? 'right' : 'wrong', index: null };
  if (world.job === 'survey') {
    const c = world.cells, i = Math.min(c.rows - 1, Math.floor(point.y / CELL)) * c.cols + Math.min(c.cols - 1, Math.floor(point.x / CELL));
    if (c.open[i] && !agent.seen[i]) return { id: 'floor', index: null };
  }
  return null;
}

// What it was going for: the nearest food, next flag or door ahead of it within 5 units.
function aim(world, agent) {
  let best = null, bd = 25;
  const ch = Math.cos(agent.heading), sh = Math.sin(agent.heading);
  const see = (o, id) => {
    const dx = o.x - agent.x, dy = o.y - agent.y, d = dx * dx + dy * dy;
    if (d < bd && dx * ch + dy * sh > 0.5 * Math.sqrt(d)) { bd = d; best = { id, x: o.x, y: o.y }; }
  };
  world.objects.forEach((o, i) => { if (!agent.eaten[i]) see(o, o.kind); });
  if (world.goals[agent.next]) see(world.goals[agent.next], 'flags');
  for (const d of world.doors) see(d, d.cue === world.cues[agent.round % world.cues.length] ? 'right' : 'wrong');
  return best;
}
export const heading = (world, agent) => aim(world, agent)?.id ?? null;

// Begin leading agent to point; null when it cannot be led (held at the lamp, or already led).
export function startNudge(world, agent, request, point) {
  if (agent.hold > 0 || agent.led) return null;
  const nudge = { world, agent, request, point: { ...point }, from: aim(world, agent), done: false };
  lead(agent, point, thingAt(world, agent, request, point)?.index ?? null);
  return nudge;
}

export function moveNudge(nudge, point) {
  if (nudge.done) return; // a late pointer move must not start a lead nothing ends
  nudge.point = { ...point };
  lead(nudge.agent, point, thingAt(nudge.world, nudge.agent, nudge.request, point)?.index ?? null);
}

// Let go. Returns the lesson { yes, no, steps } once; null if already ended.
export function endNudge(nudge) {
  if (nudge.done) return null;
  nudge.done = true;
  const { world, agent, request, from } = nudge;
  lead(agent, null);
  const bit = Object.keys(agent.ledTally.eaten).find((k) => agent.ledTally.eaten[k] > 0);
  const yes = bit || thingAt(world, agent, request, nudge.point)?.id || null;
  let no = from && from.id !== yes ? from.id : null;
  if (!yes && no) { // led away from something: only if it ended turned well away from it
    const e = Math.atan2(from.y - agent.y, from.x - agent.x) - agent.heading;
    if (Math.abs(Math.atan2(Math.sin(e), Math.cos(e))) <= Math.PI / 4) no = null;
  }
  return { yes, no, steps: agent.steps };
}

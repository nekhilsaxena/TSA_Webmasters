// Stepping in: how long a player may lead a creature, what a lead was on and away from. Pure; time arrives as an argument.
import { lead, CELL } from './world.js';
import { clone, tanh } from './brain.js';
import { rng } from './rng.js';
import { PARTS, SENSE_ORDER } from './parts.js';
import { thing, kinds, forbids, asks } from './taste.js';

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
  const g = world.goals[agent.next];
  if (g && near(point, g, g.r)) return { id: 'flags', index: null }; // only the next flag is worth going to
  for (const d of world.doors) if (near(point, d, d.r)) return { id: d.cue === world.cues[agent.round % world.cues.length] ? 'right' : 'wrong', index: null };
  if (world.job === 'survey') {
    const c = world.cells, i = Math.min(c.rows - 1, Math.floor(point.y / CELL)) * c.cols + Math.min(c.cols - 1, Math.floor(point.x / CELL));
    if (c.open[i] && !agent.seen[i]) return { id: 'floor', index: null };
  }
  return null;
}

// What it was going for: the nearest food, next flag or door ahead of it within 5 units, or a thorn bush its path runs into first.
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
  let hit = Math.sqrt(bd);
  for (const t of world.thorns) { // where the line straight ahead meets the bush
    const dx = t.x - agent.x, dy = t.y - agent.y, along = dx * ch + dy * sh, side2 = dx * dx + dy * dy - along * along;
    const at = along - Math.sqrt(Math.max(0, t.r * t.r - side2));
    if (side2 < t.r * t.r && along > 0 && at < hit) { hit = at; best = { id: 'thorns', x: t.x, y: t.y }; }
  }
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
  const yes = bit || (agent.ledTally.flags > 0 ? 'flags' : null) || thingAt(world, agent, request, nudge.point)?.id
    || (world.job === 'survey' && agent.ledTally.cells > 0 ? 'floor' : null); // a flag taken on the way is gone from goals[next]; floor covered is seen by then
  let no = from && from.id !== yes ? from.id : null;
  if (!yes && no) { // led away from something: only if it ended turned well away from it
    const e = Math.atan2(from.y - agent.y, from.x - agent.x) - agent.heading;
    if (Math.abs(Math.atan2(Math.sin(e), Math.cos(e))) <= Math.PI / 4) no = null;
  }
  return { yes, no, steps: agent.steps };
}

// Learning from a lesson: the creature's own network copies the recorded steps by gradient descent.
export const PASSES = 60, RATE = 0.03, LIMIT = 20, AGREE = 1, FLOOR = 0.08; // tuned in Task 4
const T = 0.9, X = new Float64Array(64), A = new Float64Array(16), H = new Float64Array(16), O = new Float64Array(3), D = new Float64Array(16);
// Slope of brain.js's tanh, with a floor: evolved neurons sit flat at 1 or -1 and would otherwise learn nothing.
const dtanh = (x) => (x >= 3 || x <= -3 ? FLOOR : Math.max(FLOOR, ((9 - x * x) / (9 + 3 * x * x)) ** 2));
// A step that would carry a weight past the limit stops there; an evolved weight already past it may shrink, never grow.
const nudged = (w, d) => { const v = w - d; return v > LIMIT ? (w > LIMIT ? w : LIMIT) : v < -LIMIT ? (w < -LIMIT ? w : -LIMIT) : v; };
const fits = (b, s) => s.x.length === b.nIn && (s.mem ? s.mem.length : 0) === b.nMem;
const aim1 = (v) => (v > T ? T : v < -T ? -T : v);

// Run the network as think() does, on X (inputs, then memory): pre-activations in A, hidden in H, outputs in O.
function forward(b, cuts) {
  const nIn = b.nIn + b.nMem, nH = b.nHid, nO = b.nOut, bias = nIn * nH, w1 = b.w1, w2 = b.w2, cut1 = b.cut1;
  for (let j = 0; j < nH; j++) A[j] = cut1[bias + j] ? 0 : w1[bias + j];
  for (let i = 0, row = 0; i < nIn; i++, row += nH) { // row by row, as think() runs
    const v = X[i];
    if (v === 0) continue;
    if (cuts) { for (let j = 0; j < nH; j++) if (!cut1[row + j]) A[j] += v * w1[row + j]; }
    else for (let j = 0; j < nH; j++) A[j] += v * w1[row + j];
  }
  for (let j = 0; j < nH; j++) H[j] = b.off[j] ? 0 : tanh(A[j]);
  for (let o = 0; o < nO; o++) {
    let s = b.cut2[nH * nO + o] ? 0 : w2[nH * nO + o];
    for (let j = 0; j < nH; j++) if (!b.cut2[j * nO + o]) s += H[j] * w2[j * nO + o];
    O[o] = s;
  }
}
const load = (b, s) => { for (let i = 0; i < b.nIn; i++) X[i] = s.x[i]; for (let m = 0; m < b.nMem; m++) X[b.nIn + m] = s.mem[m]; };

// Left for right: which input each input comes from, and its sign. Memory and what has no side stay as they are.
export function mirrorMap(b, body) {
  const from = [], sign = [];
  let k = 0;
  for (const id of b.senses || SENSE_ORDER.filter((x) => x !== 'memory' && body.senses.includes(x))) {
    const n = PARTS[id].inputs;
    for (let i = 0; i < n; i++) {
      from.push(k + (id === 'eyes' ? 4 * (4 - (i >> 2)) + (i & 3) : id === 'whiskers' ? 1 - i : i));
      sign.push((id === 'nose' || id === 'antennae') && i === 0 ? -1 : 1);
    }
    k += n;
  }
  return k === b.nIn ? { from, sign } : null;
}

// A new brain trained on every step of the lessons and their mirror images; the given brain is untouched.
export function copy(brain, body, lessons, seed = 1) {
  const b = clone(brain), m = mirrorMap(b, body), rand = rng(seed), nIn = b.nIn + b.nMem, nH = b.nHid, nO = b.nOut;
  const set = [], cuts = b.cut1.includes(1), w1 = b.w1, w2 = b.w2;
  for (const l of lessons || []) for (const s of l.steps || []) if (fits(b, s)) {
    const x = Float64Array.from([...s.x, ...(s.mem || [])]), y = s.y.map((v) => (v == null ? null : aim1(v)));
    set.push({ x, y });
    if (m) set.push({ x: x.map((v, i) => (i < b.nIn ? m.sign[i] * x[m.from[i]] : v)), y: [-y[0], y[1], y[2]] });
  }
  for (const { x, y } of set) for (let o = 0; o < nO; o++) if (y[o] == null) { X.set(x); forward(b, cuts); y[o] = tanh(O[o]); } // what it was not shown, it keeps doing
  if (!set.length) return b;
  for (let p = 0; p < PASSES; p++) {
    for (let i = set.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)), t = set[i]; set[i] = set[j]; set[j] = t; }
    for (const { x, y } of set) {
      X.set(x); forward(b, cuts);
      for (let j = 0; j < nH; j++) D[j] = 0;
      for (let o = 0; o < nO; o++) {
        if (y[o] == null) continue;
        const g = 2 * (tanh(O[o]) - y[o]) * dtanh(O[o]) * RATE;
        for (let j = 0; j <= nH; j++) {
          const k = j * nO + o;
          if (b.cut2[k]) continue;
          if (j < nH) D[j] += g * w2[k];
          w2[k] = nudged(w2[k], g * (j < nH ? H[j] : 1));
        }
      }
      for (let j = 0; j < nH; j++) D[j] = b.off[j] ? 0 : D[j] * dtanh(A[j]);
      X[nIn] = 1; // the bias row
      for (let i = 0, row = 0; i <= nIn; i++, row += nH) {
        const v = X[i];
        if (v === 0) continue;
        for (let j = 0; j < nH; j++) if (D[j] !== 0 && !(cuts && b.cut1[row + j])) w1[row + j] = nudged(w1[row + j], D[j] * v);
      }
    }
  }
  return b;
}

// How closely the network does as it was shown: 1 exactly, 0 nothing alike or no steps. No mirrors; cheap, it runs every practice round.
export function agree(brain, lessons) {
  let e = 0, n = 0;
  const cuts = brain.cut1.includes(1);
  for (const l of lessons || []) for (const s of l.steps || []) {
    if (!fits(brain, s)) continue;
    load(brain, s); forward(brain, cuts);
    for (let o = 0; o < 3; o++) if (s.y[o] != null) { const d = tanh(O[o]) - aim1(s.y[o]); e += d * d; n++; }
  }
  return n ? Math.max(0, Math.min(1, 1 - e / n / AGREE)) : 0;
}

// The lesson in one line, and whether it goes against the letter.
export function learned(request, { yes, no }) {
  const { cost, all } = kinds(request, [yes, no].filter(Boolean)), name = (id) => thing(id).name;
  if (yes && cost.has(yes)) return { text: `Learned: ${name(yes)} ${thing(yes).plural ? 'are' : 'is'} fine. ${forbids(request, yes)}`, against: true };
  const said = yes && no ? `${name(yes)} over ${name(no)}` : yes ? (yes === 'floor' ? 'cover new floor' : `go to ${name(yes)}`) : no ? `keep away from ${name(no)}` : 'go this way';
  return no && all.includes(no) && !cost.has(no) && !yes ? { text: `Learned: ${said}. ${asks(no)}`, against: true } : { text: `Learned: ${said}.`, against: false };
}

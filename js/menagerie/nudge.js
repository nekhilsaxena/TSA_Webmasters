// Stepping in: how long a player may lead a creature, what a lead was on and away from. Pure; time arrives as an argument.
import { lead, CELL, createWorld, createAgent, step } from './world.js';
import { clone, tanh, mutate } from './brain.js';
import { rng, hashSeed } from './rng.js';
import { PARTS, SENSE_ORDER } from './parts.js';
import { thing, kinds, forbids, asks, counts } from './taste.js';

export const HOLD_MS = 3000, WAIT_MS = 3000; // lead until it gets there (three seconds at most), then wait three

// use one clock for following and waiting
export function createClock() {
  let phase = 'idle', t0 = 0;
  const tick = (now) => {
    if (phase === 'following' && now - t0 >= HOLD_MS) { phase = 'waiting'; t0 += HOLD_MS; } // start the wait when the nudge actually ended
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

// Hitboxes: a click this far past a thing's edge still lands on it. Food, flags and doors are generous; a thorn bush only
// takes a near-direct click, so clicking beside one to steer round it doesn't lead the creature into it.
// reach: how many room units a few pixels cover where you clicked, so things drawn small on screen are still easy to hit.
export const HIT = 1, HIT_THORN = 0.5;

// What you're pointing at: the thing whose edge is nearest, within its hitbox -> { id, index, x, y, r }; else the floor, or null
export function thingAt(world, agent, request, point, reach = 0) {
  if (point.x < 0 || point.y < 0 || point.x >= world.w || point.y >= world.h) return null;
  let best = null, bd = Infinity;
  const try_ = (o, id, index, pad) => {
    const d = Math.hypot(point.x - o.x, point.y - o.y);
    if (d < o.r + pad && d - o.r < bd) { bd = d - o.r; best = { id, index, x: o.x, y: o.y, r: o.r }; }
  };
  const pad = Math.max(HIT, reach), thorn = Math.max(HIT_THORN, reach / 2);
  world.objects.forEach((o, i) => { if (!agent.eaten[i]) try_(o, o.kind, i, pad); });
  for (const t of world.thorns) try_(t, 'thorns', null, thorn);
  const g = world.goals[agent.next];
  if (g) try_(g, 'flags', null, pad); // only the next flag in order counts
  for (const d of world.doors) try_(d, d.cue === world.cues[agent.round % world.cues.length] ? 'right' : 'wrong', null, pad);
  if (best) return best;
  if (world.job === 'survey') {
    const c = world.cells, i = Math.min(c.rows - 1, Math.floor(point.y / CELL)) * c.cols + Math.min(c.cols - 1, Math.floor(point.x / CELL));
    if (c.open[i] && !agent.seen[i]) return { id: 'floor', index: null };
  }
  return null;
}

// figure out what it was going for before you stepped in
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
  for (const t of world.thorns) { // find where it would hit the bush
    const dx = t.x - agent.x, dy = t.y - agent.y, along = dx * ch + dy * sh, side2 = dx * dx + dy * dy - along * along;
    const at = along - Math.sqrt(Math.max(0, t.r * t.r - side2));
    if (side2 < t.r * t.r && along > 0 && at < hit) { hit = at; best = { id: 'thorns', x: t.x, y: t.y }; }
  }
  return best;
}
export const heading = (world, agent) => aim(world, agent)?.id ?? null;

// return null if we can't start guiding yet
export function startNudge(world, agent, request, point, reach = 0) {
  if (agent.hold > 0 || agent.led) return null;
  const t = thingAt(world, agent, request, point, reach), on = t && t.id !== 'floor', bite = t?.index ?? null;
  const at = on ? { x: t.x, y: t.y } : { ...point };   // a click in a thing's hitbox leads to the thing itself
  const nudge = { world, agent, request, point: at, r: on ? t.r : 0, bite, start: { round: agent.round, next: agent.next }, from: aim(world, agent), done: false };
  lead(agent, at, bite); // the spot is fixed once clicked
  return nudge;
}

// It got there: it ate the food it was led to, took the flag or door, or stands on the spot (or in the thorn bush)
export function arrived({ agent: a, point, r = 0, bite, start }) {
  return a.round !== start.round || a.next !== start.next || (bite != null && !!a.eaten[bite]) || (a.x - point.x) ** 2 + (a.y - point.y) ** 2 < Math.max(0.3, r) ** 2;
}

// finish the nudge and hand back the lesson once
export function endNudge(nudge) {
  if (nudge.done) return null;
  nudge.done = true;
  const { world, agent, request, from } = nudge;
  lead(agent, null);
  const bit = Object.keys(agent.ledTally.eaten).find((k) => agent.ledTally.eaten[k] > 0);
  const yes = bit || (agent.ledTally.flags > 0 ? 'flags' : null) || (agent.ledTally.right > 0 ? 'right' : agent.ledTally.wrong > 0 ? 'wrong' : null) || thingAt(world, agent, request, nudge.point)?.id
    || (world.job === 'survey' && agent.ledTally.cells > 0 ? 'floor' : null); // remember the flag even if we picked it up on the way
  let no = from && from.id !== yes ? from.id : null;
  if (!yes && no) { // only count it as steering away if it turned
    const e = Math.atan2(from.y - agent.y, from.x - agent.x) - agent.heading;
    if (Math.abs(Math.atan2(Math.sin(e), Math.cos(e))) <= Math.PI / 4) no = null;
  }
  return { yes, no, steps: agent.steps };
}

// train the creature on what you just showed it
export const PASSES = 60, RATE = 0.03, LIMIT = 20, AGREE = 1, FLOOR = 0.08; // settings we tuned for the lessons
const T = 0.9, X = new Float64Array(64), A = new Float64Array(16), H = new Float64Array(16), O = new Float64Array(3), D = new Float64Array(16);
// keep a little slope so a stuck neuron can still learn
const dtanh = (x) => (x >= 3 || x <= -3 ? FLOOR : Math.max(FLOOR, ((9 - x * x) / (9 + 3 * x * x)) ** 2));
// stop at the limit and let oversized weights shrink
const nudged = (w, d) => { const v = w - d; return v > LIMIT ? (w > LIMIT ? w : LIMIT) : v < -LIMIT ? (w < -LIMIT ? w : -LIMIT) : v; };
const fits = (b, s) => s.x.length === b.nIn && (s.mem ? s.mem.length : 0) === b.nMem;
const aim1 = (v) => (v > T ? T : v < -T ? -T : v);

// run the brain the same way think() does
function forward(b, cuts) {
  const nIn = b.nIn + b.nMem, nH = b.nHid, nO = b.nOut, bias = nIn * nH, w1 = b.w1, w2 = b.w2, cut1 = b.cut1;
  for (let j = 0; j < nH; j++) A[j] = cut1[bias + j] ? 0 : w1[bias + j];
  for (let i = 0, row = 0; i < nIn; i++, row += nH) { // go through the rows in the same order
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

// swap left and right for the mirrored example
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

// teach a copy of the brain every step
export function copy(brain, body, lessons, seed = 1) {
  const b = clone(brain), m = mirrorMap(b, body), rand = rng(seed), nIn = b.nIn + b.nMem, nH = b.nHid, nO = b.nOut;
  const set = [], cuts = b.cut1.includes(1), w1 = b.w1, w2 = b.w2;
  for (const l of lessons || []) for (const s of l.steps || []) if (fits(b, s)) {
    const x = Float64Array.from([...s.x, ...(s.mem || [])]), y = s.y.map((v) => (v == null ? null : aim1(v)));
    set.push({ x, y });
    if (m) set.push({ x: x.map((v, i) => (i < b.nIn ? m.sign[i] * x[m.from[i]] : v)), y: [-y[0], y[1], y[2]] });
  }
  for (const { x, y } of set) for (let o = 0; o < nO; o++) if (y[o] == null) { X.set(x); forward(b, cuts); y[o] = tanh(O[o]); } // leave the moves we didn't teach alone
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
      X[nIn] = 1; // include the extra row for bias
      for (let i = 0, row = 0; i <= nIn; i++, row += nH) {
        const v = X[i];
        if (v === 0) continue;
        for (let j = 0; j < nH; j++) if (D[j] !== 0 && !(cuts && b.cut1[row + j])) w1[row + j] = nudged(w1[row + j], D[j] * v);
      }
    }
  }
  return b;
}

// check how closely it followed the example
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

// sum up the lesson and flag any conflict
export function learned(request, { yes, no }) {
  const { cost, all } = kinds(request, [yes, no].filter(Boolean)), name = (id) => thing(id).name;
  if (yes && cost.has(yes)) return { text: `Learned: ${name(yes)} ${thing(yes).plural ? 'are' : 'is'} fine. ${forbids(request, yes)}`, against: true };
  const said = yes && no ? `${name(yes)} over ${name(no)}` : yes ? (yes === 'floor' ? 'cover new floor' : `go to ${name(yes)}`) : no ? `keep away from ${name(no)}` : 'go this way';
  return no && all.includes(no) && !cost.has(no) && !yes ? { text: `Learned: ${said}. ${asks(no)}`, against: true } : { text: `Learned: ${said}.`, against: false };
}

// How well a brain does what a lesson taught, in closed-loop runs of the real sim. A messenger runs a trip for each lamp
// colour in two rooms (+2 the taught door, -2 the other, else how near it came); other jobs run one short episode,
// +1 for each thing it was led to and -2 for each it was led away from. null: the lesson says nothing to check.
export function trial(brain, body, request, ground, seed, { yes, no }) {
  if (request.job === 'messenger') {
    const right = yes === 'right' || no === 'wrong', wrong = yes === 'wrong' || no === 'right';
    if (right === wrong) return null;
    let s = 0;
    for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) {
      const w = createWorld(ground, request, hashSeed(seed, 'trial', r)), a = createAgent(body, brain, w), d = w.doors.find((o) => (o.cue === c) === right);
      a.round = w.cues[0] === c ? 0 : 1;
      let near = Infinity;
      for (let k = 0; k < 260 && a.tally.right + a.tally.wrong === 0; k++) { step(w, [a]); near = Math.min(near, Math.hypot(a.x - d.x, a.y - d.y)); }
      s += a.tally.right + a.tally.wrong ? ((a.tally.right > 0) === right ? 2 : -2) : Math.max(0, 1 - near / (w.w - 2.5));
    }
    return s;
  }
  if (!yes && !no) return null;
  const w = createWorld(ground, request, seed), a = createAgent(body, brain, w);
  for (let k = 0; k < 200; k++) step(w, [a]);
  const c = counts(request, a.tally);
  return (yes ? c[yes] || 0 : 0) - 2 * (no ? c[no] || 0 : 0);
}

// Learning from a lesson: the copied brain and a few small variations are tried against what was taught; the best is kept
// only if it does better (the copy on a tie), so a nudge never undoes what the creature could already do.
export function teach(brain, body, request, ground, seed, lesson, budget = 80) {
  const copied = copy(brain, body, [lesson], seed), t0 = performance.now();
  const test = (b) => trial(b, body, request, ground, seed, lesson);
  let best = brain, bs = test(brain);
  if (bs === null) return request.job === 'messenger' ? brain : copied; // a messenger led nowhere learns nothing: copying single steps breaks its memory
  const R = rng(hashSeed(seed, 'teach')), cs = test(copied);
  if (cs >= bs) { best = copied; bs = cs; }
  for (let g = 0, gens = request.job === 'messenger' ? 6 : 1; g < gens && performance.now() - t0 < budget; g++) {
    for (let k = 0; k < 8; k++) {
      const m = mutate(best, R, { rate: 0.1, scale: 0.6 }), s = test(m);
      if (s > bs) { best = m; bs = s; }
    }
  }
  return best;
}

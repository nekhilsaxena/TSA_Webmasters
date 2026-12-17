// Evaluation, and practice by evolution: elitism, tournament selection and mutation (neuroevolution).
import { rng, hashSeed } from './rng.js';
import { mutate } from './brain.js';
import { createWorld, createAgent, step, STEPS } from './world.js';
import { GROUNDS } from './jobs.js';
import { score } from './points.js';
import { counts } from './taste.js';
import { agree } from './nudge.js';

const groundOf = (g) => (typeof g === 'string' ? GROUNDS[g] : g);
export const ELITE = 4, TOURNAMENT = 3, MUTATION = { rate: 0.1, scale: 1.2 };
export const SIZE = 48, POOL = 4, ROUNDS = 12, ROOMS = 3;
export const COPY = 1; // how much copying the lessons (agree, 0..1) weighs against liking per room (a liked food is +1, a disliked one -2)

// One episode of one brain -> { score, tally }.
export function evaluate(brain, body, request, ground, seed) {
  const world = createWorld(groundOf(ground), request, seed), list = [createAgent(body, brain, world)];
  for (let i = 0; i < STEPS; i++) step(world, list);
  return { score: score(request, list[0].tally), tally: list[0].tally };
}

// Yield after at most 10 ms of work. A MessageChannel is not held back by setTimeout's 4 ms floor, and runs in Node too.
const nap = () => new Promise((r) => { const { port1, port2 } = new MessageChannel(); port1.onmessage = () => { port1.close(); r(); }; port2.postMessage(0); });
const pacer = () => { let t = performance.now(); return () => (performance.now() - t < 10 ? null : nap().then(() => { t = performance.now(); })); };

async function rooms(pop, body, request, grounds, seeds, gate) {
  const gs = (grounds && grounds.length ? grounds : [request.site]).map(groundOf), out = [];
  for (let i = 0; i < seeds.length; i++) {
    const world = createWorld(gs[i % gs.length], request, seeds[i]), agents = pop.map((b) => createAgent(body, b, world));
    for (let s = 0; s < STEPS; s++) { step(world, agents); await gate(); }
    out.push(agents.map((a) => a.tally));
  }
  return out;
}

// Every brain in one room per seed -> tallies indexed [room][brain].
export const live = ({ pop, body, request, grounds, seeds }) => rooms(pop, body, request, grounds, seeds, pacer());

// Rounds of evolution on what the player's picks taught: rank is the mean liking over fresh rooms,
// plus copyWeight times how closely it does as the lessons showed; the best ELITE live on unchanged, the rest are mutated
// tournament winners. Points play no part here.
export async function practise({ pop, body, request, grounds, likes, seed, gen, rounds = ROUNDS, lessons = [], copyWeight = COPY, onRound }) {
  const gate = pacer(), R = rng(hashSeed(seed, 'select'));
  for (let r = 0; r < rounds; r++) {
    const seeds = Array.from({ length: ROOMS }, (_, k) => hashSeed(seed, gen, k)), n = pop.length;
    const rank = new Float64Array(n);
    for (const room of await rooms(pop, body, request, grounds, seeds, gate)) room.forEach((t, i) => {
      const c = counts(request, t);
      for (const id in c) rank[i] += (c[id] * (likes[id] || 0)) / ROOMS;
    });
    if (lessons.length && copyWeight) pop.forEach((b, i) => { rank[i] += copyWeight * agree(b, lessons); });
    const order = [...pop.keys()].sort((a, b) => rank[b] - rank[a] || a - b), next = order.slice(0, Math.min(ELITE, n)).map((i) => pop[i]);
    while (next.length < n) {
      let w = Math.floor(R() * n);
      for (let k = 1; k < TOURNAMENT; k++) { const c = Math.floor(R() * n); if (rank[c] > rank[w]) w = c; }
      next.push(mutate(pop[w], R, MUTATION));
    }
    pop = next; gen++;
    if (onRound) onRound(r + 1, rounds);
    await gate();
  }
  return { pop, gen };
}

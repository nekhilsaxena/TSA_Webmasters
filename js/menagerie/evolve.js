// Evaluation and the evolution trainer: elitism, tournament selection and mutation (neuroevolution).
import { rng, hashSeed } from './rng.js';
import { brainFor, clone, mutate, resize } from './brain.js';
import { createWorld, createAgent, step, STEPS } from './world.js';
import { GROUNDS } from './jobs.js';
import { raw, score } from './points.js';
import { inputCount, memoryCells } from './parts.js';
import { counts } from './taste.js';

const groundOf = (g) => (typeof g === 'string' ? GROUNDS[g] : g);
const fits = (b, body) => b.nIn === inputCount(body) && b.nMem === memoryCells(body) && b.nHid === body.neurons;
const tick = () => new Promise((r) => setTimeout(r, 0));
export const EPISODES = 3, HOME = 8, ELITE = 4, TOURNAMENT = 3, MUTATION = { rate: 0.1, scale: 1.2 };
export const SIZE = 48, POOL = 4, ROUNDS = 18, ROOMS = 3;

// One episode of one brain -> { score, tally }.
export function evaluate(brain, body, request, ground, seed) {
  const world = createWorld(groundOf(ground), request, seed), list = [createAgent(body, brain, world)];
  for (let i = 0; i < STEPS; i++) step(world, list);
  return { score: score(request, list[0].tally), tally: list[0].tally };
}

export function createTrainer({ body, request, grounds, seedBrain = null, size = 24, seed = 1 }) {
  const R = rng(hashSeed('trainer', seed));
  const gs = (grounds && grounds.length ? grounds : [request.site]).map(groundOf).filter(Boolean);
  const population = [];
  if (seedBrain) {
    const b = fits(seedBrain, body) ? clone(seedBrain) : resize(seedBrain, body, R);
    population.push(b);
    while (population.length < size) population.push(mutate(b, R, MUTATION));
  } else for (let i = 0; i < size; i++) population.push(brainFor(body, hashSeed(seed, 'brain', i)));

  const tr = { gen: 0, history: [], best: { brain: population[0], score: 0 }, population, generation, prove };

  // Every brain lives the same episodes (fresh arenas each generation): at least 3 in all, spread over
  // the chosen grounds, so one lucky arena does not decide who survives.
  const runs = [], record = new WeakMap(); // brain -> its scores over every generation it has lived
  for (let gi = 0; gi < gs.length; gi++) for (let e = 0; e < Math.ceil(EPISODES / gs.length); e++) runs.push([gi, e]);
  async function generation() {
    const pop = tr.population, n = pop.length, fit = new Float64Array(n), sc = new Float64Array(n);
    for (const [gi, e] of runs) {
      const world = createWorld(gs[gi], request, hashSeed(seed, 'gen', tr.gen, gi, e));
      const agents = pop.map((b) => createAgent(body, b, world));
      for (let s = 0; s < STEPS; s++) step(world, agents);
      for (let i = 0; i < n; i++) { fit[i] += raw(request, agents[i].tally); sc[i] += score(request, agents[i].tally); }
      await tick();
    }
    // Elites survive and are tested again every generation; ranking on their running average (shrunk toward
    // the population mean for newcomers) keeps one lucky generation from crowning a weak brain.
    let mean = 0, meanFit = 0;
    for (let i = 0; i < n; i++) { mean += sc[i] / runs.length; meanFit += fit[i] / runs.length; }
    mean /= n; meanFit /= n;
    const rank = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const r = record.get(pop[i]) || { fit: 0, sc: 0, n: 0 };
      r.fit += fit[i] / runs.length; r.sc += sc[i] / runs.length; r.n++;
      record.set(pop[i], r);
      rank[i] = (r.fit + meanFit) / (r.n + 1);
    }
    const order = [...pop.keys()].sort((a, b) => rank[b] - rank[a]);
    // The reported score is the champion on fixed home rooms, not its average over the lucky rooms that crowned
    // it: otherwise "on its own grounds" reads far above "somewhere new" and looks like overfitting when it isn't.
    const entry = { gen: tr.gen, best: home(pop[order[0]]), mean };
    tr.history.push(entry);
    tr.best = { brain: pop[order[0]], score: entry.best };
    const next = order.slice(0, Math.min(ELITE, n)).map((i) => pop[i]);
    while (next.length < n) {
      let w = Math.floor(R() * n);
      for (let k = 1; k < TOURNAMENT; k++) { const c = Math.floor(R() * n); if (rank[c] > rank[w]) w = c; }
      next.push(mutate(pop[w], R, MUTATION));
    }
    tr.population = next;
    tr.gen++;
    return entry;
  }

  // The same HOME rooms of the chosen grounds every generation, so the curve measures the brain, not the luck of the draw.
  const homes = new WeakMap();
  function home(b) {
    if (!homes.has(b)) {
      let t = 0;
      for (let k = 0; k < HOME; k++) t += evaluate(b, body, request, gs[k % gs.length], hashSeed(seed, 'home', k)).score;
      homes.set(b, t / HOME);
    }
    return homes.get(b);
  }

  // The best brain on n fresh seeds of the job site: the held-out test.
  function prove(n = 3) {
    const tallies = [];
    let total = 0;
    for (let i = 0; i < n; i++) {
      const r = evaluate(tr.best.brain, body, request, request.site, hashSeed(request.seed, 'prove', i));
      total += r.score; tallies.push(r.tally);
    }
    return { score: total / n, tallies };
  }
  return tr;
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
// the best ELITE live on unchanged, the rest are mutated tournament winners. Points play no part here.
export async function practise({ pop, body, request, grounds, likes, seed, gen, rounds = ROUNDS, onRound }) {
  const gate = pacer(), R = rng(hashSeed(seed, 'select'));
  for (let r = 0; r < rounds; r++) {
    const seeds = Array.from({ length: ROOMS }, (_, k) => hashSeed(seed, gen, k)), n = pop.length;
    const rank = new Float64Array(n);
    for (const room of await rooms(pop, body, request, grounds, seeds, gate)) room.forEach((t, i) => {
      const c = counts(request, t);
      for (const id in c) rank[i] += (c[id] * (likes[id] || 0)) / ROOMS;
    });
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

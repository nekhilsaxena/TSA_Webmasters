// One creature's schooling: watch three, pick one, practise what the picks taught, see if it is ready. Pure: runs in Node and the page.
import { rng, hashSeed } from './rng.js';
import { brainFor, mutate, resize, toJSON, fromJSON } from './brain.js';
import { inputCount, memoryCells } from './parts.js';
import { GROUNDS } from './jobs.js';
import { points, isPass } from './points.js';
import { counts, fit, likes as likesOf, says as saysOf, trio, complaint as complain, idsFor } from './taste.js';
import { live, practise, evaluate, SIZE, POOL, ELITE, MUTATION } from './evolve.js';

const KEEP = 8, HOME = 3, CHECK = 4;
const taste = (lk, c) => Object.keys(c).reduce((s, id) => s + c[id] * (lk[id] || 0), 0);
const num = (x) => x && typeof x === 'object' && Object.values(x).every(Number.isFinite);
const sound = (p) => p && Array.isArray(p.xs) && p.xs.length === 3 && p.xs.every(num) && [0, 1, 2].includes(p.c);

export function createSchool({ body, request, grounds, saved = {}, run = { live, practise } }) {
  const gs = grounds && grounds.length ? grounds : [request.site], R = rng(hashSeed(request.seed, 'school'));
  const ids = idsFor(request, gs), picks = (Array.isArray(saved.picks) ? saved.picks : []).filter(sound).map(({ xs, c }) => ({ xs, c }));
  const seed = (purpose, room = 0) => hashSeed(request.seed, purpose, picks.length, room);
  const load = (o) => {                                       // a saved brain, resized if the body changed; null if it is junk
    try {
      const b = o && (ArrayBuffer.isView(o.w1) ? o : fromJSON(o));
      return b && (b.nIn === inputCount(body) && b.nMem === memoryCells(body) && b.nHid === body.neurons ? b : resize(b, body, R));
    } catch { return null; }
  };
  let u = fit(picks, ids), lk = likesOf(u), gen = Number.isFinite(saved.gen) ? saved.gen : 0, busy = false, watching = null, shown = null, pool = [];
  let best = load(saved.brain);
  const elite = (Array.isArray(saved.elite) ? saved.elite : []).map(load).filter(Boolean).slice(0, KEEP), base = elite.length ? elite : best ? [best] : [];
  const size = picks.length ? SIZE : SIZE * POOL;
  let pop = base.slice();
  while (pop.length < size) pop.push(base.length ? mutate(base[pop.length % base.length], R, MUTATION) : brainFor(body, hashSeed(request.seed, 'brain', pop.length)));

  const home = (b = best) => {                                // points over three home rooms, the same rooms every time
    if (!b) return null;
    let t = 0;
    for (let k = 0; k < HOME; k++) t += points(request, evaluate(b, body, request, gs[k % gs.length], seed('home', k)).tally);
    return t / HOME;
  };
  const seen = () => {
    if (!watching) watching = (async () => {
      const s = seed('watch'), g = gs[0], [tl] = await run.live({ pop, body, request, grounds: gs, seeds: [s] });
      const cs = tl.map((t) => counts(request, t)), three = trio(cs, cs.map((c) => taste(lk, c)));
      pool = cs;
      shown = { ground: typeof g === 'string' ? GROUNDS[g] : g, seed: s, brains: three.map((i) => pop[i]), tallies: three.map((i) => tl[i]), xs: three.map((i) => cs[i]) };
      return shown;
    })().catch((e) => { watching = null; throw e; });
    return watching;
  };

  return {
    watch: seen,
    pick(i) {
      if (!shown || busy || !Number.isInteger(i) || i < 0 || i > 2) return false;
      picks.push({ xs: shown.xs.map((c) => Object.fromEntries(Object.entries(c).filter(([, v]) => v))), c: i });
      u = fit(picks, ids); lk = likesOf(u);
      if (pop.length > SIZE) pop = pool.map((c, k) => k).sort((a, b) => taste(lk, pool[b]) - taste(lk, pool[a]) || a - b).slice(0, SIZE).map((k) => pop[k]);
      shown = watching = null;
      return true;
    },
    async practise(onRound) {
      if (busy) throw new Error('already practising');
      busy = true;
      try {
        const was = best || pop[0], before = home(was);
        const r = await run.practise({ pop, body, request, grounds: gs, likes: lk, seed: seed('gen'), gen, onRound });
        const top = r.pop.slice(0, ELITE), rooms = await run.live({ pop: top, body, request, grounds: gs, seeds: Array.from({ length: CHECK }, (_, k) => seed('check', k)) });
        const rank = top.map((_, i) => rooms.reduce((s, room) => s + taste(lk, counts(request, room[i])), 0)), w = rank.indexOf(Math.max(...rank));
        const ready = await run.live({ pop: [top[w]], body, request, grounds: gs, seeds: Array.from({ length: HOME }, (_, k) => seed('ready', k)) });
        pop = [top[w], ...r.pop.filter((b) => b !== top[w])]; gen = r.gen; best = pop[0]; shown = watching = null;
        return { before, after: home(best), ready: isPass(request, ready.reduce((s, room) => s + points(request, room[0]), 0) / HOME) };
      } finally { busy = false; }
    },
    says: () => saysOf(u),
    complaint: () => complain(request, saysOf(u)),
    get picks() { return picks.length; },
    get best() { return best; },
    home,
    save: () => ({ brain: best ? toJSON(best) : null, elite: picks.length ? pop.slice(0, KEEP).map(toJSON) : [], picks: picks.map(({ xs, c }) => ({ xs, c })), gen }),
  };
}

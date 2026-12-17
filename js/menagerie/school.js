// One creature's schooling: watch three, pick one, practise what the picks taught, see if it is ready. Pure: runs in Node and the page.
import { rng, hashSeed } from './rng.js';
import { brainFor, mutate, resize, toJSON, fromJSON } from './brain.js';
import { inputCount, memoryCells } from './parts.js';
import { GROUNDS } from './jobs.js';
import { points, score, isPass } from './points.js';
import { counts, fit, likes as likesOf, says as saysOf, trio, complaint as complain, idsFor } from './taste.js';
import { live, practise, evaluate, SIZE, POOL, ELITE, MUTATION } from './evolve.js';

const KEEP = 8, HOME = 3, CHECK = 4;
const taste = (lk, c) => Object.keys(c).reduce((s, id) => s + c[id] * (lk[id] || 0), 0);
const num = (x) => x && typeof x === 'object' && Object.values(x).every(Number.isFinite);
const sound = (p) => p && Array.isArray(p.xs) && p.xs.length === 3 && p.xs.every(num) && [0, 1, 2].includes(p.c);

export function createSchool({ body, request, grounds, saved: kept, run = { live, practise } }) {
  const saved = kept || {}, gs = grounds && grounds.length ? grounds : [request.site], R = rng(hashSeed(request.seed, 'school'));
  const ids = idsFor(request, gs), picks = (Array.isArray(saved.picks) ? saved.picks : []).filter(sound).map(({ xs, c }) => ({ xs, c }));
  const seed = (purpose, room = 0) => hashSeed(request.seed, purpose, picks.length, room);
  const load = (o) => {                                       // a saved brain, resized if the body changed; null if it is junk
    try {
      const b = o && (ArrayBuffer.isView(o.w1) ? o : fromJSON(o));
      return b && (b.nIn === inputCount(body) && b.nMem === memoryCells(body) && b.nHid === body.neurons ? b : resize(b, body, R));
    } catch { return null; }
  };
  let u = fit(picks, ids), lk = likesOf(u), gen = Number.isFinite(saved.gen) ? saved.gen : 0, now = Number.isFinite(saved.now) ? saved.now : null, busy = false, watching = null, shown = null, pool = [], epoch = 0, running = null;  // epoch: raised by pick and practise, so an older watch knows it is stale
  let best = load(saved.brain);
  const elite = (Array.isArray(saved.elite) ? saved.elite : []).map(load).filter(Boolean).slice(0, KEEP), base = elite.length ? elite : best ? [best] : [];
  const size = picks.length ? SIZE : SIZE * POOL;
  let pop = base.slice();
  while (pop.length < size) pop.push(base.length ? mutate(base[pop.length % base.length], R, MUTATION) : brainFor(body, hashSeed(request.seed, 'brain', pop.length)));

  // The three home rooms, the same every time: the average of f over their tallies (points, or the gallery's score)
  const home = (b = best, f = points) => {
    if (!b) return null;
    let t = 0;
    for (let k = 0; k < HOME; k++) t += f(request, evaluate(b, body, request, gs[k % gs.length], seed('home', k)).tally);
    return t / HOME;
  };
  const seen = () => {
    if (busy) return running.then(seen, seen);                // wait for the practice, then show the new creatures
    if (!watching) {
      const e = epoch, g0 = gs[picks.length % gs.length], g = typeof g0 === 'string' ? GROUNDS[g0] : g0;
      const me = (async () => {
        const s = seed('watch'), [tl] = await run.live({ pop, body, request, grounds: [g], seeds: [s] });
        if (e !== epoch) return seen();                       // a pick or a practice came first: these creatures are gone
        const cs = tl.map((t) => counts(request, t)), three = trio(cs, cs.map((c) => taste(lk, c)));
        pool = cs;
        shown = { ground: g, seed: s, brains: three.map((i) => pop[i]), tallies: three.map((i) => tl[i]), xs: three.map((i) => cs[i]) };
        return shown;
      })().catch((err) => { if (watching === me) watching = null; throw err; });
      watching = me;
    }
    return watching;
  };

  return {
    watch: seen,
    pick(i) {
      if (!shown || busy || !Number.isInteger(i) || i < 0 || i > 2) return false;
      picks.push({ xs: shown.xs.map((c) => Object.fromEntries(Object.entries(c).filter(([, v]) => v))), c: i });
      u = fit(picks, ids); lk = likesOf(u);
      if (pop.length > SIZE) pop = pool.map((c, k) => k).sort((a, b) => taste(lk, pool[b]) - taste(lk, pool[a]) || a - b).slice(0, SIZE).map((k) => pop[k]);
      shown = watching = null; epoch++;
      return true;
    },
    async practise(onRound) {
      if (busy) throw new Error('already practising');
      if (!picks.length) throw new Error('Pick a creature before they practise');
      busy = true; epoch++; shown = watching = null;
      return (running = (async () => {
        try {
          const was = best || pop[0];
          const r = await run.practise({ pop, body, request, grounds: gs, likes: lk, seed: seed('gen'), gen, onRound });
          const top = r.pop.slice(0, ELITE), rooms = await run.live({ pop: top, body, request, grounds: gs, seeds: Array.from({ length: CHECK }, (_, k) => seed('check', k)) });
          const rank = top.map((_, i) => rooms.reduce((s, room) => s + taste(lk, counts(request, room[i])), 0)), w = rank.indexOf(Math.max(...rank));
          // "Now" is the average over the rooms that decide "ready", so the two always agree; "Before" is the last "Now"
          // shown, or (first practice, or a save from before this) the creature as it was, in those same rooms
          const ready = await run.live({ pop: [top[w], was], body, request, grounds: gs, seeds: Array.from({ length: HOME }, (_, k) => seed('ready', k)) });
          const avg = (i) => ready.reduce((s, room) => s + points(request, room[i]), 0) / HOME, before = now ?? avg(1);
          pop = [top[w], ...r.pop.filter((b) => b !== top[w])]; gen = r.gen; best = pop[0]; now = avg(0);
          return { before, after: now, ready: isPass(request, now) };
        } finally { busy = false; epoch++; }
      })());
    },
    says: () => saysOf(u),
    complaint: () => complain(request, saysOf(u)),
    get picks() { return picks.length; },
    get best() { return best; },
    home,
    homeScore: () => home(best, score),
    save: () => ({ brain: best ? toJSON(best) : null, elite: picks.length ? pop.slice(0, KEEP).map(toJSON) : [], picks: picks.map(({ xs, c }) => ({ xs, c })), gen, now }),
  };
}

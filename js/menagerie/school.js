// watch three, pick one and let it practice
import { rng, hashSeed } from './rng.js';
import { brainFor, mutate, resize, toJSON, fromJSON } from './brain.js';
import { inputCount, memoryCells } from './parts.js';
import { GROUNDS } from './jobs.js';
import { points, score, isPass } from './points.js';
import { counts, fit, likes as likesOf, says as saysOf, trio, complaint as complain, idsFor } from './taste.js';
import { live, practise, evaluate, SIZE, POOL, ELITE, MUTATION, COPY } from './evolve.js';

const KEEP = 8, HOME = 3, CHECK = 4, LESSONS = 12, SHOW = { rate: 0.1, scale: 0.6 }, VARY = 4;
const taste = (lk, c) => Object.keys(c).reduce((s, id) => s + c[id] * (lk[id] || 0), 0);
const num = (x) => x && typeof x === 'object' && Object.values(x).every(Number.isFinite);
const sound = (p) => p && Array.isArray(p.xs) && p.xs.length === 3 && p.xs.every(num) && [0, 1, 2].includes(p.c);
const list = (a) => Array.isArray(a) || ArrayBuffer.isView(a);
const r2 = (v) => Math.round(v * 100) / 100;
// save the lesson as plain arrays
const lessonOf = (l, nIn, nMem, thin) => {
  if (!l || typeof l !== 'object') return null;
  const id = (v) => (typeof v === 'string' ? v : null), yes = id(l.yes), no = id(l.no);
  const fits = (s) => s && list(s.x) && s.x.length === nIn && (s.mem == null ? 0 : list(s.mem) ? s.mem.length : -1) === nMem
    && [...s.x, ...(s.mem || [])].every(Number.isFinite) && list(s.y) && s.y.length === 3 && [...s.y].every((v) => v === null || Number.isFinite(v));
  const steps = (Array.isArray(l.steps) ? l.steps : []).filter((s, k) => !(thin && k % 2) && fits(s))
    .map((s) => ({ x: Array.from(s.x, r2), mem: Array.from(s.mem || [], r2), y: Array.from(s.y, (v) => (v === null ? null : r2(v))) }));
  return yes || no || steps.length ? { yes, no, steps } : null;
};

export function createSchool({ body, request, grounds, saved: kept, run = { live, practise } }) {
  const saved = kept || {}, gs = grounds && grounds.length ? grounds : [request.site], R = rng(hashSeed(request.seed, 'school'));
  const ids = idsFor(request, gs), picks = (Array.isArray(saved.picks) ? saved.picks : []).filter(sound).map(({ xs, c }) => ({ xs, c }));
  const keep = (ls, thin) => (Array.isArray(ls) ? ls : []).map((l) => lessonOf(l, inputCount(body), memoryCells(body), thin)).filter(Boolean);
  let lessons = keep(saved.lessons, false).slice(-LESSONS);  // keep the winner's lessons in the order they happened
  const seed = (purpose, room = 0) => hashSeed(request.seed, purpose, picks.length, room);
  const load = (o) => {                                       // resize the saved brain to fit the current body
    try {
      const b = o && (ArrayBuffer.isView(o.w1) ? o : fromJSON(o));
      return b && (b.nIn === inputCount(body) && b.nMem === memoryCells(body) && b.nHid === body.neurons ? b : resize(b, body, R));
    } catch { return null; }
  };
  let u = fit(picks, ids, lessons), lk = likesOf(u), gen = Number.isFinite(saved.gen) ? saved.gen : 0, now = Number.isFinite(saved.now) ? saved.now : null, busy = false, watching = null, shown = null, pool = [], epoch = 0, running = null;  // bump the round number so old results can't sneak back in
  let best = load(saved.brain);
  const elite = (Array.isArray(saved.elite) ? saved.elite : []).map(load).filter(Boolean).slice(0, KEEP), base = elite.length ? elite : best ? [best] : [];
  const size = picks.length ? SIZE : SIZE * POOL;
  let pop = base.slice();
  while (pop.length < size) pop.push(base.length ? mutate(base[pop.length % base.length], R, MUTATION) : brainFor(body, hashSeed(request.seed, 'brain', pop.length)));

  // average over the same three home rooms every time
  const home = (b = best, f = points) => {
    if (!b) return null;
    let t = 0;
    for (let k = 0; k < HOME; k++) t += f(request, evaluate(b, body, request, gs[k % gs.length], seed('home', k)).tally);
    return t / HOME;
  };
  const seen = () => {
    if (busy) return running.then(seen, seen);                // finish practice before showing the new group
    if (!watching) {
      const e = epoch, g0 = gs[picks.length % gs.length], g = typeof g0 === 'string' ? GROUNDS[g0] : g0;
      // try the best brain and two variations after round one
      const Q = rng(seed('show')), more = picks.length && best ? [best, mutate(best, Q, SHOW), mutate(best, Q, SHOW)] : [];
      const me = (async () => {
        // A variation holds up if, in a few unseen rooms, it does no less of anything the picks said yes to and no more of
        // anything they said no to. Picking one that does not still teaches what you like, but practice goes on from the best.
        let holds = null;
        if (more.length) {
          const rooms = await run.live({ pop: more, body, request, grounds: gs, seeds: Array.from({ length: VARY }, (_, k) => seed('vary', k)) });
          const said = saysOf(u), tot = (i, id) => rooms.reduce((t, room) => t + (counts(request, room[i])[id] || 0), 0);
          holds = more.map((_, i) => !i || Object.keys(said).every((id) => (said[id] === 'yes' ? tot(i, id) >= tot(0, id) - 1e-9 : said[id] === 'no' ? tot(i, id) <= tot(0, id) + 1e-9 : true)));
        }
        const all = [...pop, ...more], s = seed('watch'), [tl] = await run.live({ pop: all, body, request, grounds: [g], seeds: [s] });
        if (e !== epoch) return seen();                       // discard these if we've already moved on
        const cs = tl.map((t) => counts(request, t)), n = pop.length;
        const three = more.length ? [n, n + 1, n + 2] : trio(cs.slice(0, n), cs.slice(0, n).map((c) => taste(lk, c)));
        if (more.length) for (let k = 2; k > 0; k--) { const j = Math.floor(Q() * (k + 1)); [three[k], three[j]] = [three[j], three[k]]; }
        pool = cs.slice(0, n);
        shown = { ground: g, seed: s, brains: three.map((i) => all[i]), tallies: three.map((i) => tl[i]), xs: three.map((i) => cs[i]), holds: holds && three.map((i) => holds[i - n]) };
        return shown;
      })().catch((err) => { if (watching === me) watching = null; throw err; });
      watching = me;
    }
    return watching;
  };

  return {
    watch: seen,
    // remember the brains, scores and lessons the player saw
    pick(i, saw) {
      if (!shown || busy || !Number.isInteger(i) || i < 0 || i > 2) return false;
      const xs = saw && Array.isArray(saw.tallies) && saw.tallies.length === 3 ? saw.tallies.map((t) => counts(request, t)) : shown.xs;
      const me = shown.holds && !shown.holds[i] ? best : (saw && saw.brains && saw.brains[i]) || shown.brains[i]; // a variation that lost what was taught is not kept
      picks.push({ xs: xs.map((c) => Object.fromEntries(Object.entries(c).filter(([, v]) => v))), c: i });
      lessons = [...lessons, ...keep(saw && saw.lessons && saw.lessons[i], true)].slice(-LESSONS);
      u = fit(picks, ids, lessons); lk = likesOf(u);
      // start half the group from the creature you picked
      const P = rng(seed('group')), half = SIZE / 2, rest = pop.map((_, k) => k).filter((k) => pop[k] !== me)
        .sort((a, b) => taste(lk, pool[b]) - taste(lk, pool[a]) || a - b).slice(0, half).map((k) => pop[k]);
      pop = [me, ...Array.from({ length: half - 1 }, () => mutate(me, P, MUTATION)), ...rest];
      best = me; shown = watching = null; epoch++;
      return true;
    },
    async practise(onRound) {
      if (busy) throw new Error('already practising');
      if (!picks.length) throw new Error('Pick a creature before they practise');
      busy = true; epoch++; shown = watching = null;
      return (running = (async () => {
        try {
          const was = best || pop[0];
          const r = await run.practise({ pop, body, request, grounds: gs, likes: lk, seed: seed('gen'), gen, lessons, copyWeight: request.job === 'messenger' ? 0 : COPY, onRound }); // a messenger's steps cannot show its memory
          const top = [...r.pop.slice(0, ELITE), was], rooms = await run.live({ pop: top, body, request, grounds: gs, seeds: Array.from({ length: CHECK }, (_, k) => seed('check', k)) });
          // The creature as it was is checked with the new best, so a practice that went backwards keeps it
          const rank = top.map((_, i) => rooms.reduce((s, room) => s + taste(lk, counts(request, room[i])), 0)), w = rank.indexOf(Math.max(...rank));
          // average over the rooms that decide readiness
          const ready = await run.live({ pop: [top[w], was], body, request, grounds: gs, seeds: Array.from({ length: HOME }, (_, k) => seed('ready', k)) });
          const avg = (i) => ready.reduce((s, room) => s + points(request, room[i]), 0) / HOME, before = now ?? avg(1);
          pop = [top[w], ...r.pop.filter((b) => b !== top[w])].slice(0, r.pop.length); gen = r.gen; best = pop[0]; now = avg(0);
          return { before, after: now, ready: isPass(request, now) };
        } finally { busy = false; epoch++; }
      })());
    },
    says: () => saysOf(u),
    complaint: () => complain(request, saysOf(u)),
    get picks() { return picks.length; },
    get lessons() { return lessons.length; },
    get best() { return best; },
    home,
    homeScore: () => home(best, score),
    save: () => ({ brain: best ? toJSON(best) : null, elite: picks.length ? pop.slice(0, KEEP).map(toJSON) : [], picks: picks.map(({ xs, c }) => ({ xs, c })), lessons: lessons.slice(), gen, now }),
  };
}

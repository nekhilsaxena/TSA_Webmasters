// run node tools/menagerie-check.mjs to check how creatures learn and play
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..', 'js', 'menagerie');
const load = (f) => import(pathToFileURL(join(root, f)).href);
const { rng, hashSeed } = await load('rng.js');
const P = await load('parts.js');
const B = await load('brain.js');
const W = await load('world.js');
const J = await load('jobs.js');
const E = await load('evolve.js');
const S = await load('points.js');
const store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), clear: () => store.clear() };
const St = await load('store.js');

const fmt = (x) => x.toFixed(2);
const avg = (a) => a.reduce((s, x) => s + x, 0) / a.length;
let checks = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); checks++; };

// check the random sequence
ok(rng(5)() === rng(5)() && rng(5)() !== rng(6)(), 'rng is seeded');
ok(hashSeed('a', 1) === hashSeed('a', 1) && hashSeed('a', 1) !== hashSeed('a', 2), 'hashSeed is stable');

// check the body parts
const body = { senses: ['nose', 'eyes'], neurons: 6, move: 'legs' };
const full = { senses: ['nose', 'eyes', 'whiskers', 'antennae', 'memory'], neurons: 8, move: 'fins' };
ok(P.inputCount(body) === 23 && P.inputCount(full) === 32, 'input counts');
ok(P.inputLabels(full).length === P.inputCount(full) + 3, 'one label per first-layer row (memory last)');
ok(P.energyCost({ senses: ['nose', 'eyes'], neurons: 4, move: 'legs' }) === 2.2, 'energy: 1 + parts + neurons');
ok(!P.unlocked(2).includes('memory') && P.unlocked(3).includes('memory') && P.unlocked(6).includes('antennae'), 'unlocks');
for (const id in P.PARTS) ok(P.PARTS[id].teach.split(' ').length <= 25, `teach is one short sentence: ${id}`);

// try saving, cutting, muting and resizing a brain
const b = B.brainFor(full, 42), st = B.newState(b), inp = new Float32Array(b.nIn).map((_, i) => Math.sin(i));
b.cut1[5] = 1; b.off[2] = 1;
const out1 = Array.from(B.think(b, inp, st));
const b2 = B.fromJSON(JSON.parse(JSON.stringify(B.toJSON(b)))), out2 = Array.from(B.think(b2, inp, B.newState(b2)));
ok(out1.every((v, i) => Math.abs(v - out2[i]) < 0.02), 'toJSON/fromJSON keeps behavior');
ok(b2.cut1[5] === 1 && b2.off[2] === 1 && b2.q.length === 5 && b2.nMem === 3, 'round trip keeps cuts, silenced neurons, query, memory');
ok(st.act.hid[2] === 0, 'a silenced neuron stays dark');
const before = B.think(b, inp, B.newState(b))[0]; b.cut2[0] = 1;
ok(B.think(b, inp, B.newState(b))[0] !== before, 'cutting a connection changes the output');
ok(B.mutate(b, rng(1)).cut2[0] === 1, 'cut connections stay cut through mutation');
const small = B.brainFor(body, 7), grown = B.resize(small, { ...body, senses: ['nose', 'eyes', 'whiskers'], neurons: 8 }, rng(2));
ok(grown.nIn === 25 && grown.nHid === 8 && grown.w1[3 * 8 + 1] === small.w1[3 * 6 + 1], 'resize keeps the weights that still fit');

// check what the sensors actually pick up
const req0 = { seed: 1, job: 'forage', good: ['redberry'], bad: ['blueberry'], site: J.GROUNDS.orchard, target: 0.5 };
const world = W.createWorld(J.GROUNDS.orchard, req0, 9), agent = W.createAgent(body, B.brainFor(body, 1), world);
const food = world.objects[0];
Object.assign(agent, { x: food.x - 1.2, y: food.y, heading: 0 });
P.sense(agent, world, agent.brain);
ok(agent.inputs[1] > 0.99 && Math.abs(agent.inputs[0]) < 0.01, 'the nose points at the nearest food');
ok(agent.inputs[3 + 8] > 0.8 && Math.abs(agent.inputs[3 + 9] - food.feat[0]) < 1e-6, 'the middle eye ray sees the food straight ahead, in its color');
for (let i = 0; i < W.STEPS; i++) W.step(world, [agent]);
ok(Math.abs(world.t - 20) < 1e-6 && agent.tally.energy > 0, 'an episode lasts 20 s and costs energy');

// make sure every job gives whole points
const T = (o) => ({ eaten: {}, flags: 0, thorns: 0, cells: 0, open: 100, right: 0, wrong: 0, total: 4, rounds: 3, ...o });
const eat = { job: 'forage', good: ['greenberry'], bad: ['thistle'], need: 3, site: { thorns: 0 } };
ok(S.points(eat, T({ eaten: { greenberry: 5, thistle: 2, goldseed: 1 } })) === 0, 'forage points: +1, -2, -1');
ok(S.points(eat, T({ eaten: { greenberry: 3 }, thorns: 1 })) === 2, 'a thorn costs a point');
ok(S.points({ job: 'courier' }, T({ flags: 3, thorns: 1 })) === 2, 'courier points');
ok(S.points({ job: 'survey' }, T({ cells: 37 })) === 7, 'a point for every twentieth of the floor');
ok(S.points({ job: 'messenger' }, T({ right: 2, wrong: 1 })) === 1, 'messenger points');
ok(S.isPass(eat, 3) && !S.isPass(eat, 2.9), 'a pass is the needed points');
ok(S.needOf({ job: 'forage', target: 0.5 }) === 3 && S.needOf({ job: 'courier', target: 0.5, flags: 4 }) === 2, 'old saves get a need');
ok(S.pointsText(1) === '1 point' && S.pointsText(-3) === '-3 points' && S.pointsText(8 / 3) === '2.7 points', 'points in words');
ok(S.goalText(eat) === 'Eat green berries (+1). Never thistles (-2). Needs 3 points.', 'the goal in words');
ok(JSON.stringify(S.gains(S.lines(eat, T({ eaten: { greenberry: 1 } })), S.lines(eat, T({ eaten: { greenberry: 1, thistle: 1 } })))) === '[{"id":"thistle","value":-2}]', 'gains');

ok(S.report(eat, T({ eaten: { greenberry: 1 } })).startsWith('It ate 1 green berry.'), 'report with one good bite');
ok(/1 thistle/.test(S.report(eat, T({ eaten: { greenberry: 3, thistle: 1 } }))), 'report with one bad bite');
{ // older saves might be missing good, bad, site or need
  const old = { job: 'forage', target: 0.5 }, t = T({ eaten: { greenberry: 2, thistle: 1 } }), all = [S.report(old, t), S.goalText(old), String(S.points(old, t)), JSON.stringify(S.lines(old, t)), String(S.score(old, t))];
  ok(!all.some((x) => /undefined|NaN/.test(x)), 'old forage request: nothing throws or prints undefined');
  for (const job of ['courier', 'survey', 'messenger']) for (const tl of [T({ flags: 4, cells: 80, right: 3 }), T({ flags: 1, cells: 5, right: 1, wrong: 2, thorns: 3 }), T()])
    ok(!/undefined|NaN/.test(S.report({ job, target: 0.5, flags: 4 }, tl)), `${job} report is clean`);
}

// see if the picks changed its preferences
const Ta = await load('taste.js');
{
  const g = 'greenberry', t = 'thistle', ids = [g, t];
  const A = { [g]: 3 }, B2 = { [g]: 5, [t]: 4 }, C2 = { [g]: 1 };
  const heard = (picks, i = ids) => Ta.says(Ta.fit(picks, i));
  ok(heard([])[g] === 'not sure' && heard([])[t] === 'not sure', 'no picks, no opinion');
  const careful = [{ xs: [A, B2, C2], c: 0 }, { xs: [{ [g]: 2, [t]: 1 }, { [g]: 4 }, { [g]: 1, [t]: 3 }], c: 1 }, { xs: [{ [g]: 5 }, { [g]: 4, [t]: 3 }, { [t]: 2 }], c: 0 }];
  ok(heard(careful)[g] === 'yes' && heard(careful)[t] === 'no', 'careful picks teach the letter');
  const slip = [...careful, { xs: [{ [g]: 4 }, { [g]: 1, [t]: 5 }, { [g]: 3 }], c: 1 }];
  ok(heard(slip)[g] === 'yes' && heard(slip)[t] === 'no', 'one slip does not undo them');
  const odd = [{ xs: [A, B2, C2], c: 1 }, { xs: [{ [g]: 2, [t]: 1 }, { [g]: 4 }, { [g]: 1, [t]: 3 }], c: 2 }, { xs: [{ [g]: 1 }, { [g]: 2, [t]: 4 }, { [t]: 1 }], c: 1 }];
  ok(heard(odd)[t] === 'yes' && /thinks thistles are fine/.test(Ta.complaint(eat, heard(odd))), 'picking thistle eaters teaches thistles, and it says so');
  for (const xs of [[{}, {}, {}], [A, A, A]]) ok(heard([{ xs, c: 1 }])[g] === 'not sure', 'creatures that did nothing, or the same, teach nothing');
  ok(new Set(Ta.trio([{}, {}, {}, {}], [0, 0, 0, 0])).size === 3, 'always three different creatures');
  ok(Ta.trio([{ [g]: 2, [t]: 2 }, { [g]: 3 }, { [g]: 5, [t]: 4 }, { [g]: 1 }], [4, 3, 2, 1]).join() === '1,2,0', 'single-minded, biggest eater, next best');
  ok(Ta.complaint(eat, heard(careful)) === null && Ta.blame(eat, [T({ eaten: { thistle: 4 } })], heard(odd)) === 'It ate 4 thistles. Your picks taught it that thistles were fine.', 'blame');
  // check the names and wording for one or several items

  const reqs = [eat, { job: 'forage', good: ['greenberry', 'goldseed'], bad: [], site: J.GROUNDS.glasshouse }, { job: 'forage' }, { job: 'courier', flags: 4 }, { job: 'survey' }, { job: 'messenger' }];
  const tls = [T({ eaten: { thistle: 1, greenberry: 2 }, thorns: 1, flags: 1, near: 1, cells: 50, right: 1, wrong: 1 }), T({ eaten: { thistle: 4 }, thorns: 3, flags: 0, cells: 5, wrong: 3 }), T()];
  for (const r of reqs) {
    const i = Ta.idsFor(r, ['glasshouse']);
    ok(Array.isArray(i) && new Set(i).size === i.length, `ids for ${r.job}`);
    for (const tl of tls) ok(Object.values(Ta.counts(r, tl)).every(Number.isFinite), `counts for ${r.job}`);
    for (const v of ['yes', 'no', 'not sure']) {
      const s = Object.fromEntries(i.map((id) => [id, v]));
      for (const x of [Ta.complaint(r, s), Ta.blame(r, [tls[0], tls[1]], s), Ta.blame(r, [tls[1]], s)]) ok(x === null || (typeof x === 'string' && !/undefined|NaN/.test(x)), `sentence for ${r.job} ${v}`);
    }
  }
  ok(Ta.blame(eat, [T({ eaten: { thistle: 1 } })], { thistle: 'no' }) === null && /never showed it that thistles were bad/.test(Ta.blame(eat, [T({ eaten: { thistle: 2 } })], { thistle: 'not sure' })), 'blame needs twice, and not a no');
  ok(Ta.complaint({ job: 'courier', flags: 4 }, { flags: 'no' }) && Ta.complaint({ job: 'messenger' }, { wrong: 'yes' }), 'other jobs complain too');
  const was = Ta.fit(careful, ids);
  ok(Math.abs(was[g] - 1.4867726734142908) < 1e-12 && Math.abs(was[t] + 1.6566834271384319) < 1e-12 && JSON.stringify(Ta.fit(careful, ids, [])) === JSON.stringify(was), 'picks alone fit as before');
  const nu = Ta.fit([], ids, [{ yes: g, no: t }]);
  ok(nu[g] > nu[t] && Ta.fit([], ids, [{ yes: null, no: t }])[t] < 0 && JSON.stringify(Ta.fit([], ids, [{ yes: null, no: null }])) === JSON.stringify(Ta.fit([], ids)), 'a nudge is a choice of this over that');
  const mixed = Ta.fit(careful, ids, [{ yes: t, no: g }]);
  ok(Ta.says(mixed)[g] === 'yes' && Ta.says(mixed)[t] === 'no', 'one bad nudge does not spoil careful picks');
}

// watch three, pick one and practice till it's ready
const Sc = await load('school.js');
{
  const tiny = { ...J.GROUNDS.glasshouse, size: [16, 11], foods: { greenberry: 8, thistle: 6 }, walls: 0, thorns: 0 };
  const job1 = { ...eat, seed: 5, site: tiny };
  const school = (saved) => Sc.createSchool({ body, request: job1, grounds: [tiny], saved });
  const s1 = school();
  ok(s1.pick(0) === false, 'no pick before watching');
  const w1 = await s1.watch(), w1b = await s1.watch();
  ok(w1.brains.length === 3 && w1.seed === w1b.seed && w1.brains[0] === w1b.brains[0], 'watch again shows the same three');
  ok(s1.pick(0) === true && s1.pick(1) === false && s1.picks === 1, 'a second press is ignored');
  const going = s1.practise(); ok(s1.pick(0) === false, 'no pick while they practise'); const r1 = await going;
  ok(Number.isFinite(r1.before) && Number.isFinite(r1.after) && s1.best, 'practice reports before and after');
  const s2 = school(JSON.parse(JSON.stringify(s1.save()))); await s2.watch();
  ok(s2.picks === 1 && s2.best && JSON.stringify(s2.says()) === JSON.stringify(s1.says()), 'a saved school comes back with what it was taught');
  ok(JSON.stringify(s1.save()).length < 150000, 'a save stays small');
  const s3 = Sc.createSchool({ body, request: job1, grounds: [tiny], run: E });
  let lastAfter = null, agree = true;
  for (let i = 0; i < 4; i++) {
    const w = await s3.watch(), p = w.tallies.map((x) => S.points(job1, x)); s3.pick(p.indexOf(Math.max(...p)));
    const r = await s3.practise();
    agree = agree && (lastAfter === null || r.before === lastAfter) && r.ready === S.isPass(job1, r.after) && s3.save().now === r.after;
    lastAfter = r.after;
  }
  ok(agree, 'each Before is the last Now, ready means Now passes, and Now is saved');
  ok(s3.says().greenberry === 'yes' && s3.says().thistle !== 'yes' && s3.home() > 0, 'careful picks raise a creature that earns points');
  console.log(`school: after 4 careful picks it says ${JSON.stringify(s3.says())}, earns ${fmt(s3.home())} points at home, needs ${S.needOf(job1)}`);
  const bad = school({ brain: { nIn: 1 }, elite: [null, 3], picks: [{ xs: [1], c: 0 }, { xs: [{}, {}, {}], c: 7 }, { xs: [{}, { a: 'x' }, {}], c: 1 }, { xs: [{ greenberry: 2 }, {}, {}], c: 0 }] });
  ok(bad.picks === 1 && bad.best === null && (await bad.watch()).brains.length === 3, 'a malformed save keeps only the picks that make sense');
  const dead = Sc.createSchool({ body, request: job1, grounds: [tiny], run: { live: E.live, practise: () => Promise.reject(new Error('gone')) } });
  await dead.watch(); dead.pick(0);
  let failed = false; await dead.practise().catch(() => { failed = true; });
  const again = await dead.practise().then(() => null, (e) => e.message);
  ok(failed && dead.picks === 1 && again === 'gone', 'a failed practice leaves the pick, and can be tried again (not stuck busy)');
  const none = school();
  ok(await none.practise().then(() => false, (e) => /pick/i.test(e.message)) && none.picks === 0 && (await none.watch()).brains.length === 3, 'practice before any pick is refused and changes nothing');
  ok(Sc.createSchool({ body, request: job1, grounds: [tiny], saved: null }).picks === 0, 'a null save is no save');
  { // an old replay shouldn't undo the latest practice
    const a = school(); await a.watch(); a.pick(0);
    const wa = a.watch(), pa = a.practise(), ra = await wa; await pa;
    ok((await a.watch()) === ra && a.pick(0), 'a watch started before a practice shows the new creatures');
    const b = school(); await b.watch(); b.pick(0);
    const pb = b.practise(), wb = b.watch(); await pb; const rb = await wb;
    ok((await b.watch()) === rb && b.pick(0), 'a watch asked during a practice waits for it');
  }
  { // cycle two rooms over three picks and replay the same room
    const g2 = { ...tiny, size: [14, 9] }, r = Sc.createSchool({ body, request: job1, grounds: [tiny, g2] }), sizes = [];
    for (let i = 0; i < 3; i++) { const w = await r.watch(); ok((await r.watch()) === w, 'watch again is the same room'); sizes.push(w.ground.size[0]); r.pick(0); }
    ok(sizes.join() === '16,14,16', 'the watched room rotates through the grounds');
  }
}

// only keep the lessons from the creature you chose
{
  const Nu = await load('nudge.js');
  const tiny = { ...J.GROUNDS.glasshouse, size: [16, 11], foods: { greenberry: 8, thistle: 6 }, walls: 0, thorns: 0 };
  const job1 = { ...eat, seed: 5, site: tiny }, school = (saved, bd = body, rq = job1) => Sc.createSchool({ body: bd, request: rq, grounds: [tiny], saved });
  const lesson = (b, n, tag, R = rng(tag * 7 + 1)) => ({ yes: 'greenberry', no: 'thistle', steps: Array.from({ length: n }, () => ({ x: Float32Array.from({ length: b.nIn }, () => R() * 2 - 1), mem: new Float32Array(b.nMem), y: [R() * 2 - 1, tag / 100, null] })) });
  const runOf = (w, brains, lessons) => ({ brains, tallies: w.tallies, lessons });
  const a = school(), wa = await a.watch(), br0 = B.brainFor(body, 1);
  a.pick(1, runOf(wa, wa.brains, [[lesson(br0, 29, 1)], [], []]));
  ok(a.lessons === 0 && a.save().lessons.length === 0, 'lessons given to a creature not picked are lost');
  const c = school(), wc = await c.watch(), L = lesson(wc.brains[0], 29, 2), taught = Nu.copy(wc.brains[0], body, [L], 1);
  ok(c.pick(0, runOf(wc, [taught, wc.brains[1], wc.brains[2]], [[L], [], []])) && !c.pick(0, runOf(wc, wc.brains, [[L], [], []])), 'a pick with a run, once');
  const sc = JSON.parse(JSON.stringify(c.save()));
  ok(c.best === taught && JSON.stringify(sc.brain) === JSON.stringify(B.toJSON(taught)) && JSON.stringify(sc.elite[0]) === JSON.stringify(sc.brain), 'the taught brain is saved at once');
  ok(sc.lessons.length === 1 && sc.lessons[0].steps.length === 15 && sc.lessons[0].steps.every((s) => [...s.x, ...s.y].every((v) => v === null || Math.round(v * 100) / 100 === v)), 'saved steps: every second one, to 2 decimals');
  const c2 = school(sc); await c2.practise();
  ok(c2.lessons === 1 && c2.save().lessons[0].steps.length === 15 && Number.isFinite(c2.save().now), 'a reload between pick and practice loses nothing, and practises');
  const places = new Set();
  for (let k = 0; k < 20; k++) {
    const rq = { ...job1, seed: 100 + k }, s = school({ brain: sc.brain, elite: [sc.brain], picks: sc.picks }, body, rq), w = await s.watch(), at = w.brains.indexOf(s.best);
    const again = await school({ brain: sc.brain, elite: [sc.brain], picks: sc.picks }, body, rq).watch();
    if (at >= 0 && w.brains.every((b, i) => i === at || (b !== s.best && b.w1.some((v, j) => v !== s.best.w1[j]))) && JSON.stringify(again.brains.map(B.toJSON)) === JSON.stringify(w.brains.map(B.toJSON))) places.add(at);
  }
  ok(places.size === 3, 'from round 2: the best and two variations, the best in every place, the same after a reload');
  const n = school();
  for (let r = 0; r < 3; r++) { const w = await n.watch(); n.pick(0, runOf(w, w.brains, [[1, 2, 3, 4, 5].map((i) => lesson(br0, 9, r * 5 + i)), [], []])); }
  const tags = n.save().lessons.map((l) => l.steps[0].y[1]);
  ok(n.lessons === 12 && tags.join() === Array.from({ length: 12 }, (_, i) => (i + 4) / 100).join(), '15 nudges leave the newest 12');
  const f = school(null, full), wf = await f.watch(), bf = B.brainFor(full, 1);
  f.pick(0, runOf(wf, wf.brains, [Array.from({ length: 12 }, (_, i) => lesson(bf, 29, i)), [], []]));
  const kb = JSON.stringify(f.save().lessons).length / 1000;
  console.log(`school: 12 saved lessons of 29 steps, full body: ${kb.toFixed(1)} KB`);
  ok(kb < 60, '12 full lessons save in under 60 KB');
  const good = sc.lessons[0].steps[0], junk = school({ ...sc, lessons: [null, 3, { steps: 'x' }, { yes: 'greenberry', no: 5, steps: [{ x: [1, 2], y: [1, 1, 1] }, good, { x: 'a' }, { ...good, y: [1, 'a', 0] }] }] });
  ok(junk.lessons === 1 && junk.save().lessons[0].yes === 'greenberry' && junk.save().lessons[0].no === null && junk.save().lessons[0].steps.length === 1, 'junk lessons and wrong-sized steps are dropped, yes and no kept');
  const old = school({ brain: sc.brain, picks: sc.picks });
  ok(old.lessons === 0 && Number.isFinite((await old.practise()).after) && Number.isFinite((await junk.practise()).after), 'saves without lessons, or with junk, practise');
  const pop = [B.brainFor(body, 3), B.brainFor(body, 4), taught, B.brainFor(body, 5)];
  const pr = await E.practise({ pop, body, request: job1, grounds: [tiny], likes: {}, seed: 1, gen: 0, rounds: 1, lessons: [L], copyWeight: 10 });
  ok(pr.pop[0] === taught && E.COPY > 0, 'practice ranks by how well a creature copies the lessons');
}

// practice with the client's preferences and compare the results across four rooms
const mk = (b, n, s) => Array.from({ length: n }, (_, i) => B.brainFor(b, hashSeed(s, 'b', i)));
const likeOf = (rq, lk, t) => Object.entries(Ta.counts(rq, t)).reduce((s, [k, v]) => s + v * (lk[k] || 0), 0);
const champ = async (pop, bd, rq, gr, lk, key) => {
  const L = await E.live({ pop, body: bd, request: rq, grounds: gr, seeds: [0, 1, 2, 3].map((k) => hashSeed(key, k)) });
  const r = pop.map((_, i) => avg(L.map((room) => likeOf(rq, lk, room[i]))));
  return pop[r.indexOf(Math.max(...r))];
};
const earns = async (br, bd, rq, gr, n = 6) => avg((await E.live({ pop: [br], body: bd, request: rq, grounds: gr, seeds: Array.from({ length: n }, (_, k) => hashSeed('earn', k)) })).map((r) => S.points(rq, r[0])));

// check the orchard forager beats its starting generation
const lk0 = { redberry: 1, blueberry: -2 };
const pop0 = mk(body, E.SIZE, 11), first = await champ(pop0, body, req0, ['orchard'], lk0, 'c0');
const done = await E.practise({ pop: pop0, body, request: req0, grounds: ['orchard'], likes: lk0, seed: 11, gen: 0, rounds: 30 });
const tr = await champ(done.pop.slice(0, E.ELITE), body, req0, ['orchard'], lk0, 'c1');
const p0 = await earns(first, body, req0, ['orchard']), p1 = await earns(tr, body, req0, ['orchard']);
console.log(`forage learning: best of generation 0 earns ${fmt(p0)} points, after 30 rounds ${fmt(p1)}`);
ok(done.gen === 30 && p1 > p0 + 1, 'practice clearly improves the forager');

// see if learning that red means food backfires around red spikes
const reqSpike = { ...req0, bad: ['blueberry', 'redspike'], site: { ...J.GROUNDS.orchard, name: 'The orchard with spikes', foods: { redberry: 12, blueberry: 7, redspike: 6 } } };
const seeds = [101, 102, 103, 104, 105, 106];
const train = seeds.map((s) => E.evaluate(tr, body, reqSpike, 'orchard', s));
const test = seeds.map((s) => E.evaluate(tr, body, reqSpike, reqSpike.site, s));
const spikes = avg(test.map((r) => r.tally.eaten.redspike));
console.log(`overfitting: train ${fmt(avg(train.map((r) => S.points(req0, r.tally))))} vs site with red spikes ${fmt(avg(test.map((r) => S.points(reqSpike, r.tally))))}, ${fmt(spikes)} spikes eaten per run`);
console.log(`  report: ${S.report(reqSpike, test[0].tally)}`);
ok(avg(test.map((r) => S.points(reqSpike, r.tally))) < avg(train.map((r) => S.points(req0, r.tally))) - 0.5 && spikes > 0.5, 'narrow grounds give a creature that fails on the red spikes');

// the messenger has to remember the light after it leaves
const reqMsg = { seed: 4, job: 'messenger', good: [], bad: [], site: J.GROUNDS.orchard, target: 0.56 };
const msg = { with: [], without: [] };
for (const seed of [1, 2, 3]) for (const [key, senses] of [['with', ['eyes', 'memory']], ['without', ['eyes']]]) {
  const bd = { senses, neurons: 4, move: 'legs' }, lk = { right: 1, wrong: -2 };
  const r = await E.practise({ pop: mk(bd, E.SIZE, seed), body: bd, request: reqMsg, grounds: ['orchard'], likes: lk, seed, gen: 0, rounds: 60 });
  const best = await champ(r.pop.slice(0, E.ELITE), bd, reqMsg, ['orchard'], lk, 'm' + seed), p = await earns(best, bd, reqMsg, ['orchard']);
  msg[key].push(p);
  if (key === 'with') (msg.brains ||= []).push([best, bd]);
}
console.log(`messenger after 60 rounds, 3 seeds, points: with memory ${msg.with.map(fmt).join(', ')}; without ${msg.without.map(fmt).join(', ')}`);
ok(avg(msg.with) > avg(msg.without) && msg.with.every((v, i) => v > msg.without[i]), 'a messenger with memory earns more points than one without, on each seed');

// A nudge never undoes a messenger: teach() keeps a change only if the trial of the taught door is better, and the doors stay as good.
{
  const Nu = await load('nudge.js'), ground = J.GROUNDS.orchard, record = (b, bd) => {
    let d = 0;
    for (let k = 0; k < 10; k++) { const t = E.evaluate(b, bd, reqMsg, 'orchard', hashSeed('teach-check', k)).tally; d += t.right - t.wrong; }
    return d;
  };
  for (const [b, bd] of msg.brains) for (const yes of ['right', 'wrong']) {
    const lesson = { yes, no: null, steps: [] }, after = Nu.teach(b, bd, reqMsg, ground, 7, lesson);
    ok(Nu.trial(after, bd, reqMsg, ground, 7, lesson) >= Nu.trial(b, bd, reqMsg, ground, 7, lesson), `teach never scores lower on what it was taught (${yes})`);
    if (yes === 'right') ok(record(after, bd) >= record(b, bd), 'a right-door lesson keeps the messenger\'s doors as good');
  }
  ok(Nu.teach(msg.brains[0][0], msg.brains[0][1], reqMsg, ground, 7, { yes: null, no: null, steps: [] }) === msg.brains[0][0], 'a messenger led nowhere keeps its brain');
}

// Survey still runs (bouncing off walls covers a room; it does not need memory).
const reqSurvey = { seed: 3, job: 'survey', good: [], bad: [], site: J.GROUNDS.hall, target: 0.55 };
const bdS = { senses: ['whiskers'], neurons: 4, move: 'legs' };
const rs = await E.practise({ pop: mk(bdS, E.SIZE, 5), body: bdS, request: reqSurvey, grounds: ['hall'], likes: { floor: 1 }, seed: 5, gen: 0, rounds: 15 });
const ps = [0, 1, 2].map((i) => E.evaluate(rs.pop[0], bdS, reqSurvey, reqSurvey.site, hashSeed(reqSurvey.seed, 'prove', i)));
ok(rs.gen === 15 && ps.every((r) => r.score >= 0 && r.score <= 1), 'survey practises, and its scores are 0..1');
console.log(`survey whiskers after 15 rounds: proved ${fmt(avg(ps.map((r) => r.score)))} (${S.report(reqSurvey, ps[0].tally)})`);

// check the same seed gives the same jobs and later ones get harder
ok(JSON.stringify(J.generateRequest(77, 3)) === JSON.stringify(J.generateRequest(77, 3)), 'generateRequest is deterministic');
ok(JSON.stringify(J.generateRequest(77, 3)) !== JSON.stringify(J.generateRequest(78, 3)), 'different seeds, different requests');
const tierStats = [];
for (const rep of [0, 1, 2, 3, 4, 6, 9, 14]) {
  const rs = Array.from({ length: 200 }, (_, i) => J.generateRequest(i, rep)), jobs = new Set(rs.map((r) => r.job));
  for (const r of rs) {
    const words = r.text.split(/\s+/).length;
    ok(words <= 30 && /^[A-Z]/.test(r.text) && !/[→·]|\p{Extended_Pictographic}/u.test(r.text + r.hints.join(' ')), `request text is short and plain: "${r.text}"`);
    ok(r.hints.length > 0 && Array.isArray(r.twists) && r.target === undefined && r.need >= 1 && r.par.neurons >= 2 && r.par.energy > 1, 'hints, need and par');
    ok(rep >= 3 || (r.job !== 'survey' && r.job !== 'messenger'), 'survey and messenger only once memory unlocks');
    ok(r.job !== 'messenger' || (r.hints.some((x) => /lamp/.test(x)) && r.par.energy >= 2), 'messenger requests warn about the lamp');
    ok(rep >= 4 || !r.twists.includes('water'), 'water only once fins unlock');
    ok(rep >= 6 || !r.twists.includes('lookalike'), 'lookalikes only once antennae unlock');
    ok(r.job !== 'forage' || r.good.length > 0, 'forage requests name the good food');
  }
  tierStats.push({ rep, tier: rs[0].tier, need: avg(rs.map((r) => S.needOf(r))), twists: avg(rs.map((r) => r.twists.length)), jobs: [...jobs].join('/') });
  ok(rs.every((r) => r.need === ({ forage: 3, courier: 2, survey: 7, messenger: 2 })[r.job] - (r.twists.length && r.job !== 'courier' ? 1 : 0)), 'need depends on the job, one less with a twist, but not for couriers');
  ok(rs.every((r) => r.job !== 'messenger' || !r.twists.includes('dark')), 'messengers never work in the dark');
}
console.log('requests by reputation:', tierStats.map((t) => `rep ${t.rep}: tier ${t.tier}, need ${fmt(t.need)}, twists ${fmt(t.twists)}, ${t.jobs}`).join('; '));
ok(tierStats.find((t) => t.rep === 0).twists === 0 && tierStats.find((t) => t.rep === 6).twists > 1, 'twists grow to reputation 6');
ok(Math.abs(tierStats.find((t) => t.rep === 14).twists - tierStats.find((t) => t.rep === 6).twists) < 0.25 && tierStats.find((t) => t.rep === 14).tier === tierStats.find((t) => t.rep === 6).tier, 'tier stops growing at reputation 6');
console.log('sample requests:');
for (const [s, rep] of [[1, 0], [2, 2], [3, 4], [4, 7], [6, 3]]) { const r = J.generateRequest(s, rep); console.log(`  rep ${rep}: ${r.client.name}: "${r.text}" [${r.twists.join(', ') || 'no twist'}] hints: ${r.hints.join(' | ')}`); }
ok(J.nameCreature(5) === J.nameCreature(5) && /^[A-Z][a-z]+$/.test(J.nameCreature(5)), 'creature names');

// check what unlocks after the first job
{
  const f = J.firstRequest(9);
  ok(f.need === 3 && f.good.join() === 'greenberry' && f.bad.join() === 'thistle' && f.site.size.join() === '16,11', 'the first job');
  localStorage.clear(); let st = St.load();
  ok(st.desk.length === 1 && st.desk[0].first, 'a new player gets one letter');
  St.update((s) => St.start(s, s.desk[0].id, s.desk[0].suggest.body));
  ok(St.load().active.picks.length === 0 && St.homesOf(St.load().active)[0].size.join() === '16,11', 'raised at a copy of the job site');
  St.update((s) => St.retire(s, { score: 1, energy: 2 })); st = St.load();
  ok(st.desk.length === 3 && st.desk.every((r) => r.need && r.suggest) && st.cases[0].seal === false && st.rep === 1, 'then three letters, and no seal yet');
  // try Continue at each point in a job
  const next = (a) => St.nextScreen({ brain: {}, returned: 0, ...a });
  ok(St.nextScreen({ brain: null, ready: true, proveAt: 0 }) === 'raise' && next({}) === 'raise' && next({ ready: true }) === 'prove' && next({ proveAt: 0 }) === 'prove', 'Continue: untrained or not ready, teach; ready or Prove it pressed, prove');
  ok(next({ returned: 1, proveAt: 0, ready: false }) === 'raise' && next({ returned: 1, ready: true }) === 'raise' && !St.canProve({ brain: {}, returned: 1, proveAt: 1 }), 'Continue: sent back, teach, and it cannot be proved until taught (old saves too)');
  ok(next({ returned: 1, taughtAt: 1 }) === 'raise' && next({ returned: 1, taughtAt: 1, ready: true }) === 'prove' && next({ returned: 1, taughtAt: 1, proveAt: 1 }) === 'prove' && St.canProve({ brain: {}, returned: 1, taughtAt: 1 }), 'Continue: sent back and taught, prove when ready or pressed');
  ok(St.stepNames(0).join() === 'Request,Teach,Prove' && St.stepNames(1).join() === 'Request,Body,Teach,Prove' && St.stepNames(2).join() === 'Request,Body and grounds,Teach,Prove', 'the strip names its steps by what has arrived');
  ok(JSON.stringify([0, 1, 2, 3].map(St.rowOf)) === JSON.stringify([[0, 0, 0], [1, 0, 0], [1, 1, 0], [1, 1, 1]].map(([b, g, p]) => ({ body: !!b, grounds: !!g, par: !!p }))), 'things arrive one at a time');
  const old = { v: 1, rep: 4, served: 3, issued: 9, desk: [{ id: 'x', job: 'forage', target: 0.5, client: { name: 'A', role: 'B' } }], cases: [], bests: {}, notes: [],
    active: { request: { ...req0, id: 'y', twists: [], hints: [] }, body, grounds: ['orchard'], brain: B.toJSON(B.brainFor(body, 3)), gen: 12, history: [], train: 0.4, test: null, returned: 0, name: 'Pem' } };
  localStorage.setItem('glassbox.menagerie', JSON.stringify(old)); st = St.load();
  ok(st.active.brain && st.active.picks.length === 0 && st.desk.length === 3 && st.desk.every((r) => r.need), 'an old save opens: the brain stays, the old letters are replaced');
  St.update((s) => { s.desk[0] = { ...s.desk[0], id: 'dim', job: 'messenger', twists: ['dark'] }; }); st = St.load();
  ok(st.desk.length === 3 && !st.desk.some((r) => r.id === 'dim'), 'a saved dark messenger letter is replaced');
  { // make sure the trained demo creature passes its first test
    const a = St.demo().active, q = a.request, brain = B.fromJSON(a.brain);
    const proving = [0, 1, 2].reduce((t, i) => t + S.points(q, E.evaluate(brain, a.body, q, q.site, hashSeed(q.seed, 'prove', 0, i)).tally), 0) / 3;
    ok(St.nextScreen(a) === 'prove' && a.ready && S.isPass(q, proving), `the demo creature is ready and passes its proving (${fmt(proving)} of ${S.needOf(q)})`);
  } // from here on the demo only saves in memory
  for (const rep of [0, 3, 6, 14]) for (let i = 0; i < 40; i++) {
    const r = J.generateRequest(i, rep);
    ok(r.suggest.body.senses.every((id) => P.unlocked(rep).includes(id)) && r.suggest.grounds.length >= 1 && r.suggest.grounds.length <= 3, 'suggestions can be followed');
    ok(!['courier', 'survey'].includes(r.job) || (r.site.thorns >= 5 && J.fitGround(r, J.GROUNDS[r.suggest.grounds[0]]).thorns >= 5), 'couriers and surveyors always have thorns to weigh, at home too');
    ok(r.job !== 'messenger' || W.createWorld(r.site, r, i).rounds >= 2, 'a messenger has time for two doors');
  }
  for (const rep of [2, 3, 6]) for (let i = 0; i < 40; i++) {
    const r = J.generateRequest(i, rep), base = J.GROUNDS[r.suggest.grounds[0]];
    ok(!r.twists.includes('newfood') || r.bad.some((k) => !base.foods[k] && r.site.foods[k]), 'a new food is one the base ground lacks');
    ok(r.job !== 'forage' || r.suggest.grounds.every((id) => r.good.every((k) => J.fitGround(r, J.GROUNDS[id]).foods[k] > 0)), 'every forage home ground holds each good food');
  }
}

// check that every screen can find its notes and plateau is gone
{
  const { readdirSync, readFileSync } = await import('node:fs');
  const have = new Set(JSON.parse(readFileSync(join(root, '..', '..', 'data', 'menagerie', 'notes.json'), 'utf8')).map((n) => n.id));
  const asked = new Set();
  for (const f of readdirSync(root)) if (f.endsWith('.js')) for (const m of readFileSync(join(root, f), 'utf8').matchAll(/\bnote\('([\w-]+)'/g)) asked.add(m[1]);
  ok(asked.size >= 10 && [...asked].every((id) => have.has(id)), `every asked field note exists (missing: ${[...asked].filter((id) => !have.has(id)).join(', ') || 'none'})`);
  ok(!have.has('plateau') && have.has('choices') && have.has('meant'), 'plateau gone, choices and meant added');
}

// track guided points separately from what it earned on its own
{
  const N = await load('nudge.js');
  const room = (job, f) => { // start it at (6, 8) with just one thing in the room
    const r = { ...req0, job }, w = W.createWorld(J.GROUNDS.orchard, r, 9);
    Object.assign(w, { objects: [], walls: [], water: [], thorns: [], goals: [] }); f?.(w);
    const a = W.createAgent(body, B.brainFor(body, 1), w);
    Object.assign(a, { x: 6, y: 8, heading: 0 });
    return { w, a, r };
  };
  const thistle = { id: 0, kind: 'thistle', x: 8, y: 8, r: 0.35, feat: J.FOODS.thistle.feat, alive: true };
  let { w, a } = room('forage');
  W.lead(a, { x: 6, y: 11 });
  const d0 = Math.hypot(a.x - 6, a.y - 11);
  let turned = 0;
  for (let i = 0; i < 10; i++) { const h = a.heading; W.step(w, [a]); turned = Math.max(turned, Math.abs(a.heading - h)); }
  ok(Math.hypot(a.x - 6, a.y - 11) < d0 && turned <= W.MAX_TURN * W.DT + 1e-6 && a.steps.length === 10, 'a led creature closes on the point, turning no faster than it can');
  ok(a.steps[0].x.length === a.inputs.length && a.steps[0].x !== a.inputs && a.steps[0].y.length === 3, 'steps copy the inputs');
  ({ w, a } = room('forage')); W.lead(a, { x: a.x, y: a.y }); W.step(w, [a]);
  ok(a.speed === 0, 'at the point it stands still');
  ({ w, a } = room('forage', (w) => w.objects.push({ ...thistle }))); W.lead(a, { x: 12, y: 8 });
  for (let i = 0; i < 20; i++) W.step(w, [a]);
  ok(!a.eaten[0] && a.tally.eaten.thistle === 0 && a.steps.some((s) => s.y[2] === -0.9), 'led past a thistle it eats nothing and learns to pass');
  ({ w, a } = room('forage', (w) => w.objects.push({ ...thistle }))); W.lead(a, { x: 8, y: 8 }, 0);
  for (let i = 0; i < 20; i++) W.step(w, [a]);
  ok(a.eaten[0] === 1 && a.tally.eaten.thistle === 0 && a.ledTally.eaten.thistle === 1 && a.steps.some((s) => s.y[2] === 0.9), 'led onto a thistle with a bite it eats it, off the books');
  const kept = (job, f, to, k) => {
    const g = room(job, f); W.lead(g.a, to);
    for (let i = 0; i < 30; i++) W.step(g.w, [g.a]);
    return g.a.tally[k] === 0 && g.a.ledTally[k] > 0;
  };
  ok(kept('courier', (w) => w.goals.push({ x: 8, y: 8, r: 0.6, order: 0 }), { x: 8, y: 8 }, 'flags'), 'a flag met while led is off the books');
  ok(kept('forage', (w) => w.thorns.push({ x: 8, y: 8, r: 0.5 }), { x: 8, y: 8 }, 'thorns'), 'thorns met while led are off the books');
  ok(kept('survey', null, { x: 12, y: 8 }, 'cells'), 'floor covered while led is off the books');
  {
    const g = room('messenger'), d = g.w.doors[0];
    Object.assign(g.a, { x: d.x - 2, y: d.y, hold: 0 }); W.lead(g.a, { x: d.x, y: d.y });
    for (let i = 0; i < 40; i++) W.step(g.w, [g.a]);
    ok(g.a.tally.right + g.a.tally.wrong === 0 && g.a.ledTally.right + g.a.ledTally.wrong > 0, 'a door met while led is off the books');
    const held = room('messenger');
    ok(N.startNudge(held.w, held.a, held.r, { x: 5, y: 5 }) === null, 'a messenger held at the lamp cannot be led');
  }
  { // half a second of help followed by three seconds to wait
    const c = N.createClock();
    ok(c.press(0) && c.tick(N.HOLD_MS - 1) === 'following' && c.tick(N.HOLD_MS) === 'waiting' && !c.press(N.HOLD_MS + N.WAIT_MS - 1) && c.press(N.HOLD_MS + N.WAIT_MS), 'nudge clock: lead at most HOLD_MS, then wait');
    const e = N.createClock(); e.press(0); e.release(100);
    ok(!e.press(100 + N.WAIT_MS - 1) && e.press(100 + N.WAIT_MS), 'the wait starts when it gets there');
    const f = N.createClock(); f.press(0);
    ok(Math.abs(f.left(N.HOLD_MS / 4) - 0.75) < 1e-9 && f.left(100000) === 0, 'left runs from 1 to 0');
  }
  { // stop on release and keep each flag's credit separate
    const g = room('forage'), n = N.startNudge(g.w, g.a, g.r, { x: 9, y: 8 });
    ok(!N.arrived(n), 'not there yet');
    for (let i = 0; i < 200 && !N.arrived(n); i++) W.step(g.w, [g.a]);
    ok(N.arrived(n) && g.a.led && g.a.led.px === 9 && g.a.led.py === 8, 'it walks to the clicked spot, which stays put');
    N.endNudge(n);
    ok(g.a.led === null, 'ended, it is led no more');
    const c = room('courier', (w) => w.goals.push({ x: 7, y: 8, r: 0.6, order: 0 }, { x: 15, y: 8, r: 0.6, order: 1 }));
    ok(N.thingAt(c.w, c.a, c.r, { x: 15, y: 8 }) === null && N.thingAt(c.w, c.a, c.r, { x: 7, y: 8 })?.id === 'flags', 'only the next flag counts');
    c.a.tally.near = 0.5; const m = N.startNudge(c.w, c.a, c.r, { x: 7, y: 8 });
    for (let i = 0; i < 20; i++) W.step(c.w, [c.a]);
    const ml = N.endNudge(m);
    ok(c.a.next === 1 && c.a.tally.near === 0, 'a flag taken while led clears the credit toward it');
    ok(ml.yes === 'flags', 'a flag taken while led is the yes');
    const sv = room('survey');
    const fl = room('survey'), sn = N.startNudge(fl.w, fl.a, fl.r, { x: 12, y: 8 });
    for (let i = 0; i < 30; i++) W.step(fl.w, [fl.a]);
    ok(N.endNudge(sn).yes === 'floor', 'a surveyor led over new floor learns floor, though the point is covered by then');
    ok(N.thingAt(sv.w, sv.a, sv.r, { x: -1, y: 8 }) === null, 'a point outside the room is on nothing');
  }
  { // hitboxes: a click near a thing lands on it, and the creature goes to the thing itself
    const g = room('forage', (w) => { w.objects.push({ ...thistle, kind: 'redberry' }); w.thorns.push({ x: 14, y: 8, r: 0.5 }); });
    const t = N.thingAt(g.w, g.a, g.r, { x: 8 + 0.35 + 0.9, y: 8 });
    ok(t && t.id === 'redberry' && t.x === 8 && N.thingAt(g.w, g.a, g.r, { x: 8 + 0.35 + 1.1, y: 8 }) === null, 'a click within a unit of a berry\'s edge lands on it; further off does not');
    ok(N.thingAt(g.w, g.a, g.r, { x: 8 + 0.35 + 1.8, y: 8 }, 2)?.id === 'redberry', 'drawn small on screen, a berry\'s hitbox grows to the pixels around the click');
    ok(N.thingAt(g.w, g.a, g.r, { x: 14 + 0.5 + 0.7, y: 8 }) === null && N.thingAt(g.w, g.a, g.r, { x: 14.6, y: 8 })?.id === 'thorns', 'a thorn bush takes only a near-direct click');
    const n = N.startNudge(g.w, g.a, g.r, { x: 9.1, y: 8.5 });
    ok(n.point.x === 8 && n.point.y === 8 && n.bite === 0, 'the lead goes to the berry, not the click');
    for (let i = 0; i < 300 && !N.arrived(n); i++) W.step(g.w, [g.a]);
    ok(g.a.eaten[0] && N.arrived(n) && N.endNudge(n).yes === 'redberry', 'it reaches and eats the berry it was sent to');
  }
  { // record the old path and the new target once
    const g = room('forage', (w) => { w.objects.push({ ...thistle }, { ...thistle, id: 1, kind: 'redberry', x: 7, y: 8.4 }); }), t = N.thingAt(g.w, g.a, g.r, { x: 8.1, y: 8 });
    ok(t && t.id === 'thistle' && t.index === 0 && N.thingAt(g.w, g.a, g.r, { x: 20, y: 3 }) === null && N.heading(g.w, g.a, g.r) === 'redberry', 'thingAt and heading name what they find');
    const n = N.startNudge(g.w, g.a, g.r, { x: 8, y: 8 });
    for (let i = 0; i < 12; i++) W.step(g.w, [g.a]);
    const l = N.endNudge(n);
    ok(l && l.yes === 'thistle' && l.no === 'redberry' && l.steps.length === 12 && g.a.led === null && N.endNudge(n) === null, 'a lesson is returned once, with yes and no');
  }
  { // count the bush if it would've hit that first
    const berry = { ...thistle, kind: 'redberry', x: 10, y: 8.5 };
    const g = room('forage', (w) => { w.objects.push(berry); w.thorns.push({ x: 8, y: 8, r: 0.5 }); });
    const off = room('forage', (w) => { w.objects.push(berry); w.thorns.push({ x: 8, y: 10, r: 0.5 }); });
    ok(N.heading(g.w, g.a, g.r) === 'thorns' && N.heading(off.w, off.a, off.r) === 'redberry', 'a thorn bush in its path is what it was heading for');
    const n = N.startNudge(g.w, g.a, g.r, { x: 6, y: 12 });
    for (let i = 0; i < 15; i++) W.step(g.w, [g.a]);
    ok(N.endNudge(n).no === 'thorns', 'led clear of a thorn bush teaches to keep away');
  }
  { // learn the move and its mirror image
    const br = B.brainFor(body, 7), R = rng(3);
    const steps = Array.from({ length: 29 }, () => ({ x: Array.from({ length: br.nIn }, () => R()), mem: new Float32Array(0), y: [-1, 0.7, null] }));
    const flip = (s) => { // flip the nose and turn and reverse the five eyes
      const x = s.x.slice(); x[0] = -x[0];
      for (let r = 0; r < 5; r++) for (let k = 0; k < 4; k++) x[3 + 4 * r + k] = s.x[3 + 4 * (4 - r) + k];
      return { x, mem: s.mem, y: [-s.y[0], s.y[1], s.y[2]] };
    };
    const lesson = { yes: null, no: null, steps }, mirror = { yes: null, no: null, steps: steps.map(flip) };
    const turnErr = (b, l) => avg(l.steps.map((s) => (B.think(b, Float32Array.from(s.x), B.newState(b))[0] - Math.max(-0.9, s.y[0])) ** 2));
    const t0 = performance.now(), cp = N.copy(br, body, [lesson], 1), ms = performance.now() - t0;
    ok(N.agree(cp, [lesson]) > N.agree(br, [lesson]) && turnErr(cp, lesson) <= turnErr(br, lesson) / 2, 'copy makes it do as it was shown');
    ok(N.agree(cp, [mirror]) > N.agree(br, [mirror]), 'and the mirror image, never shown');
    ok(N.agree(br, []) === 0 && N.agree(br, [{ steps: [] }]) === 0 && N.copy(br, body, [], 1).w1.every((w, i) => w === br.w1[i]), 'without steps: agree 0, copy changes nothing');
    const sane = (b) => [...b.w1, ...b.w2].every((w) => Number.isFinite(w) && Math.abs(w) <= 20);
    ok(sane(N.copy(br, body, [{ steps: steps.slice(0, 1) }], 2)) && sane(N.copy(br, body, Array(12).fill(lesson), 3)), 'short or repeated lessons keep weights finite and small');
    ok(N.agree(br, [{ steps: [{ x: [1, 2], mem: [], y: [1, 1, 1] }] }]) === 0, 'steps for another body are skipped');
    const cut = B.clone(br); cut.cut1[5] = 1; cut.cut2[1] = 1; cut.off[2] = 1;
    const cc = N.copy(cut, body, [lesson], 1), row = (b, j) => b.w1.filter((_, i) => i % b.nHid === j);
    ok(cc.cut1[5] && cc.cut2[1] && cc.off[2] && cc.w1[5] === cut.w1[5] && cc.w2[1] === cut.w2[1] && row(cc, 2).join() === row(cut, 2).join(), 'cut connections and silenced neurons stay so');
    ok(br.w1.every((w, i) => w === B.brainFor(body, 7).w1[i]), 'copy leaves the given brain alone');
    const four = Array.from({ length: 4 }, (_, i) => ({ steps: Array.from({ length: 10 }, (_, k) => steps[(i * 7 + k) % 29]) }));
    const fourFull = four.map((l) => ({ steps: l.steps.map((s) => ({ x: [...s.x, ...s.x].slice(0, P.inputCount(full)), mem: [0.1, 0, -0.1], y: s.y })) })), tf = [];
    N.copy(B.brainFor(full, 4), full, fourFull, 9); // run once before timing so compilation doesn't count
    for (let i = 0; i < 5; i++) { const t1 = performance.now(); N.copy(B.brainFor(full, 4), full, fourFull, i); tf.push(performance.now() - t1); }
    const t4 = Math.min(...tf);
    console.log(`copy: one 29-step lesson ${ms.toFixed(1)} ms; 4 lessons of 10 steps, full body: ${tf.map((t) => t.toFixed(1)).join(', ')} ms`);
    ok(t4 < 100, 'copy on 4 lessons takes under 100 ms'); // aim for 15 ms and allow for a busy test run
  }
  { // check a mostly saturated brain can still learn both turns
    const demoBody = { senses: ['nose', 'eyes', 'whiskers'], neurons: 6, move: 'legs' }, demo = B.fromJSON((await load('demo-brain.js')).default.brain);
    const out = (b, s) => B.think(b, Float32Array.from(s.x), B.newState(b));
    for (const side of [-1, 1]) {
      const w = W.createWorld(J.GROUNDS.glasshouse, eat, 4), a = W.createAgent(demoBody, B.clone(demo), w);
      for (let k = 0; k < 15; k++) W.step(w, [a]);
      W.lead(a, { x: a.x + 3 * Math.cos(a.heading + side * Math.PI / 2), y: a.y + 3 * Math.sin(a.heading + side * Math.PI / 2) });
      for (let k = 0; k < 10; k++) W.step(w, [a]);
      const L = { steps: a.steps }, cp = N.copy(demo, demoBody, [L], 1);
      const turns = (b) => L.steps.filter((s) => Math.sign(out(b, s)[0]) === Math.sign(s.y[0])).length;
      const flips = L.steps.filter((s) => s.y[2] == null && Math.sign(out(cp, s)[2]) !== Math.sign(out(demo, s)[2])).length;
      ok(L.steps.length === 10 && turns(cp) >= 7 && N.agree(cp, [L]) >= N.agree(demo, [L]) + 0.15, `the demo brain learns to turn ${side < 0 ? 'one way' : 'the other'}`);
      // changing a turn can tip a close bite decision too
      ok(flips <= 1 && cp.w1.every((v, i) => Number.isFinite(v) && Math.abs(v) <= Math.max(20, Math.abs(demo.w1[i]))), 'and its bite and weights stay sane');
    }
  }
  { // mirror the room and check the whiskers and antennae flip too
    const mb = { senses: ['nose', 'eyes', 'whiskers', 'antennae'], neurons: 4, move: 'legs' }, br = B.brainFor(mb, 5), H0 = 16;
    const make = (flip) => {
      const y = (v) => (flip ? H0 - v : v), w = W.createWorld(J.GROUNDS.orchard, req0, 9);
      Object.assign(w, { h: H0, water: [], goals: [],
        objects: [{ id: 0, kind: 'redberry', x: 8, y: y(6.5), r: 0.35, feat: J.FOODS.redberry.feat, alive: true }, { id: 1, kind: 'thistle', x: 9, y: y(9.2), r: 0.35, feat: J.FOODS.thistle.feat, alive: true }],
        thorns: [{ x: 6.4, y: y(7.3), r: 0.5 }], walls: [{ x: 10, y: flip ? H0 - 5 - 2 : 5, w: 1, h: 2 }] });
      const a = W.createAgent(mb, br, w);
      Object.assign(a, { x: 6, y: y(8), heading: flip ? -0.2 : 0.2 });
      return Array.from(P.sense(a, w, br));
    };
    const x = make(false), xm = make(true), m = N.mirrorMap(br, mb);
    ok(x.some((v, i) => v !== 0 && i >= 23 && i < 25) && x.every((_, i) => Math.abs(m.sign[i] * x[m.from[i]] - xm[i]) < 1e-6), 'the mirror matches a mirrored room');
    ok(JSON.stringify(N.mirrorMap({ ...br, senses: null }, { ...mb, senses: ['antennae', 'whiskers', 'eyes', 'nose'] })) === JSON.stringify(m), 'the mirror follows the input order, not the body list');
  }
  { // leave unrelated weights alone
    const br = B.brainFor(body, 7); br.w1[0] = 25; br.cut1[1] = 1; br.w1[1] = -30;
    const same = N.copy(br, body, [], 1), one = N.copy(br, body, [{ steps: [{ x: Array(br.nIn).fill(0), mem: [], y: [0.5, null, null] }] }], 1);
    ok(same.w1[0] === 25 && same.w1[1] === -30 && one.w1[0] === 25 && one.w1[1] === -30, 'copy leaves untouched and cut weights alone');
  }
  { // check how we describe the lesson
    const L = (yes, no) => N.learned(eat, { yes, no, steps: [] });
    ok(L('greenberry', 'thistle').text === 'Learned: green berries over thistles.' && !L('greenberry', 'thistle').against, 'learned: this over that');
    ok(L('greenberry', null).text === 'Learned: go to green berries.' && L(null, null).text === 'Learned: go this way.' && L(null, 'thistle').text === 'Learned: keep away from thistles.', 'learned: to, nowhere, away');
    const bad = L('thistle', 'greenberry');
    ok(bad.text === 'Learned: thistles are fine. The letter says never thistles.' && bad.against, 'learned: against the letter');
    ok(L('redberry', null).text === 'Learned: red berries are fine. The letter says to leave red berries alone.' && L('redberry', null).against && L('redberry', 'greenberry').against, 'learned: a food the letter does not name costs points too');
    ok(L(null, 'greenberry').against &&/The letter asks for green berries\./.test(L(null, 'greenberry').text), 'learned: away from what the letter asks for');
    const reqs = [{ job: 'courier', flags: 4 }, { job: 'survey' }, { job: 'messenger' }, { job: 'forage' }];
    for (const r of reqs) for (const yes of [null, 'flags', 'floor', 'right', 'wrong', 'thorns', 'redberry']) for (const no of [null, 'flags', 'right', 'wrong', 'thorns', 'redberry']) {
      if (yes && yes === no) continue;
      const x = N.learned(r, { yes, no, steps: [] });
      ok(/^Learned: [a-z][^A-Z]*\.( The letter [^.]+\.)?$/.test(x.text) && !/undefined|NaN/.test(x.text) && typeof x.against === 'boolean', `learned reads well: ${r.job} ${yes} ${no}`);
    }
    ok(N.learned({ job: 'courier', flags: 4 }, { yes: 'flags', no: 'thorns' }).text === 'Learned: the flags over thorns.' && N.learned({ job: 'messenger' }, { yes: 'wrong', no: 'right' }).against, 'learned: other jobs');
  }
}

// time 48 brains trying three rooms
const big = { pop: mk(body, E.SIZE, 2), body, request: req0, grounds: ['orchard', 'market', 'maze'], likes: lk0, seed: 2, gen: 0, rounds: 1 };
let cur = await E.practise(big);
const times = [], cpu = [];
for (let i = 0; i < 5; i++) {
  const t0 = performance.now(), c0 = process.cpuUsage();
  cur = await E.practise({ ...big, pop: cur.pop, gen: cur.gen });
  const c = process.cpuUsage(c0);
  times.push(performance.now() - t0); cpu.push((c.user + c.system) / 1000);
}
console.log(`one round, 48 brains x 3 rooms: wall ${times.map((t) => t.toFixed(0)).join(', ')} ms; cpu best ${Math.min(...cpu).toFixed(0)} ms`);
ok(Math.min(...cpu) < 400, 'a round runs in under 400 ms of CPU time');
console.log(`\nAll ${checks} checks passed.`);

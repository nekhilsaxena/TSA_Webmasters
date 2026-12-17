// Self-check for the Menagerie engine. Run: node tools/menagerie-check.mjs
// Plain asserts; proves the brains really learn, that narrow grounds really overfit, and that it is fast enough.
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

const fmt = (x) => x.toFixed(2);
const avg = (a) => a.reduce((s, x) => s + x, 0) / a.length;
let checks = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); checks++; };

// rng
ok(rng(5)() === rng(5)() && rng(5)() !== rng(6)(), 'rng is seeded');
ok(hashSeed('a', 1) === hashSeed('a', 1) && hashSeed('a', 1) !== hashSeed('a', 2), 'hashSeed is stable');

// parts
const body = { senses: ['nose', 'eyes'], neurons: 6, move: 'legs' };
const full = { senses: ['nose', 'eyes', 'whiskers', 'antennae', 'memory'], neurons: 8, move: 'fins' };
ok(P.inputCount(body) === 23 && P.inputCount(full) === 32, 'input counts');
ok(P.inputLabels(full).length === P.inputCount(full) + 3, 'one label per first-layer row (memory last)');
ok(P.energyCost({ senses: ['nose', 'eyes'], neurons: 4, move: 'legs' }) === 2.2, 'energy: 1 + parts + neurons');
ok(!P.unlocked(2).includes('memory') && P.unlocked(3).includes('memory') && P.unlocked(6).includes('antennae'), 'unlocks');
for (const id in P.PARTS) ok(P.PARTS[id].teach.split(' ').length <= 25, `teach is one short sentence: ${id}`);

// brain: round trip, cuts, silencing, resize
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

// world: sensors really sense
const req0 = { seed: 1, job: 'forage', good: ['redberry'], bad: ['blueberry'], site: J.GROUNDS.orchard, target: 0.5 };
const world = W.createWorld(J.GROUNDS.orchard, req0, 9), agent = W.createAgent(body, B.brainFor(body, 1), world);
const food = world.objects[0];
Object.assign(agent, { x: food.x - 1.2, y: food.y, heading: 0 });
P.sense(agent, world, agent.brain);
ok(agent.inputs[1] > 0.99 && Math.abs(agent.inputs[0]) < 0.01, 'the nose points at the nearest food');
ok(agent.inputs[3 + 8] > 0.8 && Math.abs(agent.inputs[3 + 9] - food.feat[0]) < 1e-6, 'the middle eye ray sees the food straight ahead, in its color');
for (let i = 0; i < W.STEPS; i++) W.step(world, [agent]);
ok(Math.abs(world.t - 20) < 1e-6 && agent.tally.energy > 0, 'an episode lasts 20 s and costs energy');

// points: whole numbers, the same for every job
const T = (o) => ({ eaten: {}, flags: 0, thorns: 0, cells: 0, open: 100, right: 0, wrong: 0, total: 4, rounds: 3, ...o });
const eat = { job: 'forage', good: ['greenberry'], bad: ['thistle'], need: 3, site: { thorns: 0 } };
ok(S.points(eat, T({ eaten: { greenberry: 5, thistle: 2, goldseed: 1 } })) === 0, 'forage points: +1, -2, -1');
ok(S.points(eat, T({ eaten: { greenberry: 3 }, thorns: 1 })) === 2, 'a thorn costs a point');
ok(S.points({ job: 'courier' }, T({ flags: 3, thorns: 1 })) === 2, 'courier points');
ok(S.points({ job: 'survey' }, T({ cells: 37 })) === 7, 'a point for every 5% of the floor');
ok(S.points({ job: 'messenger' }, T({ right: 2, wrong: 1 })) === 1, 'messenger points');
ok(S.isPass(eat, 3) && !S.isPass(eat, 2.9), 'a pass is the needed points');
ok(S.needOf({ job: 'forage', target: 0.5 }) === 3 && S.needOf({ job: 'courier', target: 0.5, flags: 4 }) === 2, 'old saves get a need');
ok(S.pointsText(1) === '1 point' && S.pointsText(-3) === '-3 points' && S.pointsText(8 / 3) === '2.7 points', 'points in words');
ok(S.goalText(eat) === 'Eat green berries (+1). Never thistles (-2). Needs 3 points.', 'the goal in words');
ok(JSON.stringify(S.gains(S.lines(eat, T({ eaten: { greenberry: 1 } })), S.lines(eat, T({ eaten: { greenberry: 1, thistle: 1 } })))) === '[{"id":"thistle","value":-2}]', 'gains');

ok(S.report(eat, T({ eaten: { greenberry: 1 } })).startsWith('It ate 1 green berry.'), 'report with one good bite');
ok(/1 thistle/.test(S.report(eat, T({ eaten: { greenberry: 3, thistle: 1 } }))), 'report with one bad bite');
{ // a saved request with no good, bad, site or need must not crash
  const old = { job: 'forage', target: 0.5 }, t = T({ eaten: { greenberry: 2, thistle: 1 } }), all = [S.report(old, t), S.goalText(old), String(S.points(old, t)), JSON.stringify(S.lines(old, t)), String(S.score(old, t))];
  ok(!all.some((x) => /undefined|NaN/.test(x)), 'old forage request: nothing throws or prints undefined');
  for (const job of ['courier', 'survey', 'messenger']) for (const tl of [T({ flags: 4, cells: 80, right: 3 }), T({ flags: 1, cells: 5, right: 1, wrong: 2, thorns: 3 }), T()])
    ok(!/undefined|NaN/.test(S.report({ job, target: 0.5, flags: 4 }, tl)), `${job} report is clean`);
}

// taste: what the picks taught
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
  // every job: ids, counts, sentences are clean, singular and plural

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
}

// 1. Learning: a forager raised on the orchard gets clearly better than generation 0.
const tr = E.createTrainer({ body, request: req0, grounds: ['orchard'], seed: 11 });
for (let g = 0; g < 30; g++) await tr.generation();
const h = tr.history, late = avg(h.slice(-3).map((e) => e.best));
console.log(`forage learning: gen 0 best ${fmt(h[0].best)} mean ${fmt(h[0].mean)} -> gen 27-29 best ${fmt(late)} mean ${fmt(avg(h.slice(-3).map((e) => e.mean)))}`);
ok(late > h[0].best + 0.2, 'evolution clearly improves the forager');
const proof = tr.prove(6);
console.log(`  proved on fresh orchards: ${fmt(proof.score)} (${S.report(req0, proof.tallies[0])})`);

// 2. Overfitting: raised where every red food is good, then sent where red spikes are bad.
const reqSpike = { ...req0, bad: ['blueberry', 'redspike'], site: { ...J.GROUNDS.orchard, name: 'The orchard with spikes', foods: { redberry: 12, blueberry: 7, redspike: 6 } } };
const seeds = [101, 102, 103, 104, 105, 106];
const train = seeds.map((s) => E.evaluate(tr.best.brain, body, reqSpike, 'orchard', s));
const test = seeds.map((s) => E.evaluate(tr.best.brain, body, reqSpike, reqSpike.site, s));
const spikes = avg(test.map((r) => r.tally.eaten.redspike));
console.log(`overfitting: train ${fmt(avg(train.map((r) => r.score)))} vs site with red spikes ${fmt(avg(test.map((r) => r.score)))}, ${fmt(spikes)} spikes eaten per run`);
console.log(`  report: ${S.report(reqSpike, test[0].tally)}`);
ok(avg(test.map((r) => r.score)) < avg(train.map((r) => r.score)) - 0.1 && spikes > 0.5, 'narrow grounds give a creature that fails on the red spikes');

// 3. Memory earns its unlock: a messenger sees the lamp only while it waits at the start, so without a
//    memory loop it can only guess a door; with one it remembers. Same body otherwise, same seeds.
const reqMsg = { seed: 4, job: 'messenger', good: [], bad: [], site: J.GROUNDS.orchard, target: 0.56 };
const msg = { with: [], without: [] };
for (const seed of [1, 2, 3]) for (const [key, senses] of [['with', ['eyes', 'memory']], ['without', ['eyes']]]) {
  const t = E.createTrainer({ body: { senses, neurons: 4, move: 'legs' }, request: reqMsg, grounds: ['orchard'], seed });
  for (let g = 0; g < 60; g++) await t.generation();
  const p = t.prove(6);
  msg[key].push(p.score);
  if (seed === 1) console.log(`messenger ${senses.join('+')}: proved ${fmt(p.score)} (${S.report(reqMsg, p.tallies[0])})`);
}
console.log(`messenger after 60 generations, 3 seeds: with memory ${msg.with.map(fmt).join(', ')}; without ${msg.without.map(fmt).join(', ')}`);
ok(msg.with.every((v) => v >= 0.6) && msg.without.every((v) => v <= 0.55), 'a memory loop is what lets a messenger pass');

// Survey still runs (bouncing off walls covers a room; it does not need memory).
const reqSurvey = { seed: 3, job: 'survey', good: [], bad: [], site: J.GROUNDS.hall, target: 0.55 };
const ts = E.createTrainer({ body: { senses: ['whiskers'], neurons: 4, move: 'legs' }, request: reqSurvey, grounds: ['hall'], seed: 5 });
for (let g = 0; g < 15; g++) await ts.generation();
const ps = ts.prove(3);
ok(ps.score >= 0 && ps.score <= 1, 'survey scores are 0..1');
console.log(`survey whiskers: train ${fmt(ts.best.score)}, proved ${fmt(ps.score)} (${S.report(reqSurvey, ps.tallies[0])})`);

// 4. Requests: deterministic, varied, fair, and harder with reputation.
ok(JSON.stringify(J.generateRequest(77, 3)) === JSON.stringify(J.generateRequest(77, 3)), 'generateRequest is deterministic');
ok(JSON.stringify(J.generateRequest(77, 3)) !== JSON.stringify(J.generateRequest(78, 3)), 'different seeds, different requests');
const tierStats = [];
for (const rep of [0, 1, 2, 3, 4, 6, 9, 14]) {
  const rs = Array.from({ length: 200 }, (_, i) => J.generateRequest(i, rep)), jobs = new Set(rs.map((r) => r.job));
  for (const r of rs) {
    const words = r.text.split(/\s+/).length;
    ok(words <= 30 && /^[A-Z]/.test(r.text) && !/[→·]|\p{Extended_Pictographic}/u.test(r.text + r.hints.join(' ')), `request text is short and plain: "${r.text}"`);
    ok(r.hints.length > 0 && r.target >= 0.5 && r.target <= 0.75 && r.par.neurons >= 2 && r.par.energy > 1, 'hints, target and par');
    ok(rep >= 3 || (r.job !== 'survey' && r.job !== 'messenger'), 'survey and messenger only once memory unlocks');
    ok(r.job !== 'messenger' || (r.hints.some((x) => /lamp/.test(x)) && r.par.energy >= 2), 'messenger requests warn about the lamp');
    ok(rep >= 4 || !r.twists.includes('water'), 'water only once fins unlock');
    ok(rep >= 6 || !r.twists.includes('lookalike'), 'lookalikes only once antennae unlock');
    ok(r.job !== 'forage' || r.good.length > 0, 'forage requests name the good food');
  }
  tierStats.push({ rep, tier: rs[0].tier, target: avg(rs.map((r) => r.target)), twists: avg(rs.map((r) => r.twists.length)), jobs: [...jobs].join('/') });
}
console.log('requests by reputation:', tierStats.map((t) => `rep ${t.rep}: tier ${t.tier}, target ${fmt(t.target)}, twists ${fmt(t.twists)}, ${t.jobs}`).join('; '));
for (let i = 1; i < tierStats.length; i++) ok(tierStats[i].target >= tierStats[i - 1].target && tierStats[i].twists >= tierStats[i - 1].twists - 0.05, 'harder with reputation');
ok(tierStats.at(-1).target > tierStats[0].target && tierStats.at(-1).twists > tierStats[0].twists, 'clearly harder at high reputation');
console.log('sample requests:');
for (const [s, rep] of [[1, 0], [2, 2], [3, 4], [4, 7], [6, 3]]) { const r = J.generateRequest(s, rep); console.log(`  rep ${rep}: ${r.client.name}: "${r.text}" [${r.twists.join(', ') || 'no twist'}] hints: ${r.hints.join(' | ')}`); }
ok(J.nameCreature(5) === J.nameCreature(5) && /^[A-Z][a-z]+$/.test(J.nameCreature(5)), 'creature names');

// 5. Speed: one generation, 24 brains on 3 grounds.
const big = E.createTrainer({ body, request: req0, grounds: ['orchard', 'market', 'maze'], seed: 2 });
await big.generation();
const times = [], cpu = [];
for (let i = 0; i < 5; i++) {
  const t0 = performance.now(), c0 = process.cpuUsage();
  await big.generation();
  const c = process.cpuUsage(c0);
  times.push(performance.now() - t0); cpu.push((c.user + c.system) / 1000);
}
console.log(`one generation, 24 brains x 3 grounds: wall ${times.map((t) => t.toFixed(0)).join(', ')} ms; cpu best ${Math.min(...cpu).toFixed(0)} ms`);
ok(Math.min(...cpu) < 200, 'a generation runs in under 200 ms of CPU time');
console.log(`\nAll ${checks} checks passed.`);

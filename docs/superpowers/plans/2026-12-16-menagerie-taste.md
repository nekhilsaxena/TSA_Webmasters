# The Menagerie, Made Clear: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the Menagerie's raising and proving into a loop the player steers: watch three creatures, pick one, see what the game thinks you want, let them practise, prove the result.

**Architecture:** The rules are pure modules that run in Node and in the page: points (`points.js`), what the picks taught (`taste.js`), practice (`evolve.js`) and the loop itself (`school.js`). The screens only draw that loop. Practice runs in a module worker, or on the page if a worker will not start. The pass-bar script plays the same `school.js` the player does.

**Tech Stack:** Plain JS modules, three.js 0.170.0 (already used), Node for the checks. No new packages.

**Spec:** `docs/superpowers/specs/2026-12-16-menagerie-taste-design.md`

## Global Constraints

- Work in `C:\TSA_Webmasters\.claude\worktrees\menagerie` on `feat/menagerie`. Another session uses the main folder: do not touch it.
- Plain HTML, CSS and JS modules. No build step, no npm packages. Files stay under about 300 lines.
- Colors only from `css/tokens.css`. Sentence case. No `→`, no middle dots, no emoji, no all-caps labels.
- Works at 360px wide with no sideways scroll, by keyboard with visible focus, in Calm mode (`ctx.calm`), without WebGL (`ctx.stage === null`), with no backend and no console errors.
- Points shown as a sign and a number, never by color alone.
- No number appears on a screen that does not explain it.
- Practice never uses the client's scoring. Points decide only what is shown, "It looks ready", and the proving.
- Save key stays `glassbox.menagerie`, `v: 1`. Old saves keep working.
- Commit by path, ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` (CLAUDE.md). Do not push without being asked.
- `node tools/menagerie-check.mjs` passes at the end of every task.

## Review Focus

1. Page closed or reloaded during practice: the pick is kept and at most that one practice is lost (Task 4).
2. A save from before this change, with a creature half raised and letters on the desk: it opens, keeps its brain, starts with no picks (Task 4).
3. "Pick" pressed twice quickly, or again during practice: one pick is recorded (Task 3).
4. Three creatures that all did nothing, or did exactly the same: a pick still works and changes no taste (Tasks 2 and 3).
5. The worker cannot start (old browser, blocked): practice runs on the page without freezing it (Task 3).

## Files

| File | Change |
| --- | --- |
| `js/menagerie/points.js` | New. Points, what a job needs, tally lines, the goal in words; `raw`, `score` and `report` move here from `jobs.js` |
| `js/menagerie/taste.js` | New. Counts, the preference model, the three to show, its plain-words lines |
| `js/menagerie/evolve.js` | Gains `live` and `practise`; loses `createTrainer` in Task 7 |
| `js/menagerie/school.js` | New. One creature's schooling: three to watch, pick, practise, ready, save |
| `js/menagerie/practice.js`, `practice-worker.js` | New. Runs `live` and `practise` in a worker, or on the page |
| `js/menagerie/jobs.js`, `store.js` | First letter, needs, suggestions, thorns, easing; one letter then three; picks saved |
| `tools/menagerie-bar.mjs` | New. The pass bar |
| `js/menagerie/goal.js`, `css/pages/menagerie-goal.css` | New. Goal strip and step list |
| `js/menagerie/raise.js`, `raise-run.js`, `raise-stage.js`, `raise-flat.js` (new) | The loop of picks in 3D, 2D and Calm |
| `js/menagerie/prove.js` | Proving and handing over become one step |
| `desk.js`, `hall-desk.js`, `hall-letter.js`, `design.js`, `bench.js`, `bench-preview.js`, `notes.json`, `js/judge.js`, `CLAUDE.md`, `offline.json` | Follow the new rules |

---

### Task 1: Points

**Files:** Create `js/menagerie/points.js`. Modify `jobs.js` (remove `raw`, `score`, `report` and their helpers), and the imports in `evolve.js`, `prove.js`, `bench.js`, `bench-preview.js`. Test: `tools/menagerie-check.mjs`.

**Interfaces, produced:**
- `points(request, tally) -> number`: forage +1 asked-for, -2 in `request.bad`, -1 other; courier +1 a flag; survey `Math.floor(20 * cells / open)` (+1 for every 5% of the floor); messenger right minus wrong; every job minus `tally.thorns`.
- `needOf(request) -> number`: `request.need`, or for an old save: forage `ceil(target * 6)`, courier `ceil(target * flags)`, survey `round(target * 14)`, messenger 1.
- `isPass(request, averagePoints) -> boolean` (tolerance 1e-9).
- `lines(request, tally) -> [{ id, label, n, value }]`, only where `n > 0`. Ids: food kinds, `flags`, `floor`, `right`, `wrong`, `thorns`. Labels are the plurals players see.
- `gains(before, after) -> [{ id, value }]`: the difference between two `lines()` results.
- `pointsText(v) -> string`: `'3 points'`, `'1 point'`, `'-3 points'`, at most one decimal.
- `goal(request, kinds = []) -> { rules: [{ id, text, value }], need }`, and `goalText(request, kinds) -> string`. `kinds` are the foods at home; one that is neither good nor bad adds the rule "Anything else (-1)". A thorns rule appears when the site has thorns.
- `raw`, `report` as before, with `report` using `isPass`. `score(request, tally)` is now `clamp(points / full, 0, 1)`, full being forage 6, courier `tally.total`, survey 14, messenger `tally.rounds`. Gallery percentages use it.

- [ ] **Step 1: Write the failing checks** in `menagerie-check.mjs`, after the world section:

```js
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
```

- [ ] **Step 2:** Load `points.js` as `S` in the check and run `node tools/menagerie-check.mjs`. Expected: FAIL, module not found.
- [ ] **Step 3:** Write `points.js` and move the three functions. `jobs.js` must not import `points.js`. Goal copy for the other jobs: "Reach the flags in order (+1 each).", "Look over the whole floor (+1 for every 5%).", "Take the door that matches the lamp (+1). The wrong door (-1).", "Thorns (-1)."
- [ ] **Step 4:** Run the check. Expected: `All ... checks passed.`
- [ ] **Step 5:** Commit: "Menagerie: jobs are scored in points".

### Task 2: Taste

**Files:** Create `js/menagerie/taste.js`. Test: `tools/menagerie-check.mjs`.

**Interfaces, produced:** (`Counts` is `{ [id]: number }`, `Pick` is `{ xs: [Counts, Counts, Counts], c: 0|1|2 }`)
- `idsFor(request, grounds) -> string[]`: forage, every food kind on the grounds and the site; otherwise `flags`, `floor`, or `right` and `wrong`; plus `thorns` if any of them has thorns.
- `counts(request, tally) -> Counts`: foods as eaten; flags `flags + near`; floor `8 * cells / open`; right `2 * right + 0.5 * near`; wrong `2 * wrong`; thorns as counted. (Sized so one unit of each weighs about the same.)
- `fit(picks, ids)`, `likes(u)`, `says(u)`: below.
- `trio(list: Counts[], rank: number[]) -> [i, j, k]`, always three different indexes.
- `complaint(request, says) -> string | null`: "The letter says never thistles. It thinks thistles are fine. Pick one that avoids them." For an unwanted good thing: "The letter asks for green berries. It thinks you don't want them. Pick one that eats them."
- `blame(request, tallies, says) -> string | null`: "It ate 4 thistles. Your picks taught it that thistles were fine." Only for a thing that costs points, happened at least twice over the tallies, and whose `says` is not `'no'`; for `'not sure'` the second sentence is "Your picks never showed it that thistles were bad."

- [ ] **Step 1: Write the failing checks:**

```js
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
```

- [ ] **Step 2:** Run the check. Expected: FAIL, module not found.
- [ ] **Step 3: Implement.** The fitting is fixed (the simulations tuned it, and the checks above were run against it):

```js
export const LEAN = 0.3, SLIP = 0.25;                        // a mild liking for everything; 1 pick in 4 may be a slip
const lean = (id) => (id === 'thorns' ? 0 : LEAN);           // nothing to try in a thorn bush
export function fit(picks, ids) {                            // softmax choice model, by gradient ascent
  const u = Object.fromEntries(ids.map((id) => [id, lean(id)]));
  for (let it = 0; it < 400; it++) {
    const g = Object.fromEntries(ids.map((id) => [id, -0.05 * (u[id] - lean(id))]));
    for (const { xs, c } of picks) {
      const d = xs.map((x) => ids.reduce((s, id) => s + (x[id] || 0) * u[id], 0)), m = Math.max(...d);
      const z = d.map((v) => Math.exp(v - m)), Z = z.reduce((a, b) => a + b), p = z[c] / Z;
      const trust = ((1 - SLIP) * p) / ((1 - SLIP) * p + SLIP / 3);
      for (const id of ids) g[id] += trust * ((xs[c][id] || 0) - xs.reduce((s, x, j) => s + ((x[id] || 0) * z[j]) / Z, 0));
    }
    for (const id of ids) u[id] += 0.05 * g[id];
  }
  return u;
}
export function likes(u) {                                   // what practice selects on: dislikes weigh double
  const m = Math.max(0.01, ...Object.values(u).map(Math.abs)), out = {};
  for (const id in u) { const k = Math.tanh((3 * u[id]) / m); out[id] = k > 0 ? k : 2 * k; }
  return out;
}
export function says(u) {                                    // 'yes' | 'no' | 'not sure'
  const k = likes(u), out = {};
  for (const id in u) out[id] = Math.abs(u[id] - lean(id)) < 0.05 ? 'not sure' : k[id] < -0.2 ? 'no' : u[id] > lean(id) && k[id] > 0.2 ? 'yes' : 'not sure';
  return out;
}
```

`trio`: order indexes by `rank`; keep those that did something (any count above 0) if there are at least three; take the highest `2 * max - sum` of its counts, then the highest sum, then the best ranked one left.

- [ ] **Step 4:** Run the check. Expected: pass.
- [ ] **Step 5:** Commit: "Menagerie: a model of the player's taste, learned from picks".

### Task 3: Practice and the school

**Files:** Modify `evolve.js`. Create `school.js`, `practice.js`, `practice-worker.js`. Test: `tools/menagerie-check.mjs`, whose sections 1, 2, 3 and 5 move from `createTrainer` to `practise`.

**Interfaces:**
- Consumes: `points`, `isPass` (Task 1); everything in Task 2.
- Produces, in `evolve.js`:
  - `live({ pop, body, request, grounds, seeds }) -> Promise<Tally[][]>`: every brain in one room per seed (`grounds[i % grounds.length]`), result indexed `[room][brain]`.
  - `practise({ pop, body, request, grounds, likes, seed, gen, rounds = ROUNDS, onRound }) -> Promise<{ pop, gen }>`.
  - Constants `SIZE = 48, POOL = 4, ROUNDS = 18, ROOMS = 3, ELITE = 4, TOURNAMENT = 3`, `MUTATION` unchanged.
  - Both yield to the page after at most 10 ms of work.
- Produces, in `practice.js`: `runner() -> { live, practise, dispose }`, same signatures, using `new Worker(new URL('./practice-worker.js', import.meta.url), { type: 'module' })`. On a worker `error` it repeats the call on the page and stays there.
- Produces, in `school.js`: `createSchool({ body, request, grounds, saved = {}, run = { live, practise } })` with `saved = { brain, elite, picks, gen }`, returning:
  - `watch() -> Promise<{ ground, seed, brains, tallies }>`: the three to show. The same call gives the same three until the next pick.
  - `pick(i) -> boolean`: false, changing nothing, unless the three have been watched and no practice is running.
  - `practise(onRound) -> Promise<{ before, after, ready }>`: points averaged over the same three home rooms, for the best brain before and after.
  - `says()`, `complaint()`, `picks` (number), `best` (brain or null), `home()` (its three-room average), `save() -> { brain, elite, picks, gen }`, JSON-ready.

- [ ] **Step 1: Write the failing checks:**

```js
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
for (let i = 0; i < 4; i++) { const w = await s3.watch(), p = w.tallies.map((x) => S.points(job1, x)); s3.pick(p.indexOf(Math.max(...p))); await s3.practise(); }
ok(s3.says().greenberry === 'yes' && s3.says().thistle !== 'yes' && s3.home() > 0, 'careful picks raise a creature that earns points');
```

Rewrite the moved sections with `practise` and the client's own taste as `likes` (`1` for good, `-2` for bad), keeping each claim: 30 rounds improve a forager by at least 1 point; narrow grounds give a creature that eats the red spikes it never saw; after 60 rounds a messenger with memory averages more points than one without on three seeds; a round of 48 brains in three rooms costs under 400 ms of CPU.

- [ ] **Step 2:** Run the check. Expected: FAIL.
- [ ] **Step 3: Implement.** Rank is the mean over `ROOMS` rooms of the sum of `counts * likes`. Next generation: the `ELITE` best unchanged, then tournament winners mutated. The first pool is `SIZE * POOL` brains (mutations of `saved.brain` if there is one, otherwise random) and is cut to the `SIZE` best by the new likes right after the first pick, before any practice. After practice the best of the 4 elites over 4 further rooms becomes `best`. `ready` means `best` averages the needed points in three more home rooms. `save()` keeps the 8 best brains; loading refills the population with mutations of them, or of `saved.brain` when `elite` is empty (the bench and workbench empty it). Every seed comes from `hashSeed(request.seed, purpose, pick number, room)` with purposes `watch`, `gen`, `check`, `ready`, `home`, and never `prove`.
- [ ] **Step 4:** Run the check. Expected: pass, and the printed learning lines read sensibly.
- [ ] **Step 5:** In the page console on `menagerie.html`, import `practice.js`, run one `practise`, then again with `window.Worker = class { constructor() { throw new Error('blocked'); } }`. Both resolve. A `requestAnimationFrame` counter keeps running in each, with no gap over 100 ms in the second.
- [ ] **Step 6:** Commit: "Menagerie: creatures practise what the picks taught".

### Task 4: The first job, and things arriving one at a time

**Files:** Modify `jobs.js`, `store.js`. Test: `tools/menagerie-check.mjs`.

**Interfaces, produced:**
- `firstRequest(seed) -> Request`, with `first: true` and the FIRST_JOB row below.
- `generateRequest(seed, rep)` adds `need` and `suggest: { body, grounds }`. Twists and tier stop growing at reputation 6; unlocked parts do not. `target` stays until Task 9.
- `fitGround(request, ground) -> ground`: gives courier and surveyor rooms at least 5 thorns and applies the job's easing. Used for the site and for every home ground.
- `EASE = { forage: {}, courier: {}, survey: {}, messenger: {} }`, each with optional `size`, `food` and `need`, filled in Task 5. Starting needs: forage 3, courier 2, survey 7, messenger 1.
- `store.rowOf(served) -> { body, grounds, par }`: true from the second, third and fourth creature.
- `store.homesOf(active) -> ground[]`: its chosen grounds through `fitGround`, or `[request.site]`.
- `store.demoFirst()`: an empty menagerie in memory.
- `active` gains `picks: []` and `elite: []`.

| FIRST_JOB | Value |
| --- | --- |
| Room | `glasshouse`, size 16 by 11, no walls, thorns or water |
| Food | 10 green berries, 6 thistles |
| Needs | 3 points |
| Body | eyes and nose, 6 neurons, legs |
| Client and text | The gardener: "The glasshouse is full of fruit. Raise me something that eats green berries and never touches thistles." |

- Suggested body: the senses of today's `parBody` that are unlocked, `max(6, par.neurons + 2)` neurons, fins for water. Suggested grounds: the site's base ground, then one per twist until there are three: dark `cellar`, thorns `sculpture`, maze `maze`, water `pond`, a new food the first other ground that has it, lookalike `sculpture`.

- [ ] **Step 1: Write the failing checks** (stub `globalThis.localStorage` with a Map):

```js
const f = J.firstRequest(9);
ok(f.need === 3 && f.good.join() === 'greenberry' && f.bad.join() === 'thistle' && f.site.size.join() === '16,11', 'the first job');
localStorage.clear(); let st = St.load();
ok(st.desk.length === 1 && st.desk[0].first, 'a new player gets one letter');
St.update((s) => St.start(s, s.desk[0].id, s.desk[0].suggest.body));
ok(St.load().active.picks.length === 0 && St.homesOf(St.load().active)[0].size.join() === '16,11', 'raised at a copy of the job site');
St.update((s) => St.retire(s, { score: 1, energy: 2 })); st = St.load();
ok(st.desk.length === 3 && st.desk.every((r) => r.need && r.suggest) && st.cases[0].seal === false && st.rep === 1, 'then three letters, and no seal yet');
ok(JSON.stringify([0, 1, 2, 3].map(St.rowOf)) === JSON.stringify([[0, 0, 0], [1, 0, 0], [1, 1, 0], [1, 1, 1]].map(([b, g, p]) => ({ body: !!b, grounds: !!g, par: !!p }))), 'things arrive one at a time');
const old = { v: 1, rep: 4, served: 3, issued: 9, desk: [{ id: 'x', job: 'forage', target: 0.5, client: { name: 'A', role: 'B' } }], cases: [], bests: {}, notes: [],
  active: { request: { ...req0, id: 'y', twists: [], hints: [] }, body, grounds: ['orchard'], brain: B.toJSON(B.brainFor(body, 3)), gen: 12, history: [], train: 0.4, test: null, returned: 0, name: 'Pem' } };
localStorage.setItem('glassbox.menagerie', JSON.stringify(old)); st = St.load();
ok(st.active.brain && st.active.picks.length === 0 && st.desk.length === 3 && st.desk.every((r) => r.need), 'an old save opens: the brain stays, the old letters are replaced');
for (const rep of [0, 3, 6, 14]) for (let i = 0; i < 200; i++) {
  const r = J.generateRequest(i, rep);
  ok(r.suggest.body.senses.every((id) => P.unlocked(rep).includes(id)) && r.suggest.grounds.length >= 1 && r.suggest.grounds.length <= 3, 'suggestions can be followed');
  ok(!['courier', 'survey'].includes(r.job) || (r.site.thorns >= 5 && J.fitGround(r, J.GROUNDS[r.suggest.grounds[0]]).thorns >= 5), 'couriers and surveyors always have thorns to weigh, at home too');
  ok(r.job !== 'messenger' || W.createWorld(r.site, r, i).rounds >= 2, 'a messenger has time for two doors');
}
```

Replace the old expectations that targets rise with reputation: `need` depends only on the job, and reputation 14 averages the same number of twists as reputation 6.

- [ ] **Step 2:** Run the check. Expected: FAIL.
- [ ] **Step 3: Implement.** `load()` fills in missing `picks` and `elite`, drops letters with no `need`, and while `served` is 0 with nothing in progress puts only `firstRequest(hashSeed('desk', 1, 0))` on the desk. `retire` gives a seal only when `rowOf(served).par`.
- [ ] **Step 4:** Run the check. Expected: pass.
- [ ] **Step 5:** Commit: "Menagerie: one clear first job, then one new thing at a time".

### Task 5: The pass bar

**Files:** Create `tools/menagerie-bar.mjs`. Modify `jobs.js` (`EASE`, `TWISTS`, `BASES`) and, only if the first job misses, the constants in `evolve.js`.

**Interfaces:** Consumes `createSchool`, `generateRequest`, `firstRequest`, `points`, `isPass`, `evaluate`. Produces the commands:
- `node tools/menagerie-bar.mjs`: everything, one process per core less one. Prints a table, exits 1 on any miss.
- `node tools/menagerie-bar.mjs <first|forage|courier|survey|messenger|desk> [twist] [careful|slip|random]`: one row.

- [ ] **Step 1: Write the script.** A player watches, picks (`slip`: the most points, but 1 pick in 4 at random), practises, and proves when `ready` in three rooms seeded `hashSeed(seed, 'prove', attempt, room)`; after a fail it goes on. Letters use the suggested body and grounds. 20 players a row, each with their own seed, so their own letter, rooms and creatures. Rows and what they must reach:

| Row | Picks | `slip` | `random` |
| --- | --- | --- | --- |
| First job, 20 seeds | 6 | at least 16 of 20 | under 10 of 20 |
| First job, the one seed every new player really gets (players differ only in their slips) | 6 | at least 16 of 20 | not run |
| Each job on its own (reputation 3 letters with twists removed) | 10 | at least 16 of 20 | under 10 of 20 |
| Each job with each twist it can have, at the reputation that unlocks it | 10 | at least 16 of 20 | not run |
| 40 letters from the desk, reputations 0 to 6 | 10 | at least 32 of 40 | not run |

- [ ] **Step 2:** Run `node tools/menagerie-bar.mjs first slip` and `first random`. Expected: both within the table. The design's simulation is the reference; if this is far off, the port is wrong: compare constants before easing anything.
- [ ] **Step 3: Ease each job in this order: messenger, forage, courier, survey.** Run its plain row, then its twists. While a row misses, apply the next of these and rerun: (1) room 15% smaller, down to 14 by 10; (2) 25% more of the right food, or one flag fewer, down to 3; (3) a milder twist (half the thorns, light 0.5, one pond, `big` at 1.15); (4) need 1 point less, never under 2 for a forager or courier, 5 for a surveyor, 1 for a messenger; (5) `ROUNDS` up to 24, for every job. If `random` reaches 10 of 20, undo the last step and put more of the wrong food, or thorns, in the room instead.
- [ ] **Step 4:** A twist that still misses loses that job in its `jobs` list in `TWISTS`. A job that still misses on its own is removed from `generateRequest`. Record each one, with its numbers, under "The pass bar" in the spec.
- [ ] **Step 5:** Run the whole script. Expected: every row passes, exit code 0. Put its table in the spec in place of the throwaway one.
- [ ] **Step 6:** Run `node tools/menagerie-check.mjs`. Expected: pass.
- [ ] **Step 7:** Commit: "Menagerie: every job passes 4 players in 5".

### Task 6: The goal strip, the desk and the workbench

**Files:** Create `js/menagerie/goal.js`, `css/pages/menagerie-goal.css` (linked from `menagerie.html`). Modify `js/pages/menagerie.js`, `draw.js`, `desk.js`, `hall-desk.js`, `hall-letter.js`, `design.js`, `raise.js` (picker only), `css/pages/menagerie.css`.

**Interfaces:**
- Consumes: `goal`, `goalText`, `pointsText`, `needOf`, `rowOf`, `request.suggest`.
- Produces: `goalStrip(request, { served, current, kinds }) -> HTMLElement` with class `mg-goal`; `stepNames(served) -> string[]`: `Request, Teach, Prove`, then with `Body` after Request from the second creature, and `Grounds` after Body from the third; `foodIcon(kind, size) -> HTMLCanvasElement`, exported from `draw.js` using its own `drawFood`.

- [ ] **Step 1:** Check in `menagerie-check.mjs`: `stepNames(0)` is `Request,Teach,Prove` and `stepNames(2)` is `Request,Body,Grounds,Teach,Prove`. `goal.js` imports the DOM helper, so `stepNames` lives in `store.js` beside `rowOf` and is re-exported. Run: FAIL, then implement, then pass.
- [ ] **Step 2:** In `menagerie.js`, put the strip above the view on `design`, `raise`, `prove` and `bench`. It sits under the title bar; the HUD panels' top offset grows by its height through a CSS variable. Each rule is an icon, the words and the signed points; the step list is at its end. On phones it sticks to the top and the step list wraps under it.
- [ ] **Step 3:** Letters, the opened letter's card and the 3D letter's text say `goalText(request)` instead of a percentage. Par shows only when `rowOf(served).par`, "Probably needs" only when `.body`. The card in progress says what it has been taught ("4 picks so far") instead of generations and scores. Taking the first letter calls `store.start` with the suggested body and goes to `raise`.
- [ ] **Step 4:** The workbench opens with `request.suggest.body` and the line "The client suggests eyes, nose and whiskers." Energy, par and the connection count are hidden until `.par`. The grounds picker appears only from `.grounds`, with `request.suggest.grounds` chosen. The old step lists and target lines in both go.
- [ ] **Step 5:** Serve the worktree on port 8123 and check with a cleared save, then with `served` at 1, 2 and 3, at 1440, 390 and 360 wide: one letter, then three; each row adds only its own new thing; no percentage anywhere; no sideways scroll; no console errors. Look at the screenshots.
- [ ] **Step 6:** Run `node tools/menagerie-check.mjs`, then commit: "Menagerie: the goal stays on screen".

### Task 7: The loop of picks

**Files:** Rewrite `raise-run.js`. Modify `raise-stage.js` (keep `trailLine`, `farOf`, `TRAIL_MAX`; replace `raiseScene`), `raise.js`, `workbench-tags.js`, `css/pages/menagerie-raise.css`. Create `raise-flat.js`. Delete `createTrainer` from `evolve.js`.

**Interfaces:**
- Consumes: `createSchool`, `runner`, `store.homesOf`, `lines`, `gains`, `points`, `pointsText`.
- Produces: `mountRun(el, ctx) -> cleanup`. Two views with one shape, `trioScene(stage, el, body)` and `trioFlat(el, body)`: `{ show(worlds, agentLists, { ghosts }), mark(i), float(i, id, value), frame(dt, t, sees), focus(i | null), dispose() }`. `tags().add()` returns a tag with `remove()`.

- [ ] **Step 1: The states.** `watching`, `picking`, `learned`, `practising`, then `watching` again. One function sets the state, shows that state's panel and moves focus to its heading, inside one polite live region. Copy:

| State | Shows |
| --- | --- |
| watching | Three cards, A, B and C: tally lines ("+3 green berries", "-8 thistles") and the total, changing as it happens. Pick buttons disabled |
| picking | "Which one should the others learn from?" Pick A, Pick B, Pick C, and "Watch again" |
| learned, 1.8 s or "Go on" | "It thinks you want", with each thing's icon, name and yes, no or not sure; then `complaint()` if any |
| practising | "Practising what you taught it", with an unnumbered bar |
| watching again | The line "Before: -3 points. Now: 2 points." above the cards |
| ready | "It looks ready", and "Prove it" is the main button. Before that it is a plain button, from the first pick on |

- [ ] **Step 2: Playback.** The three run in the same room (`watch()`'s ground and seed), each in its own world, 400 steps in 7 seconds by the clock, not by frames. Every 4 steps compare `lines()` and float each gain where the creature stands, rising for 0.9 s. A hidden tab pauses. While practising, the same rooms run 8 creatures each, faint, at eight times the speed.
- [ ] **Step 3: 3D.** Three arenas side by side, 4 units apart, framed between the strip and the cards. Clicking a creature, or the Look closer button on its card, flies to its room; again, or Esc, goes back. Under 48rem one room shows at a time with tabs A, B and C (`role="tablist"`, arrow keys), and all three totals stay visible. "Show what it sees" keeps working.
- [ ] **Step 4: 2D and Calm.** `raise-flat.js` draws three canvases with `drawWorld` and `drawCreature`, and the same floats. In Calm both views show each creature at the end with its whole path and its points left where it earned them; going from one state to the next is instant.
- [ ] **Step 5: Saving.** `store.update` with `school.save()` right after a pick, before practice starts, and again after it.
- [ ] **Step 6: Remove** the curve, generation counter, speeds, "Ride with the best" and their CSS, and `createTrainer`. Run `node tools/menagerie-check.mjs`. Expected: pass.
- [ ] **Step 7: Play it** on a cleared save, reading only the screen. Then check: two quick clicks on Pick record one pick; a reload during practice comes back with that pick; Tab, Enter and Esc do all of it; Calm; `?` with WebGL off (Low performance mode); 1440, 390 and 360 wide; no console errors. A whole loop takes under 20 seconds on this PC.
- [ ] **Step 8:** Commit: "Menagerie: you teach it by choosing".

### Task 8: Proving decides

**Files:** Modify `prove.js`, `store.js` (`retire`), `desk.js` (`nextScreen`), `css/pages/menagerie-prove.css`. Test: `tools/menagerie-check.mjs`.

**Interfaces:**
- Consumes: `points`, `isPass`, `pointsText`, `blame`, `homesOf`, `evaluate`.
- Produces: `nextScreen(active)`: no brain, or sent back, `raise`; otherwise `prove`. `retire(s, { score, energy })` unchanged; `test` and `score` are both the three rooms' average `score()`, `train` the home average.

- [ ] **Step 1:** Checks for `nextScreen` with no brain, with a brain, and with `returned: 1` (move it to `store.js`, re-exported by `desk.js`). Run: FAIL, implement, pass.
- [ ] **Step 2:** One screen: "Three rooms it has never seen", three rooms one after another from seeds `hashSeed(request.seed, 'prove', returned, room)`, points floating as on the raising screen, each room's points and `report()` line, then the average against what the client needs.
- [ ] **Step 3:** The client answers at once. Pass: the plaque, reputation, new parts, and the seal and par lines only when `rowOf(served).par`. Fail: `returned` goes up, `blame()` or else the worst room's `report()`, then "Teach it more" as the main button, with "Change the body" and "Open its brain" only from `rowOf(served).body`.
- [ ] **Step 4:** From `rowOf(served).grounds`, both results show "At home 5 points. Somewhere new 1 point." Notes: `overfit` when home is ahead by 2 points or more and new falls short; `generalize` when new passes and is within 1 point of home; `bias`, `returned` and `seal` as now. Keep both `glassbox:menagerie` events.
- [ ] **Step 5:** Check by hand: a pass on the first job; a fail after picking thistle eaters on purpose, which must say the picks taught it; new rooms on the next try; Calm, flat, 390 wide, keyboard; no console errors.
- [ ] **Step 6:** Commit: "Menagerie: three unseen rooms decide the job".

### Task 9: The bench and the field notes

**Files:** Modify `bench.js`, `bench-preview.js`, `design.js`, `jobs.js`, `data/menagerie/notes.json`, `raise-run.js`, `prove.js`. Test: `tools/menagerie-check.mjs`.

- [ ] **Step 1:** The bench's day score and quick test show points ("The job needs 3 points."). Its buttons become "Save and teach it more" and "Save and prove it". Leaving the bench, or changing the body, saves the brain and empties `elite`, so the next generation grows from that brain and the picks stay.
- [ ] **Step 2:** Remove `target` from `generateRequest` and its last readers. `grep -rn "\.target" js/menagerie tools` shows only `needOf`, its check and `stage/stage.js`.
- [ ] **Step 3:** In `notes.json`: delete `plateau`; add `choices` and `meant` with the spec's exact text; set `evolution` to "Each round copies the creatures that fit your taste best, makes small random changes, and keeps the changes that fit it better. Nobody tells it the rule. It finds one." Show `choices` after the first pick, `evolution` after the first practice, `meant` the first time there is a complaint at three or more picks or `blame()` explains a return.
- [ ] **Step 4:** Check that every `ctx.note('...')` id in `js/menagerie` exists in `notes.json` (a check in `menagerie-check.mjs`). Run it: pass.
- [ ] **Step 5:** By hand: cut a connection, save, teach one more round; the change shows and "It thinks you want" has not moved. Commit: "Menagerie: the bench speaks points, and two new field notes".

### Task 10: The judge tour, the papers and the last look

**Files:** Modify `js/pages/menagerie.js`, `js/judge.js`, `hall-desk.js`, `desk.js`, `CLAUDE.md`, `offline.json`, the spec's status line.

- [ ] **Step 1:** `?demo=first` runs `store.demoFirst()`. The desk then has a "See the full game" link to `menagerie.html?demo=1`, and so does the first pass. `?demo=1` gets a brain, picks and a suggested body that work with the new screens.
- [ ] **Step 2:** Judge stop: url `menagerie.html?demo=first`, text: "The flagship game, with no quiz in it. Read one letter, watch three creatures, and pick the one the others should learn from. The game works out what you want from your picks, the way chatbots are tuned, and real neural networks practise for it. This runs in memory; See the full game opens the workbench and the brain bench."
- [ ] **Step 3:** Update the Menagerie row in `CLAUDE.md` (new files, the loop, both check commands). Run `python tools/offline.py`.
- [ ] **Step 4:** Run `node tools/menagerie-check.mjs` and `node tools/menagerie-bar.mjs`. Expected: both pass.
- [ ] **Step 5:** Every screen at 1440 and 390 wide in four states: normal, Calm, flat, keyboard only. No console errors, no sideways scroll, no unexplained number. Then play from the first letter to a third creature in its case, and walk the judge tour through the Menagerie stop and out the other side: the visitor's own save is untouched.
- [ ] **Step 6:** Commit: "Menagerie: judges start where a new player does".

# The Menagerie, You Step In and Teach: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** While three creatures run, the player clicks to lead one for up to half a second, and that creature learns from it.

**Architecture:** Following a point is a mode of the engine (`world.js`). A new pure module, `nudge.js`, holds the time limits, the recorded lessons, the gradient training and the words. `school.js` takes the run the player really saw, with its lessons, and practice mixes them with random change. The page and the pass-bar script use these same modules; the raise screen only adds input and drawing.

**Tech Stack:** Plain JS modules, three.js 0.170.0 (already used), Node for the checks. No new packages.

**Spec:** `docs/superpowers/specs/2026-12-17-menagerie-nudge-design.md`

## Global Constraints

- Work in `C:\TSA_Webmasters\.claude\worktrees\menagerie` on `feat/menagerie-nudge` (from `origin/main`). Do not touch the main folder. Never use `git stash`.
- Follow mode lasts at most 0.5 seconds. The wait is 3 seconds from the end of any nudge and is shared by all three creatures. Both are fixed, on the player's clock, and stop while the tab is hidden.
- Points earned while following never count. Only the picked creature keeps its lessons.
- Practice never uses the client's scoring.
- Plain HTML, CSS and JS modules. No build step. Files stay under about 300 lines. Colors only from `css/tokens.css`. Sentence case. No arrows, middle dots, emoji or all-caps labels.
- Works at 360px wide with no sideways scroll, by keyboard with visible focus, in Calm mode (`ctx.calm`), without WebGL (`ctx.stage === null`), with no backend and no console errors.
- Save key stays `glassbox.menagerie`, `v: 1`. Old saves keep working.
- Light testing (the owner's wish): `node tools/menagerie-check.mjs` once per task, small simulations, one review per task.
- Commit by path, ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Do not push without being asked.

## Review Focus

1. The pointer is released outside the room or window, or a touch is cancelled: the nudge ends, the wait starts, and the creature is never stuck following (Task 5).
2. The run ends, or the player leaves the screen, in the middle of a nudge: the lesson so far is learned once, or dropped with the run, with no error (Tasks 1 and 5).
3. A creature is taught, another is picked: none of the first one's lessons reach the save or practice (Task 3).
4. A save with picks and no lessons, or lessons recorded for an old body: it opens and practises, and wrong-sized steps are ignored (Task 3).
5. Training on a very short or one-sided lesson never gives NaN or runaway weights (Task 2).

## Files

| File | Change |
| --- | --- |
| `js/menagerie/nudge.js` | New. Time limits, lessons, training, agreement, words. Split the training into `copy.js` if it passes 300 lines |
| `js/menagerie/world.js` | `lead()` and the follow mode inside `step()` |
| `js/menagerie/taste.js` | `fit()` also reads nudges |
| `js/menagerie/evolve.js` | `practise()` ranks by likes and by how well a creature copies the lessons |
| `js/menagerie/school.js`, `design.js` | Picks carry the real run and its lessons; what is saved, and what a new body drops |
| `js/menagerie/raise-run.js`, `raise-nudge.js` (new), `raise-stage.js`, `raise-flat.js`, `raise-cards.js`, `css/pages/menagerie-raise.css` | The screen |
| `tools/menagerie-bar.mjs`, `tools/menagerie-check.mjs`, `tools/menagerie-demo.mjs`, `js/menagerie/demo-brain.js` | Players who nudge, checks, the sample creature |
| `data/menagerie/notes.json`, `js/judge.js`, `CLAUDE.md`, `offline.json` | Note, tour text, file table, offline list |

---

### Task 1: Following a point

**Files:** Modify `js/menagerie/world.js`. Create `js/menagerie/nudge.js`. Test in `tools/menagerie-check.mjs`.

**Interfaces, produced:**

```js
// world.js
lead(agent, point, bite = null)  // point { x, y } in room units, or null to let go. bite: index in world.objects it may eat
// while led, step() pushes onto agent.steps: { x: Float32Array inputs, mem: Float32Array, y: [turn, speed, bite] }
// nudge.js
export const HOLD_MS = 500, WAIT_MS = 3000;
createClock()                    // { press(now) -> boolean, release(now), tick(now) -> 'idle' | 'following' | 'waiting', left(now) -> 0..1 }
thingAt(world, agent, request, point) -> { id, index } | null   // what the point is on
heading(world, agent, request) -> id | null                     // what it was going for, ahead within 5 units
startNudge(world, agent, request, point), moveNudge(nudge, point), endNudge(nudge) -> { yes, no, steps }
```

`id` is a food kind, `flags`, `floor`, `right`, `wrong` or `thorns`, the same ids `taste.js` counts.

- [ ] **Step 1: Write failing checks**
  - An agent led to a point 3 units to its side ends 10 steps later closer to it than it began, and turns at most `MAX_TURN * DT` a step.
  - Led onto a point it has reached, its speed is 0.
  - Led past a thistle with `bite` null, it eats nothing. With `bite` set to that thistle it eats it, `world` shows it gone for that agent, and `agent.tally` is unchanged.
  - A flag, door, thorn or floor cell met while led also leaves `agent.tally` unchanged.
  - A messenger held at the lamp cannot be led: `startNudge` returns null.
  - `createClock`: press at 0 is true; at 499 following; at 500 waiting; press at 3499 false; press at 3500 true. Released at 100: press at 3099 false, at 3100 true.
  - `endNudge` called twice returns the lesson once, then null.
- [ ] **Step 2: Run** `node tools/menagerie-check.mjs`. Expected: fails on the missing exports.
- [ ] **Step 3: Implement.**
  - While led, the action replaces `think()`'s: turn toward the point (clamped), speed 0.7 of the output range, or stopped when within 0.3 units, bite only `bite`. `think()` still runs, so memory cells stay live.
  - Keep points apart by giving the agent a second tally that `act()` writes to while led. Do not subtract afterwards.
  - `steps[].y[2]` is 0.9 when it bit, -0.9 when it passed within reach of a food it was not to bite, and null otherwise (null is not trained).
  - `no` is null when it equals `yes`. Leading a creature away from something, to nothing in particular, gives `yes: null, no: <that thing>`.
- [ ] **Step 4: Run the check.** Expected: all pass, and the timing line for one round is within 10% of before.
- [ ] **Step 5: Commit** "Menagerie: a creature can be led to a point".

### Task 2: Learning from a nudge

**Files:** Modify `js/menagerie/nudge.js`, `js/menagerie/taste.js`. Test in `tools/menagerie-check.mjs`.

**Interfaces, consumed:** lessons `{ yes, no, steps }` from Task 1.

**Produced:**

```js
copy(brain, body, lessons, seed) -> brain      // new brain; the given one is untouched
agree(brain, lessons) -> number                // 0 (nothing alike) .. 1 (does exactly as shown); 0 without steps
learned(request, lesson) -> { text, against: boolean }
fit(picks, ids, nudges = [])                   // taste.js; each nudge is a choice of yes over no, weight NUDGE = 2
```

- [ ] **Step 1: Write failing checks**
  - After `copy` on one 29-step lesson of steady left turns, `agree` is higher than before, and the mean squared error on turn at least halves.
  - The mirrored lesson improves too, though it was never given (nose, eyes and whiskers swap left and right, turn changes sign).
  - One-step lessons, 12 identical lessons and an empty list all give finite weights, none above 20 in size.
  - Cut connections and silenced neurons stay cut and silent.
  - `fit([], ids, [{ yes: 'greenberry', no: 'thistle' }])` likes green berries more than thistles. `fit(picks, ids)` gives exactly what it gives today.
  - `learned` on the first job: green over thistle gives "Learned: green berries over thistles."; green alone "Learned: go to green berries."; nothing "Learned: go this way."; away from a thistle "Learned: keep away from thistles."; thistle over green gives "Learned: thistles are fine. The letter says never thistles." with `against: true`.
- [ ] **Step 2: Run the check.** Expected: fails on the missing exports.
- [ ] **Step 3: Implement.** Plain stochastic gradient descent on both layers with squared error and the engine's `tanh`, 60 passes at rate 0.03 to start (tuned in Task 4). Recorded memory cells count as ordinary inputs. A creature with a memory loop or antennae skips the mirror copy of those inputs only where they have no left and right. Clamp weights to 20.
- [ ] **Step 4: Run the check.** Expected: all pass. `copy` on 4 lessons takes under 15 ms; print the time.
- [ ] **Step 5: Commit** "Menagerie: a creature copies what it was shown".

### Task 3: The school takes lessons

**Files:** Modify `js/menagerie/school.js`, `evolve.js`, `design.js`. Test in `tools/menagerie-check.mjs`.

**Produced:**

```js
school.watch() -> { ground, seed, brains, tallies, xs }       // as now
school.pick(i, run)                                           // run: { brains, tallies, lessons } as the player left them, lessons[k] an array
                                                              // without run: the precomputed one, no lessons (as today)
school.lessons -> number
evolve.practise({ ..., lessons, copyWeight })                 // rank = likes + copyWeight * agree
save() -> adds lessons: [{ yes, no, steps }]
```

- [ ] **Step 1: Write failing checks**
  - Lessons given to creature 0 while creature 1 is picked: `save().lessons` is empty.
  - After a pick with lessons, `save().brain` is the taught brain, so a reload before practice loses nothing.
  - From the second round, `watch()` shows the best creature and two variations of it, and over 20 seeds the best sits in every place at least once.
  - 15 nudges leave 12 saved, the newest, and the JSON of 12 full lessons is under 60 KB.
  - A save without `lessons`, with junk in it, or with steps of the wrong size loads and practises. Wrong-sized steps are dropped, and `yes` and `no` kept.
- [ ] **Step 2: Run the check.** Expected: fails.
- [ ] **Step 3: Implement.**
  - Practice group of 48: the picked creature and 23 random variations of it, then the best 24 of the last group.
  - Round 1 still shows `trio()` from the larger pool. Later rounds show `best` and two `mutate(best, R, { rate: 0.1, scale: 0.6 })`, shuffled by the school's own `rng`.
  - Saved steps keep every second step, rounded to 2 decimals.
  - A new body in `design.js` clears `steps` and keeps `yes` and `no`.
  - `ROUNDS` becomes 12.
- [ ] **Step 4: Run the check.** Expected: all pass. Today's page still works, since `pick(i)` alone is allowed.
- [ ] **Step 5: Commit** "Menagerie: lessons go on with the creature you pick".

### Task 4: The pass bar

**Files:** Modify `tools/menagerie-bar.mjs`, tuning values in `nudge.js`, `taste.js`, `evolve.js`, `school.js`, and `EASE` in `jobs.js`.

**Interfaces, consumed:** everything above. The player steps the real engine with a 7 second run and the real `createClock`.

- [ ] **Step 1: Add the players.**
  - `slip` (ordinary): leads the creature with the most points so far, the same one all run, at the best nearby good thing; one nudge in four goes to a random point; picks that creature, one pick in four at random.
  - `watcher`: never nudges; picks as `slip` does today.
  - `wrong` (first job and foragers): leads to the nearest forbidden food and picks the creature it taught.
  - `random`: random points, random picks.
- [ ] **Step 2: Set the rows.** `slip` at least 16 of 20 on first (6 picks), forage, courier, survey, messenger and desk (10 picks). `random` at most 12 of 20 and not above `slip`. `wrong` at most 2 of 20. `watcher` on the first job below `slip`; on other jobs printed, not judged.
- [ ] **Step 3: Run each job's `slip` row once, then tune once where it misses**, in this order: nudge weight, copy weight, training passes, practice rounds (12 to 18), run length (7 to 12 seconds), then `EASE`. Do not change 0.5 or 3 seconds. If a job still misses after its one tuning pass, stop tuning it and report the numbers.
- [ ] **Step 4: Run the full table once** and paste it into the spec under "The pass bar" with the date.
- [ ] **Step 5: Run the check, then commit** "Menagerie: the pass bar plays with nudges".

### Task 5: Nudging on the screen

**Files:** Create `js/menagerie/raise-nudge.js`. Modify `raise-run.js`, `raise-stage.js`, `raise-flat.js`, `raise-cards.js`, `css/pages/menagerie-raise.css`, `data/menagerie/notes.json`, `offline.json`.

**Interfaces, produced:**

```js
view.roomAt(clientX, clientY) -> { i, x, y } | null   // both views; room units, on the floor
view.led(i, point | null)                              // the gilt line from the creature to the pointer
deck.taught(i, n)                                      // "Taught 1 time"
mountNudge(el, { view, canvas, onStart, onMove, onEnd, clock })  // pointer input, the ring, the wait bar; returns a cleanup
```

- [ ] **Step 1: Input.** Pointer down in a room while `watching` starts a nudge there; capture the pointer. `pointerup`, `pointercancel`, `lostpointercapture`, window blur, a hidden tab, the run's end and leaving the screen all end it through one function. Touch: `touch-action: none` on the room only. A press during the wait pulses the ring.
- [ ] **Step 2: The run.** Drive `startNudge`, `moveNudge` and `endNudge` from `raise-run.js`'s step loop. On release run `copy`, give the brain to that agent (and to the 3D creature, so its network lights match), and collect the lesson. The run the player saw goes to `school.pick(i, run)`.
- [ ] **Step 3: Words and cards.**
  - First run of a new game: "Press and hold in a room. The creature follows your mouse for a moment and learns from it." On touch, "your finger".
  - The learned line sits with the wait bar under the cards, in `aria-live="polite"`, and stays until the next one.
  - The followed card says "Following you", then "Taught 1 time".
  - Until the first pick: "Only the one you pick keeps what you taught it."
  - "Watch again" is "Run it again" and drops this round's lessons and brains.
  - Pressing a room no longer moves the camera, on wide screens or narrow. "Look closer" and the tabs do.
- [ ] **Step 4: Note.** Add `copied` with the spec's exact title and text. Ask for it in `picking`, after the first nudge, before `choices`.
- [ ] **Step 5: Look at it** at 1440 in 3D: nudge toward a berry, past a thistle and onto one; press during the wait; let go outside the window; run it again; pick the taught one; pick another. Then once at 390 and once with no WebGL. No console errors.
- [ ] **Step 6: Rebuild the offline list** with `python tools/offline.py`, run the check, commit "Menagerie: lead a creature with the mouse while they run".

### Task 6: Keyboard, Calm mode and the papers

**Files:** Modify `raise-nudge.js`, `raise-run.js`, `raise-cards.js`, `css/pages/menagerie-raise.css`, `js/judge.js`, `tools/menagerie-demo.mjs`, `js/menagerie/demo-brain.js`, `CLAUDE.md`, both specs.

- [ ] **Step 1: Keyboard.** While watching, 1, 2 and 3 choose a creature (its card is marked, and on narrow screens its tab opens). Holding an arrow key leads it that way on the screen until release or 0.5 seconds; it may bite the nearest thing ahead that way. Arrow keys on the focused tab list keep changing tabs. The keys are named in the first-run line when the last input was a key.
- [ ] **Step 2: Calm mode.** Two buttons, "Run" and "Show the result". "Run" moves the creatures with no floating points, flights, pulses or idle animation, and nudges work. "Show the result" gives today's stills.
- [ ] **Step 3: Rebuild the sample creature** with `node tools/menagerie-demo.mjs`. It must look ready and pass its proving.
- [ ] **Step 4: Papers.** Judge tour text mentions leading a creature. `CLAUDE.md`'s Menagerie row names `nudge.js` and the rule that both limits are fixed. The older spec's "Raising is now a loop of picks" points to the new one. The new spec's status says built, with any missed row.
- [ ] **Step 5: Look at it**: one full round by keyboard, one in Calm mode, one by touch at 390, and the judge tour's stop with the visitor's save unchanged.
- [ ] **Step 6: Run the check, commit** "Menagerie: nudge by keyboard and in Calm mode".

After Task 6: one review of the whole branch, one round of fixes, then ask the owner before pushing.

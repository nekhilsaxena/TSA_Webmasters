# The Menagerie, made clear: you teach it by choosing

Status: approved by the owner on 2026-12-16. Builds on `2026-12-16-menagerie-design.md`, and replaces its raising and proving screens.

## Why

The owner played the 3D game and said: "It's kind of hard to understand what is going on and what exactly the goal is. The visuals look cool and it looks like SOMETHING is happening but it's hard to understand what."

Playing it with no saved game showed why:

- The letter states the goal ("eats green berries, never touches thistles or gold seeds"). The raising screen shows only "Needs 50% at the glasshouse".
- Eaten food just vanishes, so the score seems to move by itself.
- After "Start raising" the player has nothing to decide.
- Par, energy, inputs and connections appear before the player has seen a creature move.
- Many jobs cannot reliably be passed. Automatic raising passed today's starting forager jobs 4 times in 8, and forager jobs at reputation 6 once in 8.

The audience (our reading, which the owner has not corrected): TSA judges and grade 9-12 students who give it a few minutes and should leave understanding how training works.

## Goals

1. At any moment a new player can say what the creature is supposed to do, and whether it is doing it.
2. The player does the training, and what they choose visibly changes what the creature becomes.
3. **At least 4 out of 5 players pass each job** (the owner's bar; measured as described under "The pass bar").

**Non-goals:** new job kinds, new parts, new 3D models, changes to the brain bench beyond the goal strip, changes to the museum hall.

**Anti-goals:** a quiz; a choice with no consequence; a wall of numbers; a pass that arrives whatever you pick.

## Approaches considered

| Way | Trade-off | Verdict |
| --- | --- | --- |
| Your pick becomes the parent of the next generation | Simplest to build. In simulation careful and careless players got nearly the same creature (13% and 13%, random 8%), so picks hardly matter | Rejected on the evidence |
| **The game learns your taste from your picks, and the creatures practise for that** | Picks have consequences, and it is how chatbots are tuned from people's choices. Needs tuning to be passable | **Chosen by the owner**, with the 4 in 5 bar |
| You judge every bite, good or bad | Clearest signal, but repetitive and close to a quiz | Not chosen |

## What the player does

### The goal strip

On every screen from the letter to the result, one strip across the top says the job in words and pictures of the real foods or objects, for example:

`Eat green berries (+1). Never thistles (-2). Needs 3 points.`

Points replace percentages everywhere on the raising and proving screens:

| Job | Points | Needs |
| --- | --- | --- |
| Forager | +1 asked-for food, -2 food the letter forbids, -1 any other food | A whole number, 3 on the first job |
| Courier | +1 for each flag in order | For example 2 points, from 4 flags |
| Surveyor | +1 for every 5% of the floor covered | For example 7 points |
| Messenger | +1 right door, -1 wrong door | For example 1 point, in a room long enough for at least two doors |
| Every job | -1 for each thorn prick, in rooms with thorns | |

Every time a creature scores, the points float up where it happened, as `+1` or `-2` (sign and number, never color alone), and its tally changes.

### Raising is now a loop of picks

```
 Eat green berries (+1). Never thistles (-2).           Needs 3 points
 ---------------------------------------------------------------------
   Creature A          Creature B          Creature C
   [ 3D room ]         [ 3D room ]         [ 3D room ]
   +3 green            +5 green            +1 green
                       -8 thistles
   3 points            -3 points           1 point
   [ Pick A ]          [ Pick B ]          [ Pick C ]

 It thinks you want:   green berries  yes     thistles  not sure
 ---------------------------------------------------------------------
                                              [ Watch again ]
```

1. **Watch three.** Three creatures try the same room, side by side, each in its own copy. It takes about 7 seconds.
2. **Pick one.** "Which one should the others learn from?"
3. **See what it learned.** "It thinks you want" moves for each food or thing: yes, not sure, or no. If that disagrees with the letter, the line says so: "The letter says never thistles. It thinks thistles are fine. Pick one that avoids them."
4. **They practise.** The generation runs on fast-forward under the line "Practising what you taught it". Then one line says what changed: "Before: -3 points. Now: 2 points."
5. **Back to 1**, with three new creatures from the improved generation.

When the best creature averages enough points over three practice rooms, the screen says "It looks ready" and "Prove it" becomes the main button. Proving is allowed earlier, after the first pick.

The first pick comes before any practice. This matters: in simulation, practising first taught creatures to eat everything, which was then hard to undo.

### Proving and handing over become one step

Today there are three test rooms, and then one more room decides the job, so a good creature can fail on one unlucky room. Now three rooms it has never seen decide it, by average points. The client answers at the end: pass, and it goes into its case; fail, and it comes back with the reason in plain words, tied to the picks where possible ("It ate 4 thistles. Your picks taught it that thistles were fine."). Each new attempt uses new rooms.

### Things arrive one at a time

| Creature | New |
| --- | --- |
| First | One letter on the desk: green berries and thistles in a small open room. The body is ready-made (eyes and nose). Straight to the picks |
| Second | Three letters. The workbench: choose the body |
| Third | Choose the grounds (until now it is raised at a copy of the job site) |
| Fourth on | Par, energy and gold seals |

The unlocks by reputation stay as they are. The step list shows only the steps this creature has. Players with a saved game who have already handed over creatures start at the matching row.

### What leaves the raising screen

The generation counter, the training curve, best and average, Watch and Fast, and "Ride with the best". "Show what it sees" stays. Clicking a creature moves the camera closer to it; clicking again, or Esc, goes back.

### Suggestions are part of the game

From the second creature the workbench opens with the body the job calls for already fitted ("The client suggests eyes, nose and whiskers"), and from the third the suggested grounds are already chosen. Players can change both. So the pass bar below describes what a player gets by accepting what they are shown.

### Home against somewhere new

Once the player chooses grounds (third creature on), the result shows two numbers side by side: "At home 5 points. Somewhere new 1 point." This keeps the overfitting lesson and its `overfit` and `generalize` notes.

### Couriers, surveyors and messengers

These have one obvious good thing to do, so without a second thing to weigh, every pick would be the same. Every courier and surveyor room has thorns, so the choice is fast and careless against slow and careful. Messengers already have right and wrong doors.

### Later jobs

Jobs get richer with reputation, not less passable: new foods, mazes, water, dim light, more to weigh in each pick. The bar is the same at every level. Beyond reputation 6 the mix stays at the reputation 6 level. Parts still unlock as they do now, and stay usable in any job.

## The pass bar

The bar is measured by simulated players on the real engine, in a script kept in `tools/` beside `menagerie-check.mjs`:

- **The player:** picks the creature with the most points, but one pick in four is random. This stands for someone who sometimes misreads the screen.
- **What counts as a pass:** the player proves only when the screen says "It looks ready", on three new rooms each time. If that fails they go on picking and may prove again. They pass if any proving within the pick limit succeeds.
- **The bar:** with the suggested body and grounds, at least 80% of 20 players pass. The first job: within 6 picks. Each kind of job on its own, and each kind with each single twist it can have: within 10 picks. Then 40 letters drawn from the real desk at reputations 0 to 6, which covers combined twists: at least 80% overall.
- **The check that picks matter:** players who pick at random pass less than half the time, for every kind of job.
- The full script is slow, so it can also run one job at a time.

Throwaway simulations before this design (12 rounds of practice between picks unless a row says otherwise, 48 creatures):

| Job | Careful players | One pick in four random | Random |
| --- | --- | --- | --- |
| **The new first job, by the rule above, 6 picks: 10 green berries, 6 thistles, 3 points, 18 rounds** | 19 of 20 | 17 of 20 | 7 of 20 |
| Today's starting couriers | 8 of 8 by pick 2 | 5 of 8 | not run |
| Today's starting foragers, 24 rounds between picks | 7 of 8 by pick 5 | 4 of 8 | not run |
| Today's messengers at reputation 3 | 4 of 8 by pick 6 | 4 of 8 by pick 6 | not run |
| Today's foragers at reputation 6, 24 rounds | 1 of 8 | not run | not run |
| Surveyors | not run | not run | not run |

So the first job meets the bar with little to spare, and later jobs do not meet it yet. Jobs that miss it are made easier until they meet it: smaller rooms, more of the right food, milder twists, fewer points needed, more practice between picks, in whatever mix keeps the job recognizable. A kind of job or twist that still misses it is not offered. Saving messengers comes first, because memory is the one idea no other job teaches; a twist is the first thing to go.

Only the first-job row uses the rule above. The others are a little kinder: they counted a pass once the best creature met the target over the same three unseen rooms, checked after every pick. The first job, and the couriers with slips, used the forgiving way of learning described below; the rest used an earlier, less forgiving one.

## How it learns (what the simulations settled)

- What a creature did becomes a few counts (each food eaten; flags; floor covered; right and wrong doors).
- The game fits a like or dislike for each count that best explains all the picks so far: a preference model, the idea behind tuning chatbots on human choices.
- It starts with a mild liking for everything, so creatures try things.
- It assumes about one pick in four is a slip, so one bad pick cannot spoil a creature.
- Practice selects on those likes and dislikes only. It never uses the client's real scoring; that decides only the points shown, "It looks ready", and the proving.
- The three shown are chosen to make the pick informative: the most single-minded eater, the biggest eater, and the next best.
- The first three come from a larger pool (four times the generation), so there is something worth choosing.

## Field notes

Two new ones, in the same voice as the others:

- After the first pick: "It learns from your choices. You never wrote a rule. It guessed one from what you picked. Chatbots are tuned from people's choices in the same way."
- The first time its taste disagrees with the letter after three or more picks, or it is sent back for that reason: "You got what you picked. It did what your choices taught, not what you meant. Saying what we really want is one of the hard problems in AI."

`evolution` now appears after the first practice, and says the changes kept are the ones that fit your taste best, not the ones that "score higher". `plateau` goes, since there is no curve.

## Constraints

- The rules in `CLAUDE.md`: plain modules, files under about 300 lines, works at 360px, keyboard and screen reader, Calm mode, no console errors, no backend.
- **Phones:** one creature at a time with A, B and C tabs, and the three tallies always visible.
- **Calm mode:** no replay. Each creature is a still with its path drawn and its points marked where it earned them.
- **Without WebGL or in Low performance mode:** the same loop with three 2D pictures.
- The page never freezes during practice. On the development PC, 12 rounds of 48 creatures took about 2 seconds.
- Saved games keep working. A creature in progress keeps its brain and starts with no picks. Picks and learned tastes are saved with the creature, so leaving mid-way loses at most one unfinished practice.
- The brain bench still works between raising and proving, and coming back keeps what the creature was taught.
- The judge tour opens the first job, in memory only, so judges start where a new player does. After it, or from a link on the desk at any time, "See the full game" opens the existing sample (`?demo=1`) with its cases, workbench and brain bench. The tour's text changes to match.
- Gallery plaques keep their percentages. The brain bench's two score labels change to points, to match the strip.
- `menagerie-check.mjs` expects targets that rise with reputation and more twists later; those expectations change to match this design.

## Done when

1. The pass-bar script and `node tools/menagerie-check.mjs` both pass.
2. A new player can go from the first letter to a creature in its case without meeting a number that is not explained on that screen.
3. All of it works at 1440 and 390 wide, by keyboard, in Calm mode and without WebGL, with no console errors.

## Left to the builder

File layout, how practice is kept off the main thread, the exact tuning numbers, the wording of small labels, camera positions, how each job is eased to meet the bar, and how the points float.

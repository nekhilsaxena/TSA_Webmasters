# The Menagerie: design and module contract

Dec 16, 2026. The flagship game of Glassbox. This file is the shared contract for everyone building a piece of it: keep to the names and shapes here, and if you must change one, say so in your report.

## What it is

A gallery through a new door off the rotunda, lined with glass cases. Each case holds a small creature with a real tiny neural network for a brain, which you can watch light up as it acts. The game never ends: requests for creatures keep arriving and get harder, and every creature that succeeds joins your gallery.

It is the first Glassbox game with no quiz. Every lesson is something you do to a creature and then watch play out.

**One round:** a request comes in, you choose the body (body parts are brain parts), raise it on grounds you pick (its training data) while evolution tunes its brain, prove it on an arena it has never seen (held-out test), hand it over (the job). If it fails, it is sent back; you heal it on the brain bench (rewire it, change its body, raise it again on better grounds).

What each part teaches, without saying it as a question:

| Thing you do | Idea it teaches |
| --- | --- |
| Pick body parts | Architecture: each part is a kind of input or brain structure (eyes = features, memory = recurrence, antennae = attention) |
| Pick neuron count | Model size: bigger is not free (energy), smaller can be enough (par) |
| Pick raising grounds | Training data: a creature only learns what its grounds show it; narrow grounds give bias and overfitting |
| Watch evolution | Training: random changes kept when they score better (neuroevolution) |
| Prove it | Train score vs test score; overfitting is the gap |
| Hand it over | Deployment on new data; failure reports name what went wrong |
| Brain bench | Interpretability and debugging: see which inputs drive which actions, cut or flip connections, silence a neuron |

**Field notes** (one-time plaques) name an idea the first time the player causes it, for example the first time train score is far above test score: "It aced the grounds it grew up on and failed somewhere new. That gap is called overfitting." Short, never a question.

## Calls already made

- One saved menagerie per browser (`localStorage` key `glassbox.menagerie`). No backend.
- Each request has a par (fewest neurons, least energy); beating it earns a gold seal. Best results are kept.
- Field reports from creatures already handed over and fairness-trap requests come later, not now.
- Works with no internet, at 360 px wide with no horizontal scroll, by keyboard, in Calm mode (no motion; the sim still runs but nothing decorative animates), with no console errors.
- 2D canvas game on its own page, `menagerie.html`, inside the normal site shell (header and footer). No libraries.
- The 3D museum gets a door in the rotunda's north-west wall (mirroring the Undercroft door in the north-east) into a short gallery of glass cases; clicking a case opens `menagerie.html`. The page's Exit returns to `index.html?view=menagerie`.
- Wing color: wing 7, peridot olive, `--wing-7` in `css/tokens.css`, `[data-wing="7"]`.

## Files and owners

```
menagerie.html                   page (shell header/footer, data-page="menagerie", data-wing="7")
js/pages/menagerie.js            boot + screen router + field-note plaques
css/pages/menagerie.css          page layout, shared game UI (buttons, meters, screen frame)
css/pages/menagerie-<screen>.css one per screen, owned by that screen's builder
data/menagerie/notes.json        field notes
js/menagerie/
  rng.js       seeded random
  parts.js     body part catalog, sensors, input labels
  brain.js     the neural network
  world.js     arenas, physics, eating, per-agent tallies
  jobs.js      job types, foods, grounds, request generator, scoring, reports, names
  evolve.js    evaluation and the evolution trainer
  draw.js      canvas drawing of arenas, creatures, mini brains, palette
  store.js     saved state
  desk.js      screen: request cards (shown in the hall)
  design.js    screen: choose the body
  raise.js     screen: pick grounds, watch evolution
  prove.js     screen: proving, hand-over, result
  bench.js     screen: the brain bench
  gallery.js   screen: the hall of glass cases, and one case inspected
js/museum/menagerie-hall.js      the 3D door and gallery (plus small edits in layout.js, walkmap.js, nav.js, halls.js, main.js)
```

Every file stays under about 300 lines; split a file in two rather than grow it.

## Core engine contract

### Units

Arenas are measured in metres-ish units. Default arena 24 × 16. Creature radius 0.45. Fixed time step `DT = 0.05` s. An episode is `STEPS = 400` steps (20 s). Max speed 3 units/s, max turn 3 rad/s.

### `rng.js`

```js
export function rng(seed)        // mulberry32; returns () => number in [0, 1)
export function hashSeed(...parts) // strings/numbers to a 32-bit int seed
```

### `parts.js`

```js
export const PARTS = {
  nose:     { name: 'Nose', unlock: 0, cost: 0.2, teach: '...', inputs: 3 },   // smell: sin, cos of angle to nearest food (relative to heading), strength
  eyes:     { name: 'Eyes', unlock: 0, cost: 0.6, teach: '...', inputs: 20 },  // 5 rays over 120 degrees; per ray: nearness, red, green, blue of what it hits (walls are grey)
  whiskers: { name: 'Whiskers', unlock: 0, cost: 0.1, teach: '...', inputs: 2 }, // touching a wall or hazard on the left, on the right
  memory:   { name: 'Memory loop', unlock: 3, cost: 0.4, teach: '...', inputs: 3 }, // last step's first 3 hidden activations fed back in
  antennae: { name: 'Antennae', unlock: 6, cost: 0.8, teach: '...', inputs: 7 },  // attention over objects within 5 units (see below)
  fins:     { name: 'Fins', unlock: 4, cost: 0.3, teach: '...', inputs: 0 },     // can cross water (slowly); legs cannot
};
export const SENSE_ORDER = ['nose', 'eyes', 'whiskers', 'antennae', 'memory']; // input vector order
export const OUTPUTS = ['Turn', 'Speed', 'Eat'];                                 // turn in -1..1, speed 0..1, eat when > 0
export const NEURONS = { min: 2, max: 16, cost: 0.1 };                          // hidden neurons; energy per neuron per second
export function inputCount(body)
export function inputLabels(body)     // e.g. ['Smell: to the side', 'Smell: ahead', 'Smell: strength', 'Eye 1: near', 'Eye 1: red', ...]
export function energyCost(body)      // energy per second: 1 base + parts + neurons
export function sense(agent, world, brain) // fills and returns the agent's input Float32Array; antennae also store agent.attn = [{ obj, w }]
export function unlocked(rep)         // ids of parts unlocked at this reputation
```

A **body** is `{ senses: ['nose', 'eyes'], neurons: 6, move: 'legs' | 'fins' }`. Every body has at least one sense.

**Antennae** (a real attention step): the brain carries a query vector `q` (length 5, evolved with the weights). Each object within 5 units has features `f` (5 numbers: red, green, blue, spiky, size) and a relative position. Score `s = q · f - 0.3 * distance`; weights `w = softmax(s)`. Inputs: the weighted relative position (side, ahead), and the weighted features (5). `agent.attn` keeps the weights for drawing.

### `brain.js`

```js
export function createBrain(nIn, nHid, nOut, { memory = 0, query = false, seed })
// -> { nIn, nHid, nOut, nMem, w1: Float32Array((nIn + nMem + 1) * nHid), w2: Float32Array((nHid + 1) * nOut),
//      cut1: Uint8Array(w1.length), cut2: Uint8Array(w2.length),  // 1 = connection cut on the bench
//      off: Uint8Array(nHid),                                      // 1 = neuron silenced on the bench
//      q: Float32Array(5) | null }
export function think(brain, inputs, state) // state = { mem: Float32Array(nMem), act: { in, hid, out } }; tanh hidden, tanh outputs; returns state.act.out
export function newState(brain)
export function mutate(brain, rand, { rate = 0.1, scale = 0.5 }) // returns a mutated copy; cut connections stay cut
export function clone(brain)
export function resize(brain, body, rand)   // keep what fits after a body or neuron change; new weights small and random
export function toJSON(brain) / fromJSON(obj) // plain arrays rounded to 3 decimals
export function connections(brain)        // [{ layer: 1|2, from, to, w, cut }] for drawing and the bench
```

Weight layout: `w1[i * nHid + j]` connects input i (inputs first, then memory cells, then the bias as the last row) to hidden j. `w2[j * nOut + k]` connects hidden j (bias as the last row) to output k.

### `world.js`

```js
export const DT = 0.05, STEPS = 400;
export function createWorld(ground, request, seed)
// -> { w, h, light, seed, objects: [{ id, kind, x, y, r, feat, alive }], walls: [{ x, y, w, h }], water: [{ x, y, r }],
//      thorns: [{ x, y, r }], goals: [{ x, y, r, order }], cells: { n, seen }, t: 0 }
export function createAgent(body, brain, world, rand) // -> { x, y, heading, speed, energy, body, brain, state, inputs, tally, attn }
export function step(world, agents)   // sense, think, act, move, collide, eat; bookkeeping into agent.tally
// lead(agent, point|null, bite): while set, the agent steers toward the point instead of its brain (see the nudge spec)
// tally = { eaten: { [kind]: n }, flags: n, thorns: n, cells: n, energy: n, bumps: n }
```

Food eaten is removed only for the agent that ate it (each agent keeps its own `eaten` set), so a whole population can share one arena.

### `jobs.js`

```js
export const FOODS = {   // feat = [red, green, blue, spiky, size]
  redberry:   { name: 'Red berry',    color: [0.85, 0.2, 0.2],  feat: [...], spiky: 0, size: 0.5 },
  blueberry:  ..., greenberry: ..., goldseed: ..., redspike (red but spiky), bluecap (a blue mushroom), ...
};
export const JOBS = {
  forage:  { name: 'Forager', verb: 'eat the right food', needs: [] },  // score = good eaten - 2 x bad eaten, normalised
  courier: { name: 'Courier', verb: 'reach the flags in order', needs: [] },
  survey:  { name: 'Surveyor', verb: 'cover the whole room', needs: ['memory'] },
  guard:   { name: 'Guard', verb: 'keep pests off the plinth', needs: [] }, // optional; may come later
};
export const GROUNDS = { // places to raise a creature; each a ground spec
  orchard: { name: 'The orchard courtyard', blurb: '...', size: [24, 16], light: 1, foods: { redberry: 10, blueberry: 6 }, walls: 0, water: 0, thorns: 2, layout: 'open' },
  cellar:  { ... light: 0.35 ... }, maze: { layout: 'maze' }, pond: { water: 3 }, market: { many kinds }, hall: { open, empty }, ...
};
export function generateRequest(seed, rep)
// -> { id, seed, tier, client: { name, role }, job, good: ['redberry'], bad: ['blueberry', 'redspike'],
//      text: 'Short request in the client's voice', hints: ['The cellar is dark this time of year'],
//      site: groundSpec,           // the job site; proving and hand-over use fresh seeds of it
//      target: 0.6,                // job score needed to pass
//      par: { neurons: 4, energy: 2.2 } }
export function score(request, tally) // job score 0..1
export function report(request, tally) // one or two short sentences on what happened, e.g. 'It ate 5 red berries and 4 red spikes. It never learned spikes were bad.'
export function nameCreature(seed)    // e.g. 'Pemberly'
```

Requests get harder with reputation: higher tiers add twists the obvious grounds do not cover (a food kind the suggested grounds never show, darkness, water, walls, a bigger room). The request text and hints give fair warning, so a careful player can pick grounds that cover the twist.

### `evolve.js`

```js
export function evaluate(brain, body, request, ground, seed) // one episode -> { score, tally }
export function createTrainer({ body, request, grounds, seedBrain = null, size = 24, seed })
// -> { gen, history: [{ gen, best, mean }], best: { brain, score }, population,
//      async generation(),   // runs one generation (each brain on one episode per chosen ground, score averaged), yields to the page
//      prove(n = 3) }        // the best brain on n fresh seeds of request.site -> { score, tallies }
```

Elitism: the top 4 survive unchanged; the rest are mutated copies of tournament winners. A generation with 24 brains and up to 3 grounds should take well under 200 ms.

### `draw.js`

```js
export function palette()                       // reads CSS variables once: marble, ink, gilt, wing, food colors from FOODS
export function drawWorld(ctx, world, view, opt) // view = { scale, ox, oy }; floor, walls, water, thorns, goals, food not eaten by opt.agent
export function drawCreature(ctx, agent, view, { ghost = false, rays = false, attention = false, glow = 0 })
// the body shows its parts: eye dots, whiskers, antennae, fins; ghost = faint population member
export function drawBrain(ctx, brain, state, rect, { labels = false })  // a compact live network for cases and cards
export function fit(canvas, world)              // -> view that fits the arena into the canvas at devicePixelRatio
```

### `store.js`

```js
export function load()   // -> state, migrating or starting fresh
export function save(state)
export function update(fn) // load, fn(state), save, notify
export function onChange(fn)
// state = {
//   v: 1, rep: 0, served: 0,
//   desk: [request, request, request],     // always three open requests (refilled with generateRequest)
//   active: null | { request, body, grounds: ['orchard'], brain, gen, history, train, test, returned },
//   cases: [creature],                     // creature = { id, name, body, brain, request: { id, client, job, text }, train, test, job, seal, gen, born }
//   bests: { [job]: { neurons, energy, score } },
//   notes: ['overfit', ...]                // field notes already shown
// }
export function refillDesk(state)
export function retire(state, creature) // moves a handed-over creature into the cases
```

Reputation: +1 for a pass, +1 more for a gold seal (at or under par on neurons and energy). Parts unlock by reputation (see `PARTS`).

## Screen contract

`js/pages/menagerie.js` owns routing. Each screen module default-exports:

```js
export default function mount(el, ctx) {
  // el: an empty element to render into
  // ctx = { store, go(screen, params), params, note(id), calm: boolean }
  return () => {}; // cleanup: stop loops, timers, listeners
}
```

Screens: `hall` (gallery + desk), `design`, `raise`, `prove`, `bench`, `case`. The router reads `?screen=` and screen params from the URL so each screen can be opened directly while testing, with `?demo=1` loading a sample state (`store.demo()`).

`ctx.note(id)` shows a field note plaque once (ids in `data/menagerie/notes.json`).

## Look

Glassbox's identity applies: marble and ivory reading surfaces, walnut chrome, gilt trim, Cinzel for carved titles, Libre Caslon Text for reading, Libre Franklin for small UI. Colors only from `css/tokens.css` variables (canvas code reads them through `draw.palette()`). Sentence case, no emoji, no all-caps, no arrows on buttons. Motion from `js/motion.js` only, saying where something came from. Arenas are drawn as museum spaces seen from above (parquet, marble, garden beds), not as a sci-fi grid.

Creatures are drawn in code, small and charming, and their parts are visible, so a player can tell a creature's senses at a glance.

## Not now

Field reports after hand-over, fairness traps, the daily specimen, sharing creatures between visitors, sound.

## The 3D rebuild (Dec 16, 2026)

The Menagerie is a 3D game: every screen is a set on one three.js stage, and the screen's DOM is a slim HUD over it. The engine (`rng`, `parts`, `brain`, `world`, `jobs`, `evolve`, `store`) does not change. The look is the design canvas "The Menagerie in 3D": glass-bodied creatures with their network glowing inside, walnut, marble and gilt furniture, and the camera flying between sets.

### Stage modules (`js/menagerie/stage/`)

```js
// stage.js: one renderer for the page (made in js/pages/menagerie.js, passed to every screen as ctx.stage; null without WebGL)
stage.set                    // THREE.Group: build the screen's scene in here; cleared (and freed) on every screen change
stage.light({ from, at, size, key, fill, env, bg, fog })   // key light, fill, background for this set
stage.fly({ pos, look, fov }, ms)  // camera flight (cuts in Calm mode); resolves on arrival
stage.orbit(on, { yaw, pitch, dist })  // let the visitor drag to look around the current pose
stage.pickable(obj, click, hover)  // clicks and hover on 3D objects; returns off()
stage.onFrame((dt, t) => {})       // per-frame work; returns off(); cleared on screen change
stage.tween(ms, (e) => {})         // eased 0..1 animation; resolves at the end; immediate in Calm mode
stage.describe(text)               // the canvas's aria-label: say what the scene shows
stage.THREE, stage.camera, stage.canvas, stage.calm

// look.js
prop(name, { tint })   // a Blender prop group (code stand-in until models/menagerie-*.glb arrives). Names:
                       // desk letter seal lamp inkwell quill | workbench turntable tray plinth magnifier tweezers |
                       // vitrine vitrine_glass door lamppost palm mound bush wallunit hedge | berry seed spike cap thistle
                       // tint by material name: seal_wax, door_paint, lamp_globe, berry_skin
food(kind, r), MAT (walnut gilt marble ivory ink dark moss paper glass), skin(tint, ghost), glow(color, intensity), floorTexture(kind)

// creature.js
createCreature(body, { tint, ghost, size, brain }) // -> { group, place(agent), light(act), setBrain(brain), animate(dt, t), speed, dispose() }
// front is local +x; place(agent) puts it at (agent.x, 0, agent.y) facing agent.heading and lights its beads from agent.state.act

// arena.js
createArena(world)  // -> { group, size, follow(agent), update(agent), rays(agent, on), pose(scale), lighting(), dispose() }
// arena.group is centred on the origin; add creature groups to it (world coordinates inside)
```

Each prop's origin is the middle of its base, front toward +z, in metres. Desk and workbench tops are at y = 0 (legs go down). The vitrine's floor is at y = 0.84 inside 1.9 x 1.1 x 1.3 of glass. The turntable's top is at y = 0.07, the plinth's at 0.12, the tray's wells at 0.095 in a 2 x 3 grid at x = +-0.25, z = -0.6, 0, 0.6.

### HUD

The page is one play area (`.mg-play`): the stage fills it, the title bar floats at the top, and each screen's `el` is a full overlay whose children are HUD panels: `.mg-hud` plus a corner `.mg-hud--tl | --tr | --top | --bl | --br | --bottom` (walnut glass, gilt edge, light text), `.mg-hud__kicker`, `.mg-hud__title`, `.mg-hud__text`, `.mg-hint` for a one-line instruction, `.mg-label` for a name tag that follows a 3D object. Below 48rem the stage sits on top and the HUD panels stack under it as ordinary panels. Keep HUD panels small: the scene is the screen. Buttons use the site's `.btn` classes.

### Rules for every screen

- The main way to act is in the scene (click a letter, a part in the tray, a creature, a connection). Every scene action also has a HUD button or control, so the game works by keyboard and screen reader.
- Without WebGL (`ctx.stage` is null) the screen still works: it shows its 2D picture from `draw.js` in a HUD panel.
- Calm mode: no camera flights or decorative motion (the stage already cuts and lands tweens at once); the simulation still runs.
- Motion says where something came from: a letter lifts and unfolds from the desk, a part flies from the tray to the body, losers fade, the camera flies through to the next set.
- Free what you make: dispose creature rigs and arenas in the screen's cleanup (the stage frees `stage.set` itself).

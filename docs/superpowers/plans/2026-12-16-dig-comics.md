# Dig comics Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Comic tab's SVG clip-art with 3D dioramas: a four-person survey crew built in Blender, posed in six Blender dig sets, each panel a camera shot, with all 34 comics rewritten as digs.

**Architecture:** Pure rules (`js/learn/dig/rules.js`, `pose.js`) define and check the comic data and are tested in node. Blender scripts build `models/dig-crew.glb` and `models/dig-<set>.glb` with a fixed node-name contract, checked in node by reading the GLB JSON chunk. A three.js stage (`js/learn/dig/`) loads one comic's set and the crew, places and poses the cast per panel and moves the camera; the existing comic shell (`comic.js`) and bubble layout (`comic-stage.js` `layoutWords`) stay, fed head positions projected from 3D.

**Tech Stack:** Plain ES modules, three.js 0.170.0 from the importmap (GLTFLoader + DRACOLoader), Blender 5.3 Python (`blender/models/common.py`), node for checks.

**Spec:** `docs/superpowers/specs/2026-12-16-dig-comics-design.md`

## Global Constraints

- No framework, no build step, no npm packages. three.js only via the importmap `three@0.170.0`; Draco decoder `https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/`.
- Each JS file under about 300 lines.
- Every GLB at most 400 KB; Draco + WebP via `common.export()`.
- Blender: `"C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --python blender/models/dig.py -- <target>`.
- The world is not the Undercroft: no iron, brass or turquoise; warm lantern ochre, walnut timber, amethyst crystal. Geode's eye is gold. Mica's overalls are sapphire.
- Sentence case, no emoji, no `→` on buttons, no middle-dot strings. CSS colors only from `css/tokens.css`.
- Bubbles are live HTML text, 20 words or fewer; 4–6 panels per comic; at most three cast per panel; at most two sets per comic.
- Calm Mode or reduced motion (`isCalm()`): cuts only, no idle motion. Low performance mode (`get('performance') === true` from `js/settings.js`): each panel drawn once, pixel ratio 1.
- Every page works at 360px wide, keyboard focus visible, no console errors.
- When anything under `js/learn/` or `css/learn.css` changes, bump `LEARN_V` in `js/panel.js` and the `?v=` strings in `lesson.js` and `comic.js` (and the new dig imports) to the same new value.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; branch `feat/dig-comics`.

## Review Focus

1. **Leaving mid-move:** switching Learn tabs, closing the room or hiding the page while the camera glides. Expect the render loop to stop, `glassbox:comic` `{ live: false }` to fire, and the museum on `index.html` to draw again, with no console errors. Pinned in Task 5 Step 6.
2. **Fast navigation:** holding an arrow key, End then Home, or clicking filmstrip thumbs quickly. Expect the camera to end on the last panel asked for, with that panel's bubbles and nothing from earlier panels. Pinned in Task 4 (sequence token) and Task 5 Step 6.
3. **Narrow screens (360px):** expect the 16:10 canvas to fit, bubbles to go under the picture (the existing `w < 540` rule), and no horizontal scroll. Pinned in Task 5 Step 6.
4. **No 3D or a missing model:** expect the tab to open on "Read it as text" with the note, and no console errors (one `console.warn` allowed). Pinned in Task 5 Step 6.
5. **Comic data mistakes** (old-shape comics on this branch, a speaker not in the cast, an unknown set): expect `checkComic` to report them and the tab to fall back to text instead of throwing. Pinned in Task 1 tests and Task 5 Step 6.

---

### Task 1: Comic rules and their checker

**Files:**
- Create: `js/learn/dig/rules.js`, `js/learn/dig/pose.js`, `tools/comic-check.mjs`

**Interfaces:**
- Produces (`rules.js`, no three.js imports):
  - `CREW = { pip: 'Pip', mica: 'Mica', flint: 'Professor Flint', geode: 'Geode' }`
  - `SETS = { trench: 'The trench', cave: 'The crystal cave', fossils: 'The fossil gallery', camp: 'The survey camp', drill: 'The core drill', assay: 'The assay bench' }`
  - `NAMED_MARKS = { trench: ['ladder'], cave: ['pool'], fossils: ['case'], camp: ['desk'], drill: ['rig'], assay: ['bench'] }`
  - `SHOTS = ['wide', 'medium', 'close', 'over', 'low', 'top']`, `MOODS = ['happy', 'confused', 'thinking', 'surprised', 'worried', 'proud']`, `POSES = ['idle', 'wave', 'point', 'shrug', 'hold', 'dig']`
  - `MOOD_POSE = { happy: 'wave', confused: 'shrug', thinking: 'hold', surprised: 'idle', worried: 'shrug', proud: 'point' }`
  - `setOf(comic, i) -> string` (panel `set`, else comic `set`)
  - `castOf(panel) -> [{ who, mood, pose, mark }]` (mark defaults: one cast `center`; two `left`, `right`; three `left`, `center`, `right`; pose defaults from `MOOD_POSE`; mood defaults `happy`)
  - `wordsIn(panel) -> number` (words in every `say` text plus the caption)
  - `checkComic(comic) -> string[]` (empty when valid; each message names the panel as `panel 3: ...`)
- Produces (`pose.js`, no three.js imports):
  - `POSE_RIG[pose] -> { armL: [x, y, z], armR: [x, y, z], head: [x, y, z], tool: null | 'hold' | 'dig' }` (Euler radians in three.js axes, applied to the `<who>-arm-l`, `<who>-arm-r`, `<who>-head` nodes)
  - `TOOLS = { pip: { hold: 'pip-lamp-hand', dig: 'pip-pick' }, mica: { hold: 'mica-tablet', dig: 'mica-probe' }, flint: { hold: 'flint-loupe', dig: 'flint-hammer' } }`
  - `lookFor(who, mood) -> { face: string } | { eye: number, glow: number, tilt: number }` (people: `{ face: '<who>-face-<mood>' }`; Geode: eye color as a hex number, glow 0..1, tilt radians)

- [ ] **Step 1: Write the failing tests** in `tools/comic-check.mjs` (same style as `tools/menagerie-check.mjs`: `node:assert/strict`, an `ok()` counter). Fixture assertions:

```js
const good = { title: 'T', set: 'trench', panels: Array.from({ length: 4 }, () => ({ cast: [{ who: 'pip', mood: 'confused' }, { who: 'geode' }], say: [{ who: 'pip', text: 'Why does the rock change colour?' }] })) };
ok(R.checkComic(good).length === 0, 'a good comic passes');
ok(R.castOf(good.panels[0])[0].mark === 'left' && R.castOf(good.panels[0])[1].mark === 'right', 'two cast default to left and right');
ok(R.castOf(good.panels[0])[0].pose === 'shrug', 'pose comes from mood');
ok(R.setOf({ set: 'trench', panels: [{}, { set: 'cave' }] }, 1) === 'cave', 'a panel may override the set');
const bad = (f) => { const c = structuredClone(good); f(c); return R.checkComic(c); };
ok(bad((c) => c.panels[0].say[0].who = 'flint').some((e) => /panel 1/.test(e)), 'a speaker must be in the cast');
ok(bad((c) => c.panels[1].say[0].text = 'word '.repeat(21).trim()).length === 1, 'bubbles are 20 words or fewer');
ok(bad((c) => c.panels.length = 3).length === 1, 'at least 4 panels');
ok(bad((c) => c.panels.push({}, {}, {})).length >= 1, 'at most 6 panels');
ok(bad((c) => c.set = 'kitchen').length >= 1, 'unknown set');
ok(bad((c) => { c.panels[0].set = 'cave'; c.panels[1].set = 'camp'; }).length >= 1, 'at most two sets');
ok(bad((c) => c.panels[0].cast.push({ who: 'mica' }, { who: 'flint' })).length >= 1, 'at most three cast');
ok(bad((c) => c.panels[0].cast[0].mark = 'pool').length >= 1, 'a named mark must belong to the set');
ok(bad((c) => c.panels[0].shot = 'drone').length >= 1, 'unknown shot');
ok(R.checkComic({ title: 'Old', panels: [{ scene: 'classroom', cast: [{ who: 'maya', side: 'left' }] }] }).length > 0, 'an old-shape comic fails');
ok(Object.keys(P.POSE_RIG).sort().join() === [...R.POSES].sort().join(), 'a rig for every pose');
ok(P.lookFor('pip', 'proud').face === 'pip-face-proud' && typeof P.lookFor('geode', 'worried').eye === 'number', 'faces and the eye');
```

  Then the data pass: for each `data/learn/*.json` with a `comic` (or only the ids given as arguments, e.g. `node tools/comic-check.mjs I.3`), print each error as `I.3 panel 2: ...` and exit 1 if any.

- [ ] **Step 2: Run it to see it fail**

Run: `node tools/comic-check.mjs`
Expected: fails importing `js/learn/dig/rules.js`.

- [ ] **Step 3: Implement `rules.js` and `pose.js`** with the interfaces above. `checkComic` also rejects: a missing title, an unknown `who`, `mood` or `pose`, a cast member without `who`, a `say` with an empty `text`, a `kind` other than `thought`.

- [ ] **Step 4: Run the fixture tests**

Run: `node tools/comic-check.mjs --self`
Expected: `comic rules: N checks passed` (with `--self`, the data pass is skipped). Without arguments it still fails on the 34 old comics; that is expected until Task 13.

- [ ] **Step 5: Commit** `js/learn/dig/rules.js`, `js/learn/dig/pose.js`, `tools/comic-check.mjs`: "Dig comics: the comic rules and their checker".

---

### Task 2: The crew in Blender

**Files:**
- Create: `blender/models/dig_kit.py` (palette materials and part helpers for the crew and sets, on `common.py`), `blender/models/dig.py` (entry: `-- crew` or `-- <set>`), `tools/dig-models-check.mjs`
- Output: `models/dig-crew.glb`

**Interfaces:**
- Produces the GLB node contract (three.js names, Y up, metres, each figure facing +z):
  - Roots `pip`, `mica`, `flint` with origin between the feet, about 1.5 m tall, figurine proportions (head about a third of the height); root `geode` with origin at the rock's centre, about 0.6 m across.
  - People: `<who>-head` (origin at the neck), `<who>-arm-l`, `<who>-arm-r` (origins at the shoulders, arms hanging along -y), `<who>-head-top` (empty at the top of the head), six faces `<who>-face-<mood>` (children of the head), and the tools in `pose.js` `TOOLS` as children of `<who>-arm-r`, plus `pip-lamp` (on the helmet, always shown).
  - Geode: `geode-shell`, `geode-crystals`, `geode-eye` (its material named `geode-eye`, emissive gold), `geode-top`.
- `tools/dig-models-check.mjs [names...]` (default: `crew trench cave fossils camp drill assay`): for each `models/dig-<name>.glb` asserts it exists, is at most 400 KB, and has every required node name (crew: the list above; sets: Task 3's list). Reads the GLB JSON chunk directly (12-byte header, then chunk length, type `JSON`); no three.js.

- [ ] **Step 1: Write `tools/dig-models-check.mjs`** with the crew node list built from `rules.js` `CREW`/`MOODS` and `pose.js` `TOOLS`.
- [ ] **Step 2: Run it to see it fail**: `node tools/dig-models-check.mjs crew` reports `models/dig-crew.glb` missing.
- [ ] **Step 3: Build the crew** in `dig_kit.py`/`dig.py`: bevelled low-poly parts in the looks from the spec (Pip: yellow hard hat with headlamp, orange vest with a reflective band; Mica: sapphire overalls, goggles pushed up, tool belt; Flint: copper-brown coat, wide-brim hat, grey beard; Geode: rough grey-brown shell split open on amethyst crystals, one gold eye). Faces are small flat meshes (eyes, brows, mouth) so moods read at a distance. Baked ambient occlusion; export with `common.export('dig-crew', objs)`.
- [ ] **Step 4: Run** `"C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --python blender/models/dig.py -- crew`, then `node tools/dig-models-check.mjs crew`. Expected: the export prints at most 400 KB; the check passes.
- [ ] **Step 5: Look at it**: render a turntable still of the crew with Blender's `-o` render or load it in the Task 4 stage later; it must read as four distinct characters from the front at 300 px tall. Fix and re-export until it does.
- [ ] **Step 6: Commit** the scripts, the check and `models/dig-crew.glb`: "Dig comics: the crew in Blender".

---

### Task 3: The trench set

**Files:**
- Modify: `blender/models/dig.py`, `blender/models/dig_kit.py` (set helpers: plinth, gilt rim, glass case edges, timber, strata, lantern)
- Output: `models/dig-trench.glb`

**Interfaces:**
- Produces the set node contract, for every set: root `set-<name>`; empties `mark-left`, `mark-center`, `mark-right` and `mark-<named>` from `NAMED_MARKS` (position = where the figure's origin stands, rotation = which way the figure faces); empties `cam-wide`, `cam-low`, `cam-top` (camera position and orientation, looking down its -z like a three.js camera); empties `light-1`…`light-n` (lantern positions). Every set sits on a walnut plinth with a gilt rim inside the edges of a glass case, with room for the camera inside the case for `medium`, `close` and `over`.
- Trench: a cut wall of coloured rock layers (ochre, sand, umber, slate-grey, plum; no turquoise), timber props, a ladder up to daylight at `mark-ladder`, lanterns, a few fossils and crystal seams in the wall.

- [ ] **Step 1: Add the set nodes to the check** and run `node tools/dig-models-check.mjs trench`; expected: missing file.
- [ ] **Step 2: Build the trench** in `dig.py -- trench` and export `dig-trench`.
- [ ] **Step 3: Run** the Blender command and `node tools/dig-models-check.mjs crew trench`. Expected: both pass, each at most 400 KB.
- [ ] **Step 4: Commit**: "Dig comics: the trench set".

---

### Task 4: The 3D stage

**Files:**
- Create: `js/learn/dig/loader.js`, `js/learn/dig/world.js`, `js/learn/dig/shots.js`, `js/learn/dig/stage.js`

**Interfaces:**
- Consumes: `rules.js` (`setOf`, `castOf`, `checkComic`), `pose.js` (`POSE_RIG`, `TOOLS`, `lookFor`), the node contracts of Tasks 2 and 3.
- Produces:
  - `loader.js`: `loadModel(name: string) -> Promise<THREE.Object3D | null>` (loads `models/dig-<name>.glb?v=${DIG_V}` once, cached; `null` and one `console.warn` on failure). Its own GLTFLoader + DRACOLoader; does not import `js/museum/`.
  - `world.js`: `createWorld(comic) -> Promise<World | null>` (null if any needed model is missing). `World = { scene, stage(i), idle(seconds), heads(), dispose() }`. `stage(i)` shows panel i's set only, clones the crew members in its cast onto their marks, applies `POSE_RIG` and `lookFor` (show one face, hide the others; Geode's eye color, glow and tilt; show the pose's tool). Geode floats 1.3 m above its mark. `heads()` returns `[{ who, at: THREE.Vector3 }]` (world position of `<who>-head-top` / `geode-top`). `idle(t)` breathes the people (a few millimetres) and bobs Geode. Lights: a warm `PointLight` at each `light-*`, a hemisphere light and one key light.
  - `shots.js`: `frameShot(world, i, aspect) -> { pos: THREE.Vector3, look: THREE.Vector3, fov: number }` and `glide(camera, from, to, ms) -> { done: Promise<void>, cancel() }`. `wide`, `low`, `top` use the set's `cam-*` empty (fov 40, 44, 36). `medium`: the wide camera's direction, moved in until the cast's heads and feet fill 80% of the height (fov 32). `close`: the first speaker's (else first cast member's) head-top, camera 1.1 m in front of it at eye height, fov 26. `over`: behind the first cast member's shoulder (0.9 m back, 0.35 m to the side, 0.15 m up) looking at the second's head, fov 32. Easing: the spec's `EASE.glide` curve, about 700 ms.
  - `stage.js`: `createDigStage(frame: HTMLElement, comic) -> Promise<DigStage>`; rejects with `Error('invalid')` if `checkComic` reports anything, `Error('no-webgl')` if no WebGL context, `Error('models')` if `createWorld` returns null. `DigStage = { canvas, renderer, show(i, { animate }) -> Promise<void>, heads() -> [{ who, sx, top }], thumb(i, width = 160) -> Promise<string>, dispose() }`. `heads()` projects each head-top to stage units (800 × 500, the frame's 16:10), the shape `layoutWords` expects. `show()` within one set glides when `animate` and not calm and not Low performance; across sets it fades the canvas to dark and back (about 300 ms) or cuts when calm; cast who stay from the last panel ease from their old pose to the new one over the same glide (cut when calm); it holds a sequence number so only the last call's camera and resolve stand. Rendering is on demand: frames only while a glide or (not calm, not Low performance) the idle runs. An `IntersectionObserver` on the canvas and `visibilitychange` pause and resume the loop; going live or not dispatches `glassbox:comic` `{ live }` on `window` exactly on each change. `dispose()` stops the loop, dispatches `{ live: false }` if live, and frees the renderer and scene. Pixel ratio `min(devicePixelRatio, 2)`, or 1 in Low performance mode. `thumb(i)` renders panel i's final shot small into an image URL without moving the visible camera.

- [ ] **Step 1: Write a self-check for the pure part of `shots.js`**: export `glideAt(t: number) -> number` (the easing, 0 → 0, 1 → 1, monotonic) and assert it in `tools/comic-check.mjs`.
- [ ] **Step 2: Run** `node tools/comic-check.mjs --self`; expected: fails on the missing export.
- [ ] **Step 3: Implement** the four modules to the interfaces above; each file under 300 lines.
- [ ] **Step 4: Run** `node tools/comic-check.mjs --self`; expected: passes. The browser checks for this module come in Task 5, where it is wired in.
- [ ] **Step 5: Commit**: "Dig comics: the 3D stage".

---

### Task 5: Wire the stage into the Comic tab

**Files:**
- Modify: `js/learn/comic.js`, `js/learn/comic-stage.js`, `js/learn/comic-motion.js`, `css/learn.css`, `css/tokens.css` (trim `--cm-*` to what `css/learn.css` still uses), `js/museum/main.js`, `room.html`, `js/panel.js`, `js/learn/lesson.js`
- Delete: `js/learn/comic-cast.js`, `js/learn/comic-poses.js`, `js/learn/comic-scenes.js`

**Interfaces:**
- Consumes: `createDigStage` (Task 4), `CREW`, `SETS`, `wordsIn`, `castOf` (Task 1).
- Produces: `renderComic(el, comic, { uid })` with the same return `{ pause, destroy }`; `layoutWords(page, width)` (width in px replaces the old `.cx-art` lookup); `buildPage(p, i, n, uid, desc, heads)` (heads from `stage.heads()`, mapped to the old `{ m, side, sx, top }` shape, `side` from the mark, a named mark by `sx < 400`); `arrive(page)` (caption and bubbles only).

- [ ] **Step 1: Change `comic.js`**: the frame holds the stage canvas (one for the whole comic) with the words page on top; `go(i)` awaits `stage.show(i, { animate })`, then builds the page from `stage.heads()`, lays out the words and runs `arrive`. Thumbnails become `<img>` from `stage.thumb(i)`, filled in after the first panel shows. If `createDigStage` rejects, open the text view at once with the note "This comic needs 3D, so here it is as text." above it. The text view's panel lines use `SETS[setOf(comic, i)]` and `CREW`. `pause()` stops auto-play; `destroy()` also calls `stage.dispose()`. Autoplay timing keeps `2600 + words * 330` ms with `wordsIn`.
- [ ] **Step 2: Trim `comic-stage.js` and `comic-motion.js`**: drop `drawArt`, `placeCast`, `turn`, `drift` and the actor animations; keep `layoutWords`, `tail`, the caption and bubble `arrive`. Delete the three SVG files. Update `css/learn.css` (`.cx-frame` holds a 16:10 canvas; a plinth-and-glass placeholder in CSS gradients until the first frame; `.cx-thumb img`).
- [ ] **Step 3: Pause the museum**: in `js/museum/main.js` keep a `comicLive` flag from `glassbox:comic` and skip drawing while it is true (next to the existing `perf && openId && still` return); set `needFrame = true` when it turns false.
- [ ] **Step 4: Add the importmap** from `index.html` to `room.html` (before its first module script), and bump `LEARN_V` and the `?v=` strings.
- [ ] **Step 5: Rewrite comic I.3 as a dig** in `data/learn/I.3.json` (set `trench`, its lesson unchanged, 4–6 panels) so it can be seen, and run `node tools/comic-check.mjs I.3`. Expected: no errors.
- [ ] **Step 6: Check it in the browser** (`preview_start` name `glassbox`, `room.html?id=I.3`, Learn, Comic) and confirm each, with `read_console_messages` showing no errors:
  - The diorama draws; Next glides the camera; bubbles point at the right heads; the filmstrip shows thumbnails.
  - Press End then Home quickly, and click three thumbs in a row: it lands on the last one asked for, with that panel's bubbles.
  - At 390 and 360 wide (`resize_window`): the canvas fits, bubbles sit under it, `document.documentElement.scrollWidth <= innerWidth`.
  - Calm Mode on: `stage.renderer.info.render.frame` stays the same over 2 s after a panel settles; Next cuts.
  - Switching to the Read tab mid-glide, and closing the room: `glassbox:comic` fires `{ live: false }` (listen with `javascript_tool`); on `index.html` the museum draws again (its renderer's frame count rises).
  - A comic that fails `checkComic` (any old-shape room, e.g. `room.html?id=I.4`) opens on the text view with the note and no console error.
  - Screenshots at 1440 and 390 wide.
- [ ] **Step 7: Commit**: "Dig comics: the Comic tab draws the 3D diorama".

---

### Task 6: Checkpoint with the user

- [ ] **Step 1:** Send the Task 5 screenshots and ask the user to open `room.html?id=I.3` and judge the look of the crew, the trench and the camera. Stop here until they answer; their changes go into the crew, set and stage before any more sets are built.

---

### Tasks 7–11: The other five sets

One task per set, in this order: `cave`, `fossils`, `camp`, `drill`, `assay`. Each: build it in `dig.py -- <set>` to the Task 3 contract, run the Blender command and `node tools/dig-models-check.mjs <set>` (at most 400 KB, all nodes), view it through a comic panel in the browser (temporarily point I.3's panel at it, without committing that), and commit "Dig comics: the <set> set".

- `cave`: crystal clusters glowing amethyst and gold, a still pool at `mark-pool`.
- `fossils`: fossils pressed into a smoothed rock face with pinned paper labels, a display case at `mark-case`.
- `camp`: the survey tent: field desk at `mark-desk`, maps, a lantern, crates, a chalk board.
- `drill`: the core-drill rig at `mark-rig` and racks of core samples in layered colours.
- `assay`: the assay bench at `mark-bench` with scales, sieves, sample jars and a loupe.

---

### Tasks 12–17: Rewrite the comics as digs

One task per group: Wing I (`I.1`, `I.2`, `I.4`, `I.5`, `I.6`), Wing II (`II.1`–`II.6`, `II.T`), Wing III (`III.1`–`III.6`), the Lab (`L.1`–`L.5`), the Workshop (`W.1`–`W.6`), the Undercroft (`U.1`–`U.4`). For each comic:

- [ ] Read the room's current comic and its lesson article. Keep the lesson, the kind of turn (a mistake, a check, a fix) and its beats where they fit; Geode takes the chatbot's part; Pip asks what the visitor would ask. Pick the set that fits (spec table), lines plain and short for grades 9–12, a new title. Replace `comic` only.
- [ ] Run `node tools/comic-check.mjs <ids>`; expected: no errors.
- [ ] Open two of the group's comics in the browser and step through them: no console errors, bubbles land on the speakers.
- [ ] Commit "Dig comics: Wing I as digs" (and so on).

---

### Task 18: Finish

**Files:**
- Modify: `desk.html` (the "Lesson comics and figures" row: "Learn step comics as 3D dioramas, and diagrams", "Original work by the team, modelled in Blender and drawn in code"), `offline.json` (via `python tools/offline.py`), `data/worklog.json` (via `python tools/worklog.py`)

- [ ] **Step 1:** Run `node tools/comic-check.mjs` (all 34) and `node tools/dig-models-check.mjs` (all seven). Expected: both pass.
- [ ] **Step 2:** Update the desk row, then run `python tools/offline.py` and `python tools/worklog.py`.
- [ ] **Step 3:** In the browser, open every room's Comic tab in turn (a loop with `navigate` over the 34 ids) and collect console errors. Expected: none. Screenshot three comics at 1440 and 390 wide.
- [ ] **Step 4:** Stop the preview server; delete any scratch renders.
- [ ] **Step 5:** Commit "Dig comics: desk, offline list and work log" and push `feat/dig-comics`.

# Glassbox

A static museum website about how AI works, for the TSA Webmaster event. The full plan is in `Glassbox — Implementation Plan.md`. Read it before changing anything.

## Rules

- Plain HTML, CSS and JS modules. No framework, no build step, no npm packages. Outside code, loaded from CDNs with exact versions: `@supabase/supabase-js` (only in `js/supabase.js`), `three` (in `js/museum/`, `js/auditorium/`, `js/menagerie/`, `js/learn/dig/` and `plaques.html`, plus its Draco decoder for the Blender models in `models/`), and TensorFlow.js + MobileNet + knn-classifier (only in `js/widgets/trainer-lab.js`, loaded when a Lab station opens). Both are listed on the Visitor Desk, as the TSA rules require.
- The home page (`index.html`) is a walkable 3D museum (click to walk). Clicking an exhibit opens that room as a glass panel over the 3D view. The panel's expand button fills the window (Esc steps back); Lab stations open that way on screens 1024px and wider. `classic.html` is the same museum without 3D.
- Rooms are data. A room is one JSON file in `data/rooms/`. Widgets read their content from the room file.
- Everything except field trips works with no backend.
- Each widget file stays under about 300 lines.
- Colors come only from `css/tokens.css` variables. Identity: a grand classical marble palace (veined stone and ivory marble for reading, dark walnut chrome, antique gold trim, jewel-toned wings: emerald, sapphire, garnet). Type: Cinzel for carved inscriptions (wordmark, wing names, room titles), Libre Caslon Text for reading, Libre Franklin for small UI controls. All three are Google Fonts under the SIL Open Font License. Ornament comes from rules, frames and engraved type, drawn with CSS gradients only. Keep text short and visual.
- Sentence case everywhere. No all-caps labels, no `→` on buttons, no middle-dot meta strings, no emoji.
- Motion is themed and part of every transition: the museum comes alive (things unfold from their exhibit, turn like pages, are gilded, carved and lit). Use `js/motion.js` (`play`, `flip`, `unfold`/`fold`, `turnPage`, `settleIn`, `countUp`, `gild`, `crack`, `dust`, `flyTo`, `sheen`, `[data-tilt]`) and the easing tokens in `css/tokens.css`; no animation library. Never decorate for its own sake: each motion says where something came from or what just happened. All motion is off when `html[data-calm]` is set or the visitor prefers reduced motion (`--motion` is 0 and `isCalm()` skips the engine).
- Every page works at 360px wide with no horizontal scroll, has visible keyboard focus, and has no console errors.
- Git: one branch per feature (`feat/...`), commit when the feature works, push the branch. End commit messages with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Run and check

```bash
python3 -m http.server 8000          # then open http://localhost:8000
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu \
  --window-size=1440,1600 --screenshot=/tmp/shot.png "http://localhost:8000/room.html?id=I.4"
```

Use a port of your own if 8000 is taken. Look at your screenshots (desktop 1440 wide and phone 390 wide) before you commit.

**Disk space:** this Mac has little free disk, and each Chrome `--user-data-dir` profile is tens of MB. Reuse **one** profile folder for all your screenshots, for example `/private/tmp/claude-501/<your-task>/chrome`; don't make a new random one per run. Delete it, along with any repo copies or tar exports you made, before you finish. Stop any local server or headless Chrome you started. Check `df -h /` before long test batches, and stop if less than 5 GB is free.

## Files

| File | Owns |
| --- | --- |
| `css/tokens.css` | Colors, fonts, type scale, spacing, wing color switch (`[data-wing="1"]` sets `--wing`) |
| `css/site.css` | Header, footer, layout, buttons, signs, wall text, plinth, quiz, ticket, card, motion |
| `js/motion.js` | Motion engine: themed transitions on the Web Animations API, pointer tilt |
| `js/shell.js` | Header, footer, Calm Mode, Read Aloud, fade-up observer, helpers `h()`, `getJSON()`, `speak()`, `isCalm()`, `toast()` |
| `js/progress.js` | All saved progress, ranks, save codes, Curator Key |
| `js/room.js` | Room and escape room template; loads `js/widgets/<type>.js` |
| `js/supabase.js` | The only file that talks to the backend |
| `js/judge.js` | Judge tour (`?judge=1`): sample progress, 13 stops, restores the visitor's own progress at the end |
| `js/pages/progress-board.js` | "My progress" dashboard on the passport |
| `js/pages/capstone.js` | Wing capstones (config in `museum.json` wings[].capstone), saved as notebook notes, shown on the certificate |
| `js/pages/arcade.js` | Relic rush, Freeplay's arcade mode (`freeplay.html?mode=relic`); best score in `glassbox.relic` |
| `js/onboarding.js` | Three-tap first-visit questions (`glassbox.profile`) and the path they build |
| `js/pages/flashcards.js` | Study earned cards as flashcards on the passport |
| `js/pages/trip-student.js` | Student trip extras: readings, build an exhibit, class gallery (opens at the class goal) |
| `js/museum/models/glb.js` | Blender models (`models/<name>.glb`): `dress(name, slots)` swaps a code model's look for the Blender nodes; the code model stays the rig and the fallback (load failure, Low performance mode) |
| `js/museum/statues.js` | Wing statues (Blender only, `models/statue-<n>.glb`): a pair flanking each hall portal at `STATUES` in `layout.js`; walkmap.js blocks their footprint. Wing II's pair and the Black Box load eagerly and the museum waits for them (up to 4 s) before ready, so the landing still matches |
| `js/museum/env.js` | Environment light: `models/sepulchral_chapel_rotunda_1k.hdr` (Poly Haven, CC0) replaces the built-in warm room once the museum is ready, warmed and capped below 45 degrees so floors don't mirror its doorway. Not in Low performance mode. Tone mapping stays Neutral (AgX washed out the gilt and jewel tones) |
| `js/museum/flyover.js` | First-visit cinematic: a drone flight (CatmullRom position + look-at curves) behind the title card, one leg per `museum.json` `intro` caption. Plays once (`glassbox.introSeen`); `?intro=N` replays from chapter N. Calm, reduced motion and Low performance get the still with stepping captions. The same captions open the first-visit onboarding as welcome cards |
| `auditorium.html`, `js/pages/auditorium.js`, `js/auditorium/`, `css/pages/auditorium.css` | The Auditorium: a theatre page where the Expedition plays as a film (timeline `data/expedition.json`, star chart `data/expedition/map.json`). `director.js` runs the cues (`shot`, `do`, `sound`, `slow`, `flash`, `dark`, `desat`, `beat`); the sets are `theatre.js` (its stage and house furniture in `theatre-props.js`; `touch.js` lets the mouse point at and click every prop, the temple's torches, the golden idols and the chamber's lever (drag it to set the temperature, click to take an idol), which answer even while paused), `temple.js`, `sky.js` (the map's words are floating candles in a sea of 3,000 more; the camera flies up into them), `mirrors.js` (the mirror hall: hanging mirrors that drop in, and beams that ricochet off them to their words), `depths.js` (the shaft has turning light beams, twinkling wall crystals and dust); `wings.js` gives the token tiles flapping wings and swooping flights; seeking replays the current chapter silently so it lands mid-move; `player.js` is the black top bar (name, chapter, gentler motion, exit) and the bottom player bar around the picture; `post.js` adds bloom and a film grade (off in Low performance). Entered from its theatre in the museum (below), the HUD, the Black Box card and the judge tour; `?chapter=N` starts at chapter N. Finishing dispatches `glassbox:expedition` |
| `js/museum/theatre-hall.js` | The Auditorium's theatre in the 3D museum: a velvet room through an arch in the Lab's -x wall (part of area 4, stop `auditorium`). Clicking its screen opens `auditorium.html`, whose Exit comes back here. The rotunda marquee walks you to it. Seat rows and stage are `THEATRE` in `layout.js` |
| `menagerie.html`, `js/pages/menagerie.js`, `js/menagerie/`, `css/pages/menagerie*.css`, `data/menagerie/notes.json` | The Menagerie (wing 7, peridot `--wing-7`), the flagship game: raise creatures with real neural network brains for endless requests. Design and module contract in `docs/superpowers/specs/2026-12-16-menagerie-design.md`. Engine: `rng`, `parts` (senses are brain inputs), `brain`, `world` (`lead()` makes a creature follow a point instead of its brain), `nudge` (the lead's clock, the lessons it records, training from them (`teach` keeps a change only if closed-loop trials of what was taught get better, so a nudge never undoes a skill) and the words for it; pure), `jobs` (requests, grounds, foods, thorns, easing), `points` (points, what a job needs, the goal in words, scoring, reports), `taste` (what the picks and nudges taught, and the game's guess in yes, no and not sure), `evolve` (neuroevolution; `live` and `practise`, which ranks by likes and by how well a creature copies its lessons), `school` (one creature's loop: watch three, pick one, practise, ready), `practice` + `practice-worker` (practice in a module worker, or on the page if one will not start), `draw`; save in `store.js` (`glassbox.menagerie`). It is a 3D game: `js/menagerie/stage/` holds one three.js stage behind every screen (`stage.js`: sets, camera flights, clicks on 3D objects, frame work; `look.js`: the Blender props `models/menagerie-*.glb` with code stand-ins, foods, painted floors; `creature.js`: a glass body whose network beads light from the real brain; `arena.js`: any world in 3D), passed to screens as `ctx.stage` (null without WebGL, when screens fall back to `draw.js`); each screen's DOM is a slim HUD over it (`.mg-hud`). Screens (`mount(el, ctx)`, routed by `?screen=`): `desk` + `gallery` (the hall), `design`, `raise`, `prove`, `bench`, `case`; `goal.js` is the goal strip kept above the working screens. The loop: one letter with the goal in points, three creatures run side by side, the visitor may lead one (`raise-nudge.js`: click a spot in a room, or 1, 2, 3 and an arrow key; the spot is fixed once clicked and it walks there (3 seconds at most), then a fixed wait shared by all three starts, both on the player's clock; points earned while following never count; Calm mode runs them with no flourishes), the visitor picks one, and only that creature keeps its lessons; creatures practise what the picks and lessons taught, and three unseen rooms decide the job. The first creature skips the workbench; later letters add body, then grounds, then par. `?demo=1` runs a sample menagerie in memory (cases, letters of different jobs, a creature with picks); `?demo=first` runs an empty one as a new player sees it, with a See the full game link to `?demo=1`. Neither writes to the visitor's save. Field notes name an idea the first time the visitor causes it. Check the engine with `node tools/menagerie-check.mjs`, and the pass bar (the same `school.js` the player runs, on random couriers and the rest) with `node tools/menagerie-bar.mjs`. Hand-over dispatches `glassbox:menagerie` |
| `js/museum/menagerie-hall.js` | The Menagerie's glasshouse gallery in the 3D museum, through a door in the rotunda's north-west wall (area 7, stop `menagerie`). Clicking a case opens `menagerie.html`, whose exit comes back to `index.html?view=menagerie` |
| `js/museum/workshop-hall.js`, `js/museum/models/workshop.js` | The Workshop (wing 5) hall, the arch cut into the Lab's side wall, and its six exhibit models |
| `blender/models/` | Scripts that build the web models in Blender 5.3 (`"C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --python blender/models/blackbox.py`, `pedestals.py`, `statues.py`, `menagerie.py` (the Menagerie's props; its art kit is `menagerie_kit.py`), `dig.py` (the comics' crew and dig sets); room objects: run `export_rooms.js` in the museum page's console, save to `blender/source/`, then `rooms.py -- <wing>`): bevelled parts, marble and walnut baked to textures, baked ambient occlusion, Draco + WebP export. 400 KB max per model |
| `js/museum/failures-case.js` | Hall of Failures board in the 3D Hall of Justice and its reading panel |
| `js/learn/docent.js` | Ask tab: offline Socratic tutor from a lesson's `docent` field |
| `js/learn/comic.js`, `comic-stage.js`, `js/learn/dig/`, `models/dig-*.glb` | Comic tab ("dig comics", design in `docs/superpowers/specs/2026-12-16-dig-comics-design.md`): one big 16:10 panel at a time with filmstrip, keys, swipe and auto-play. Each comic is a 3D diorama: the crew (`models/dig-crew.glb`) on their marks in a dig set (`models/dig-<set>.glb`), each panel a camera shot, bubbles as real text placed over each speaker. `js/learn/dig/` is the three.js stage (its own small GLTF + Draco loader, not the museum's). The museum stops drawing while a comic plays (`glassbox:comic` `{ live }`). Low performance mode draws each panel once; no WebGL opens on "Read it as text". Check comics with `node tools/comic-check.mjs` |
| `sw.js`, `offline.json`, `manifest.webmanifest` | Offline support and install. After adding or removing site files, rebuild the offline list with `python tools/offline.py` |
| `data/worklog.json` | Work log for the Visitor Desk; rebuild with `python tools/worklog.py` before submitting |
| `data/museum.json` | Wings, room order, short titles and hooks for every room |
| `data/rooms/<id>.json` | One room each: `I.1` to `III.6`, escapes `I.E`, `II.E`, `III.E`, the Workshop `W.1` to `W.6` |
| `data/questions.json` | Freeplay bank: `[{ "room": "I.4", "q", "options": [], "answer": 0, "why" }]` |
| `data/failures.json` | Hall of Failures: `[{ "year", "title", "what", "lesson", "source" }]` |
| `img/map/`, `img/rooms/`, `img/objects/`, `img/cards/` | WebP renders, 400 KB max each |
| `img/hero.webp` | The still of the rotunda that shows at once on `index.html`, then fades into the live 3D. Recapture it from the entrance view after changing the rotunda |

## Page boilerplate

Every page uses this head and body shape. `shell.js` fills `header[data-shell]` and `footer[data-shell]`.

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Page name · Glassbox</title>
  <meta name="description" content="...">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cinzel:wght@400..900&family=Libre+Caslon+Text:ital,wght@0,400;0,700;1,400&family=Libre+Franklin:ital,wght@0,300..900;1,400..700&display=swap">
  <link rel="stylesheet" href="css/tokens.css">
  <link rel="stylesheet" href="css/site.css">
  <script type="module" src="js/shell.js"></script>
</head>
<body data-page="lobby">
  <header data-shell></header>
  <main id="main">...</main>
  <footer data-shell></footer>
  <script type="module" src="js/your-page.js"></script>
</body>
</html>
```

`data-page` values: `lobby`, `wing`, `room`, `passport`, `freeplay`, `certificate`, `join`, `trip`, `desk`, `auditorium`, `menagerie`. Page-specific CSS goes in `css/pages/<page>.css`; page scripts in `js/pages/<page>.js`.

## Progress API (`js/progress.js`)

```js
import * as P from './progress.js';
P.state()                    // { rooms: { "I.4": { done, predict, check, at } }, cards: [], xp, notes: [], latches: [] }
P.isDone(id)                 // true for finished rooms (always true with the Curator Key)
P.completeRoom(id, { predictCorrect, checkCorrect }) // returns { xp, total, firstTime }
P.completeEscape(wing)       // opens that wing's latch on the Black Box
P.latches()                  // e.g. [1, 3]
P.earnCard(roomId) / P.cards()
P.addNote(text) / P.notes()
P.rank()                     // { name, xp, next, progress }  progress is 0..1
P.punches(wing)              // finished room ids in that wing
P.isCurator()                // ?key=curator in any URL turns this on for the session's browser
P.exportCode() / P.importCode(code)   // both async
P.reset()
P.onChange(fn)               // called after any save
```

## Room file

```json
{
  "id": "I.4",
  "wing": 1,
  "title": "How chatbots write",
  "render": "img/rooms/I.4.webp",
  "wallColor": "#d9d2c4",
  "hook": "How does a chatbot decide what to say next?",
  "predict": { "q": "...", "options": ["...", "..."], "answer": 1 },
  "wallText": ["Paragraph one.", "Paragraph two."],
  "widget": { "type": "sliders", "config": {} },
  "check": { "q": "...", "options": ["..."], "answer": 1, "why": "..." },
  "card": { "title": "Temperature", "back": "One or two sentences to remember." },
  "sources": [{ "title": "...", "publisher": "...", "url": "https://...", "year": 2024 }]
}
```

`render` and `wallColor` are optional; the page falls back to the wing color. Escape rooms use `"type": "escape"` and replace `predict`, `widget` and `check` with:

```json
"puzzles": [
  { "title": "Puzzle title", "clue": "What to do", "digit": 4, "widget": { "type": "sorter", "config": {} } }
],
"lock": { "prompt": "Enter the three digits you found." }
```

Each solved puzzle reveals its digit; the three digits in order open the lock and the wing's latch.

## Widget contract

Each widget is `js/widgets/<type>.js` with one default export:

```js
export default function mount(el, config, ctx) {
  // el: an empty <div> to render into
  // config: the room's widget.config
  // ctx.complete({ success: true, score: 3, total: 4 })  call once when the visitor finishes
  // ctx.calm: true when motion should be off
  // ctx.wing: 1 | 2 | 3
  return () => {};  // optional cleanup
}
```

Widgets must work with mouse, touch and keyboard (anything draggable also works by tap-to-select then tap-to-place), and style themselves with classes prefixed by the widget name (`.sorter-...`) in `css/widgets.css`, one section per widget.

### `sliders`

```json
{
  "task": "Find a temperature where the reply stays on topic but stops repeating itself.",
  "model": "softmax | neuron | sum | stages",
  "knobs": [{ "id": "temperature", "label": "Temperature", "min": 0.1, "max": 2, "step": 0.1, "value": 1, "unit": "" }],
  "goal": { "knob": "temperature", "min": 0.6, "max": 1.2 },
  "...model fields below"
}
```

- `softmax` (I.4): `"context": "The museum was quiet until the"`, `"tokens": [{ "text": "alarm", "logit": 3.1 }]`. Show live probability bars for the given temperature and a "Write the next word" button that samples a word.
- `neuron` (I.3): knobs are input weights plus one with `"id": "bias"`; `"inputs": [{ "id": "w1", "label": "It has fur", "value": 1 }]`, `"threshold": 0`, `"labels": { "on": "Cat", "off": "Not a cat" }`. Show the weighted sum and whether the neuron fires.
- `sum` (III.2, III.5): `"outputs": [{ "label": "Energy per day", "unit": "Wh", "terms": [{ "knob": "prompts", "times": 0.3 }], "compare": [{ "per": 12, "label": "phone charges" }] }]`. Each output is the sum of knob × times.
- `stages` (I.5): one knob; `"stages": [{ "at": 0, "title": "...", "text": "...", "image": "img/..." }]` shows the stage with the highest `at` not above the knob value.

Without a `goal`, the widget completes once every knob has been moved and the visitor presses "I'm done exploring".

### `sorter`

```json
{
  "task": "Sort each card into the right bin.",
  "bins": [{ "id": "ai", "label": "Uses AI" }, { "id": "no", "label": "Doesn't" }],
  "cards": [{ "id": "c1", "text": "Spam filter", "image": "img/... (optional)", "bin": "ai", "why": "..." }]
}
```

Visitor places every card, presses "Check my sort", sees right and wrong with each card's `why`. Completes with score = cards placed correctly.

### `casefile`

```json
{
  "task": "Flag every item that's made up.",
  "flagLabel": "Made up",
  "items": [{ "id": "a", "kind": "quote | citation | post | image | chat | text", "title": "...", "body": "...", "meta": "optional small print", "image": "optional", "flag": true, "why": "..." }]
}
```

Visitor opens items, flags some, presses "Close the case", sees what they got right. Score = items judged correctly.

### `story`

```json
{
  "start": "s1",
  "scenes": {
    "s1": { "speaker": "optional", "text": "...", "choices": [{ "text": "...", "to": "s2" }] },
    "end-good": { "text": "...", "ending": "good", "title": "..." }
  }
}
```

`ending` is `good`, `mixed` or `bad`. Reaching any ending completes with `success: ending === "good"`. Offer "Try again" on non-good endings.

### `builder`

```json
{
  "task": "Write a prompt that gets study help without getting the answer.",
  "fields": [{ "id": "prompt", "label": "Your prompt", "type": "textarea | text | select", "options": [], "placeholder": "..." }],
  "rules": [{ "field": "prompt", "test": "minWords | maxWords | includesAny | excludesAll | regex | filled", "value": 12, "pass": "What's good", "hint": "How to fix it" }],
  "passAt": 3,
  "example": "An example answer shown after passing"
}
```

"Check" shows every rule as met or not with its text. Completes when at least `passAt` rules pass (default: all).

## The Lab, Tool Gallery, achievements (added 2026-11-30)

**The Lab** is a second floor reached by a grand staircase from the rotunda. Its stations are `L.1`–`L.5` (`data/museum.json` → `lab`), wing number `4` (amethyst, `--wing-4`, `[data-wing="4"]`). Station files are `data/lab/L.<n>.json` and use the room file shape, so the room panel runs them unchanged (`glassbox:open` with `{ id: "L.3" }`; panel.js loads `data/lab/` for ids starting with `L.`). Every model trains in the visitor's browser. Nothing is uploaded.

**The Workshop** (wing 5, numeral V, copper `--wing-5`, `[data-wing="5"]`) is a second upstairs hall through an arch in the Lab's side wall: `W.1`–`W.6` (`data/museum.json` → `workshop`), on using AI well and building your own. Room files are ordinary `data/rooms/W.<n>.json`; W.5 uses the `confusion` widget (a threshold over scored examples, with accuracy, precision and recall goals).

| Station | Widget type | Owner |
| --- | --- | --- |
| L.1 Teach a camera | `trainer` (webcam or drawing pad → MobileNet features → k-nearest neighbors, TensorFlow.js) | vision agent |
| L.2 Break it on purpose | `trainer` with `"mode": "bias"` | vision agent |
| L.3 Ghostwriter | `textgen` (word-level Markov model trained on the visitor's text, with temperature) | text agent |
| L.4 One neuron, learning | `perceptron` (click points, train with gradient descent) | text agent |
| L.5 The feed | `feed` (rate items, collaborative filtering recommends the next one) | text agent |

**Tool Gallery** (`II.T`, in Wing II) is `data/rooms/II.T.json`, a room file whose widget type is `gallery`, with content from `data/tools.json`.

**Achievements**: `js/achievements.js` owns definitions, unlocks, tiers and secret badges. Storage key `glassbox.achievements`. It listens to:
- `P.onChange` (progress), `glassbox:open` / `glassbox:close` (room panel), `glassbox:settings`, and `museumNav.onArrive` when present.
- `glassbox:answer` `{ room, correct, source: "room" | "freeplay" }`, dispatched by panel.js and freeplay.js.
- `glassbox:secret` `{ id }`, dispatched by hidden clickables in the 3D museum. Secret ids: `oculus` (click the light beam in the rotunda), `hidden-duck` (a small rubber duck hidden in the Reading Room), `big-gear` (click the large gear in the Hall of Machines 3 times), `gavel` (click the judge's gavel in the Hall of Justice), `lab-window` (click the window at the top of the Lab stairs), `loose-screw` (turn the loose screw on the Workshop's master plan frame, or its pegboard in 2D), `fossil` (click the ammonite in the Undercroft rock), `shy-creature` (catch the creature peeking from a Menagerie palm pot; it ducks when pointed at, so hold still until it peeks back). A clickable's `action.hover()` runs when the pointer first lands on it.
- `glassbox:train` `{ station, examples }`, dispatched by Lab widgets when a model is trained.
Unlocks dispatch `glassbox:achievement` `{ id, tier }`.

## Lessons: Learn step in every exhibit (added 2026-11-30)

Each room panel runs **Guess → Learn → Try it → Check → Reward**. The Guess is the room's `predict`, one tap. **Learn** has three tabs: **Read** (illustrated article), **Watch** (one YouTube video) and **Comic** (a dig told as a 3D diorama). Lessons live in `data/learn/<id>.json`, one per room (`I.1`–`III.6`, `II.T`, `L.1`–`L.5`); escape rooms have none. The engine is in `js/learn/lesson.js`, `article.js`, `video.js` and `comic.js`, with `css/learn.css`. The panel shows the Learn step only when the lesson file exists.

```json
{
  "id": "I.4",
  "article": {
    "title": "How a chatbot picks its next word",
    "minutes": 3,
    "sections": [
      { "heading": "One word at a time", "body": ["Short paragraph.", "Short paragraph."], "figure": { "type": "bars", "label": "Chances for the next word", "bars": [{ "label": "alarm", "value": 0.42 }] } }
    ],
    "terms": [{ "term": "token", "def": "A word or piece of a word the model reads and writes." }],
    "deeper": [{ "heading": "Why temperature exists", "body": ["..."] }]
  },
  "video": {
    "youtube": "VIDEO_ID", "title": "Exact video title", "channel": "Channel name",
    "start": 0, "end": 0, "minutes": 6,
    "watchFor": ["One thing to notice", "Another"],
    "summary": "Three or four sentences covering what the video teaches, for when YouTube is blocked."
  },
  "comic": {
    "title": "The layer that saw edges",
    "set": "trench",
    "panels": [
      {
        "shot": "wide",
        "cast": [{ "who": "pip", "mood": "confused", "mark": "left" }, { "who": "geode", "mood": "happy", "mark": "right", "pose": "point" }],
        "say": [{ "who": "pip", "text": "Twenty words or fewer." }, { "who": "geode", "text": "..." }],
        "caption": "Optional narrator line."
      }
    ]
  },
  "sources": [{ "title": "...", "publisher": "...", "url": "https://...", "year": 2024 }]
}
```

- **Article sections:** 3–5 per article, about 250–350 words in total in the core, and `deeper` is about 150–250 words. Paragraphs stay short. Terms are matched case-insensitively in the body text and become tappable definitions.
- **Figure types:**

  | Type | Shape | Use it for |
  | --- | --- | --- |
  | `steps` | `{ items: [] }` | Only a true sequence |
  | `bars` | `{ label, bars: [{ label, value 0..1 }] }` | Chances or amounts |
  | `compare` | `{ left: { title, points: [] }, right: { title, points: [] } }` | Two things side by side |
  | `flow` | `{ nodes: ["Input", "Model", "Output"] }` | A process from start to end |
  | `callout` | `{ text }` | One key idea |
  | `example` | `{ prompt, response, note }` | A chat exchange, as chat bubbles |
  | `code` | `{ lang, label, lines: [], note }` | A few real lines of code (Undercroft lessons), printed as text |

- **Video:** it must be a real, verified YouTube video. Check it with `curl -s "https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=ID&format=json"`, which must return its title and channel. Use a trusted educational channel with content suitable for grades 9–12, ideally under 10 minutes, or set `start`/`end` to the relevant part. It is embedded with `youtube-nocookie.com` and loads only after a click.
- **Comic:**
  - 4–6 panels. Each speech bubble is 20 words or fewer.
  - The world: the Survey, a crew digging at its own quarry (not the Undercroft: no iron, brass or turquoise), shown by the museum as dioramas in glass cases. Each comic is one dig that teaches the room's idea.
  - Cast `who`: `pip` (apprentice, asks the visitor's questions), `mica` (field engineer), `flint` (Professor Flint, lead geologist), `geode` (the survey's AI: a split rock with a crystal mind and a gold eye; the chatbot role). At most three per panel.
  - `set` (on the comic, a panel may override; at most two per comic): `trench`, `cave`, `fossils`, `camp`, `drill`, `assay`.
  - `shot`: `wide` (default), `medium`, `close`, `over`, `low`, `top`. `mark`: `left`, `center`, `right` or a set's named mark.
  - `mood`: `happy`, `confused`, `thinking`, `surprised`, `worried`, `proud`. `pose` (optional, else from mood): `idle`, `wave`, `point`, `shrug`, `hold`, `dig`. Say `kind: "thought"` allowed.
- **Events:** when a tab is opened the panel dispatches `glassbox:learn` `{ room, format }`, which achievements can use.

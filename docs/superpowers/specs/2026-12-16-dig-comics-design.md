# Dig comics: the Learn step's comics as 3D dioramas

Date: 2026-12-16. Status: design, awaiting approval.
Exploration canvas (three looks, B chosen): https://claude.ai/artifact/5rMamXoaSXtZKrbX7WdT5E

## Intent

The Comic tab's art looks like stock clip art: flat-vector people, waist up, facing the camera, in
classrooms and kitchens with nothing of the marble palace in them. The words and lessons are fine;
the look is the problem. The comics become **field reports from a dig under the museum**: a survey
crew digs through the rock that AI is made of, shown as low-poly Blender figurines in a lit 3D
diorama, one diorama per comic, each panel a camera shot inside it. It should feel like the rest of
Glassbox (the 3D museum, the statues, the Black Box), not like a second, cheaper product.

## Goals

- Every comic (34 comics, 175 panels today) is redrawn as a 3D diorama with Blender-built figures and sets.
- The stories are rewritten as digs. Each comic keeps its room's lesson, and its story beats where they fit.
- A recurring cast and world: the same four characters and the same dig sets across all comics.
- The tab still works as it does: one big panel at a time, Prev and Next, arrow keys, swipe, filmstrip,
  auto-play, "Read it as text", speech bubbles of 20 words or fewer as real text.

## Non-goals

- No change to the Read and Watch tabs, the room flow, or any lesson content outside `comic`.
- No character animation beyond posing, a camera move between panels and a light idle sway.
- No voice, no sound.

## Anti-goals (failure even if it works)

- Generic or "AI-made" looking art: soft blobby figures, random gradients, uncanny faces.
- Text baked into images (bubbles stay live text for screen readers, Read Aloud and translation).
- Making the museum slower: the comic must not run alongside the museum's own 3D at full cost.
- Breaking the 360px rule, keyboard use, or Calm Mode.

## Constraints (from CLAUDE.md)

- No framework, no build step. three.js is allowed only in named folders: add `js/learn/dig/` to that list.
- Every Blender model at most 400 KB, Draco + WebP, built by a script in `blender/models/`.
- Colors from `css/tokens.css`; sentence case; no emoji; motion through `js/motion.js` ideas and
  off when calm (`isCalm()`).
- Each JS file under about 300 lines.
- Works with no backend; offline list rebuilt with `python tools/offline.py`.
- Blender is `C:\Program Files\Blender Foundation\Blender 5.3\blender.exe` on this machine.

## Approaches considered

| | Look | Trade-off |
| --- | --- | --- |
| A. Pixel dig | Hand-placed pixel sprites, PNG sprite sheets | Cheap and warm, but the furthest from the marble palace |
| **B. Vitrine diorama (chosen)** | Low-poly Blender figures in a lit 3D set; panels are camera shots | Closest to the museum, reuses its Blender and three.js pipeline; most work per character and set |
| C. Survey plates | Engraved cross-sections, paper cut-out cast | Matches the engraved type; flat, and less striking than the 3D museum around it |

The user chose B, chose to rewrite the stories as digs rather than replay the school stories with the new
cast, and chose a world of its own rather than the Undercroft.

**Rollout (builder's call, marked; no deadline was given).** All comics switch over on one branch, with no
period where the old SVG comics and the new ones coexist. The work goes in a vertical slice first: the crew,
the `trench` set, the engine and one rewritten comic (I.3) end to end, shown for review, before the other five
sets and 33 comics.

## The world

**The Survey.** Far from the museum, at its own quarry, a crew cuts down through layers of rock; the museum
shows each of their digs as a diorama in a glass case. This is **not the Undercroft** (wing VI, the walkable dig
under the rotunda): the sets must not look like it, so they leave out its iron, brass and turquoise kit and use
warm lantern ochre, walnut timber and amethyst crystal instead. The crew appear only in the comics. The
Undercroft's rooms (U.1 to U.4) get dig comics like any other room. Each comic is one dig:
a question, a find, a mistake, what they learn. Metaphors the writing can lean on (never forced):
strata are a network's layers, a core sample is one trip from question to answer, fossils are the
training data, crystal growth is learning, fool's gold is a confident wrong answer, an assay is a test.

**The crew** (`who` values):

| who | Name | Role in stories | Look |
| --- | --- | --- | --- |
| `pip` | Pip | Apprentice; asks the visitor's questions, makes the beginner's mistake | Yellow hard hat with a headlamp, orange vest with a reflective band |
| `mica` | Mica | Field engineer; builds and trusts the instruments | Sapphire overalls, goggles pushed up, tool belt, a field tablet |
| `flint` | Professor Flint | Lead geologist; has seen every kind of fool's gold | Copper-brown coat, wide-brim hat, rock hammer, grey beard |
| `geode` | Geode | The survey's AI: a split rock with a crystal mind and one glowing eye; hovers | Rough grey-brown shell, amethyst crystals, one gold eye |

Geode is the "chatbot" role of today's stories: helpful, fast, sometimes confidently wrong.

**The sets** (`set` values), each one Blender diorama on a walnut plinth with a gilt rim under glass,
lit by lanterns:

| set | What it is | Good for |
| --- | --- | --- |
| `trench` | A cut wall of coloured rock layers, timber props, a ladder up to daylight | Layers, how models are built, the default |
| `cave` | A crystal cave, crystals glowing in clusters | Learning, training, growth |
| `fossils` | A gallery of fossils pressed into the rock, labels on pins | Training data, sources, memory, bias in what was kept |
| `camp` | The survey tent: field desk, maps, lantern, crates, a chalk board | Planning, writing, homework-like stories, people and rules |
| `drill` | The core-drill rig and racks of core samples | One input to one output, prompts and replies |
| `assay` | The assay bench: scales, sieves, sample jars, a loupe | Testing, checking claims, measuring, fairness |

## Comic data (replaces the old shape)

```json
"comic": {
  "title": "The layer that saw edges",
  "set": "trench",
  "panels": [
    {
      "set": "cave",
      "shot": "wide",
      "cast": [
        { "who": "pip", "mood": "confused", "mark": "left" },
        { "who": "geode", "mood": "happy", "mark": "right", "pose": "point" }
      ],
      "say": [
        { "who": "pip", "text": "Why does the rock change colour every few steps?" },
        { "who": "geode", "text": "Each layer learned one thing. Deeper layers learned bigger things.", "kind": "thought" }
      ],
      "caption": "Optional narrator line."
    }
  ]
}
```

- `set` on the comic is the default; a panel may name another (at most two sets per comic, so a comic loads at most two set models).
- `shot`: `wide` (the whole diorama, default), `medium` (the people from the knees up), `close` (the first speaker's head and shoulders), `over` (over the first cast member's shoulder toward the second), `low` (from the floor, looking up), `top` (from above, for maps and benches). Each set defines the camera for each shot and mark.
- `mark`: `left`, `center`, `right`, or a set's named spot (`ladder`, `bench`, `rig`); at most three cast per panel.
- `mood`: `happy`, `confused`, `thinking`, `surprised`, `worried`, `proud` (as today).
- `pose` (optional, else from mood as today): `idle`, `wave`, `point`, `shrug`, `hold` (holds their tool up: Pip's lamp, Mica's tablet, Flint's loupe), `dig`.
- `say` and `caption` as today: 20 words or fewer per bubble, `kind: "thought"` allowed. 4–6 panels per comic.

A checker, `tools/comic-check.mjs` (run with node), fails on an unknown `who`, `set`, `shot`, `mark`,
`mood` or `pose`, a bubble over 20 words, a speaker not in the panel's cast, more than three cast,
more than two sets, or a panel count outside 4–6.

## How it is built

**Models (Blender, `blender/models/dig.py` plus a shared kit like `menagerie_kit.py`).**
- `models/dig-crew.glb`: the four figures, each a node tree with named parts so code can pose them:
  `<who>` root, `<who>-head`, `<who>-arm-l`, `<who>-arm-r` (origins at the shoulders), and one face
  node per mood (`<who>-face-happy` …) of which code shows one. Geode's mood is its eye and crystal
  glow plus a tilt, so it has `geode-eye` and `geode-crystals` instead of faces. Tools (`pip-lamp`,
  `mica-tablet`, `flint-loupe`, a pick) are separate nodes parented to the right hand.
- `models/dig-<set>.glb`: one per set, with empty nodes named `mark-left`, `mark-center`,
  `mark-right`, any named marks, `light-*` for lanterns, and `cam-<shot>` cameras whose framing the
  engine uses (code may nudge a camera so the speakers fit).
- Same rules as the other models: bevelled low-poly parts, flat-ish colours from the palette, baked
  ambient occlusion, Draco + WebP, 400 KB max each.

**Engine (`js/learn/dig/`, replaces the SVG art).**
- `stage.js`: one three.js renderer for the open comic, sized to the 16:10 frame; renders on demand
  (a camera move, the idle sway) and stops when the tab, panel or page is hidden; disposed when the Comic tab closes.
- `world.js`: loads the comic's set and the crew with its own small GLTF + Draco loader (builder's call, marked: importing `loadGLB` from `js/museum/models/glb.js` would pull `lighting.js`, `decor.js` and most of the museum onto `room.html`), places the cast on their marks, applies poses and moods.
- `shots.js`: the camera for a panel (the set's `cam-<shot>`, adjusted to frame the cast) and the move between panels.
- `comic.js` keeps the shell (buttons, keys, swipe, filmstrip, auto-play, text description, "Read it as text").
  The existing bubble layout in `comic-stage.js` (`layoutWords`: bubbles over the art with tails, or under the art when narrow) stays,
  fed each speaker's head position projected from 3D to the frame.
- Old SVG files go: `comic-cast.js`, `comic-poses.js`, `comic-scenes.js`; `comic-motion.js` becomes the camera's motion. Their `--cm-*` tokens are trimmed to what the bubbles still use.

**Motion.** Between panels in one set the camera glides to the next shot (about 700 ms, `EASE.glide`); a set change cuts through
a short lantern-dark fade. Cast who change pose ease into it. Idle: figures breathe slightly, Geode hovers and its eye pulses, lanterns flicker.
Calm Mode and reduced motion: cuts only, no idle. This replaces the page-turn.

**Filmstrip thumbnails.** After the set loads, the stage renders each panel's shot once, small, into an image for its thumbnail.

**Fallbacks.**
- Low performance mode: live 3D still shows, but each panel is drawn once (no idle, no glide; a cut), at a lower pixel ratio.
- No WebGL, or a model fails to load: the tab opens on "Read it as text" (the panels as captions and bubbles, already built), with a short note.
- Loading: the frame shows a plinth-and-glass placeholder in CSS until the first frame is drawn.

**The museum behind it.** On `index.html` the museum keeps drawing behind an open room. While a comic's stage is live,
`main.js` stops drawing (as it already does in Low performance mode with a room open) and resumes when the comic closes.
The comic dispatches `glassbox:comic` `{ live: true | false }`.

**Pages.** The room panel runs on `index.html` (has the three.js importmap) and `room.html` (does not). `room.html` gets the same importmap.

## Content

All 34 comics are rewritten as digs (175 panels today; 4–6 each). Each keeps the lesson its room teaches,
the same kind of turn (a mistake, a check, a fix), and its beats where they fit. Lines stay plain, short and
school-age friendly. Sources and other lesson parts are untouched. Run `tools/comic-check.mjs` on all of them.

## CLAUDE.md changes

- Rules: three.js is also allowed in `js/learn/dig/`; the Blender path is the one above.
- Files table: replace the comic row with the dig engine files, add `models/dig-*.glb` and `blender/models/dig.py`.
- Lessons section: replace the comic schema (cast, scenes, moods, poses) with the one above, and the cast list with the crew.
- Visitor Desk row "Lesson comics and figures" reworded for 3D models.

## Left to the builder

- Exact proportions, palettes and face designs of the crew, within the looks above and the token palette.
- Each set's layout, marks and camera framings.
- How many stories move to which set, and story-level writing choices.
- File split inside `js/learn/dig/` if a file nears 300 lines.

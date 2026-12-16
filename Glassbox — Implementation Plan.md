# Glassbox — Implementation Plan

Nov 30, 2026 · Nekhil Saxena

A plain static site that looks like a museum, with a tiny Supabase backend for field trips only. Rooms are data files; five reusable widgets do all the interaction.

## Ground rules

1. **No framework, no build step.** Plain HTML, CSS and JavaScript modules. Open a file, edit it, refresh.
2. **Rooms are data, not code.** Each room is one JSON file. Adding a room means writing, not programming.
3. **Five widgets do all the interaction.** Every game type is one of them with different content.
4. **The backend is only for field trips.** Everything a solo visitor does works with no internet connection to Supabase.
5. **Visuals get the time.** Renders, type and motion are where the effort goes; code stays boring on purpose.
6. **Live from day one.** The site is deployed in week 1 and every change ships to the real URL.

## Stack

One dependency total. Everything else is built in to the browser.

| Piece | Choice | Why | Needs your OK |
| --- | --- | --- | --- |
| Pages | Plain HTML + CSS + JS modules | Nothing to configure or break | No |
| Fonts | Libre Caslon Text + Schibsted Grotesk (Google Fonts) | Museum wall text + wayfinding signs | No (free license, list on Visitor Desk) |
| Backend | Supabase (Postgres, auth, storage) | Field trips, teacher rooms, uploads | Yes: `@supabase/supabase-js` |
| Hosting | Vercel, Hobby plan (static) | Free, deploys on every push, a preview link for every branch | Chosen |
| Motion | CSS, scroll-driven animations, view transitions and `js/motion.js` (Web Animations API) | No animation library needed | No |
| Read Aloud | Browser speech (Web Speech API) | Built in, no recordings to make | No |
| Certificate | A print-styled page with an ID | Prints to PDF from any browser | No |

**Cut to keep it simple:** TensorFlow.js (Train & Break uses pre-drawn cards instead of a webcam), GSAP, QR libraries, offline/PWA, full Spanish translation. Any of these can come back later if there's time.

## Pages

Nine pages. Wing and room pages are templates that load their content from data files.

| Page | File | What's on it | Visual centerpiece |
| --- | --- | --- | --- |
| Lobby (home) | `index.html` | Map, Black Box, three wing bands, audio guide, field trip teaser, Visitor Desk footer | Isometric museum map render |
| Wing | `wing.html?w=1` | Wing intro, six rooms + escape room, latch progress | Wing object render on wing color |
| Room | `room.html?id=I.4` | Wall text, the room's widget, "before you leave" question, card earned | Full room render as the page background |
| Passport | `passport.html` | Ticket punches, rank, card collection, notebook, certificate, Freeplay | Stamped ticket and card wall |
| Freeplay | `freeplay.html` | Random questions from every room, streak | Rotating object renders |
| Certificate | `certificate.html?id=` | Printable certificate with an ID | Engraved-style layout |
| Join a trip | `join.html` | Code + nickname, nothing else | Field trip pass |
| Teacher | `trip.html` | Roster grid, Lost & Found, House Rules, room builder, exhibit review | Pass + wing colors |
| Visitor Desk | `desk.html` | References, permissions, Copyright Checklist, AI Reflection | Museum info desk |

The header, footer and Calm Mode switch are one small shared script so they're written once.

## Visual system

Every color on the page comes from the renders, so the site and the 3D feel like one place.

| Token | Value | Used for |
| --- | --- | --- |
| Paper | `#E8E2D6` | Page background, the museum floor |
| Ink | `#1B1916` | Text, header, footer |
| Wing I green | `#4E6B54` | Wing I bands, buttons, punches |
| Wing II indigo | `#4A5272` | Wing II |
| Wing III oxblood | `#7E3A2E` | Wing III |
| Lamp | `#C56A24` | The one highlight color: pins, "you are here", gold punch |
| Display + wall text | Libre Caslon Text | Headlines and lesson text, like museum wall vinyl |
| Signs + UI | Schibsted Grotesk | Room numbers, buttons, labels |

**Render rules**

- Objects render with a transparent background and real shadows, so they sit on any wing color.
- Room pages use a full render as the background, and the page color is sampled from its wall.
- Every render ships as WebP, at most 400 KB, with a small blurred preview loading first.

**Motion: the museum comes alive** (replaces the five-moment rule, 2026-12-15)

Motion is part of every transition and always says where something came from or what just happened:

1. An exhibit's glass panel unfolds out of the exhibit on screen, with a sheen across the glass, and folds back into it on close.
2. Steps turn like vellum pages; a gold bead travels the rail to the current step.
3. A right answer is gilded from where it was pressed and a check is engraved in; a wrong one cracks and shudders.
4. The reward counts up, the ticket punch thuds in, the card flips and flies into the passport.
5. Pages open like gallery doors (cross-document view transitions); sections rise from behind a plinth edge as you scroll; the marble veins drift behind.
6. Cards tilt toward the pointer and catch the light; buttons catch a band of sheen.

`js/motion.js` drives it on the Web Animations API. Calm Mode and the reduced-motion setting turn all of it off.

## Widgets

Five widgets cover all 12 game types. Each one reads its content from the room's JSON file. Teachers get the same five in the room builder.

| Widget | How it plays | Rooms that use it |
| --- | --- | --- |
| **Sliders** | Move knobs, watch a result change live | I.3 Neuron, I.4 Next-Word, I.5 Restoration, III.2 Whose Data, III.5 Cost of a Prompt |
| **Sorter** | Drag cards into labeled bins, then reveal | I.1 Is It AI?, I.2 Pattern Detective, II.6 The Right Tool |
| **Case File** | Inspect items and flag what's fake or risky | I.6 Confidently Wrong, II.3 Source or Sorcery, III.3 Data Shadow, III.4 Forgery Wing |
| **Story** | Branching scenes with choices and consequences | II.2 Tutor vs. Answer, III.1 The Line, Escape: The Hearing |
| **Builder** | Fill in a form that's checked against a list of rules | II.1 Prompt Workshop, II.4 Notes to Quiz, II.5 Debug Buddy, III.6 House Rules, final Build an Exhibit |

**Escape rooms** are not a sixth widget. Each is three short puzzles built from the widgets above, plus a lock that opens when all three are solved.

**Every room page also has**, built into the template rather than a widget: wall text, a Predict question before the widget, a "before you leave" question after it, and the card you earn.

Build order for widgets: Sliders first (it powers Room I.4, the showcase room), then Sorter, Case File, Story, Builder.

## Data

A room is one file. This is the whole shape:

```json
{
  "id": "I.4",
  "wing": 1,
  "title": "How chatbots write",
  "render": "rooms/i4.webp",
  "hook": "How does a chatbot decide what to say next?",
  "predict": { "q": "...", "options": ["..."], "answer": 1 },
  "wallText": ["...", "..."],
  "widget": { "type": "sliders", "config": { } },
  "check": { "q": "...", "options": ["..."], "answer": 1, "why": "..." },
  "card": { "title": "Temperature", "back": "..." },
  "sources": ["..."]
}
```

- **Freeplay** pulls from every room's `predict` and `check` plus a `questions.json` bank (aim for 10 per room).
- **Progress** lives in the browser under one key, `glassbox.v1`: rooms done, punches, cards, XP, notebook lines.
- **Save code** = that progress squeezed into a short text code the visitor can paste on another device.
- **Curator Key** (for judges) = a link like `?key=curator` that marks everything unlocked, so the certificate, Freeplay and the Vault can be shown.

## Backend

Four tables and one storage bucket. Nothing else.

| Table | Holds | Who can write |
| --- | --- | --- |
| `trips` | Trip name, 6-letter code, route, house rules | The teacher who made it |
| `visitors` | Nickname, trip, progress JSON | Each student, their own row only |
| `rooms` | Teacher-made rooms (same JSON shape as museum rooms) | The trip's teacher |
| `exhibits` | Student-built exhibits + approved yes/no | Student creates, teacher approves |

- **Bucket `uploads`:** teacher images and readings, 5 MB per file, visible only to that trip.
- **Sign-in:** teachers with Google or an email link; students sign in anonymously after entering a code and nickname. No student emails.
- **Security:** row-level rules so teachers see only their trips and students see only their own row.
- **Demo trip:** seeded with sample visitors and clearly labeled, with a one-click "Open demo trip" so judges never log in.
- **Keep-alive:** Supabase pauses Free projects after a week of low activity, so a scheduled ping runs during development, and the project moves to Pro ($25/month) around judging.
- **Fallback:** if Supabase is unreachable, the museum still works fully; only the field trip pages show a notice.

**Cut:** live phone voting during Guided Tour. Guided Tour becomes the teacher presenting a room on the projector.

## Folder layout

```text
glassbox/
  index.html  wing.html  room.html  passport.html  freeplay.html
  certificate.html  join.html  trip.html  desk.html
  css/
    tokens.css        colors, fonts, spacing
    site.css          header, footer, layout, motion
  js/
    shell.js          header, footer, Calm Mode, Read Aloud
    progress.js       save/load progress, save code, Curator Key
    room.js           loads a room file and runs its widget
    supabase.js       the only file that talks to the backend
    widgets/
      sliders.js  sorter.js  casefile.js  story.js  builder.js
  data/
    rooms/            I.1.json ... III.6.json, escapes
    questions.json    Freeplay bank
    failures.json     Hall of Failures
  img/
    map/  rooms/  objects/  cards/
  docs/
    copyright-checklist.pdf  ai-reflection.pdf
```

Rule: any widget file stays under about 300 lines. If one grows past that, the game is too complicated.

## Blender asset list

One Blender file per wing: same wall, lights and camera, with only the object on the plinth swapped per room. That keeps 21 room renders down to 3 setups.

| Asset | How many | Format | Where it shows |
| --- | --- | --- | --- |
| Museum map (cutaway) | 1, plus 3 "wing lit" overlays | Transparent WebP | Lobby hero, progress |
| Black Box | 4 states: 0 to 3 latches open | Transparent WebP | Lobby, Passport |
| Wing objects | 3 | Transparent WebP | Wing bands, wing pages |
| Room backgrounds | 18 rooms + 3 escape rooms | WebP, 1920 × 1500 | Room pages |
| Card fronts | About 24 | Square crops of room objects | Card collection |
| Certificate seal | 1 | Transparent WebP | Certificate |

The render script from the mockup already does the transparent-shadow trick, so start from it.

## Build order

Weeks are estimates from the start date. Writing and renders run alongside the code from week 1, because they take longest.

1. **Week 1: Shell.** Repo, `tokens.css`, header and footer, all nine pages as empty shells, deployed to the live URL.
   - Done when: every page loads on desktop and phone, with no broken links.
2. **Weeks 2–3: One perfect room.** Lobby with the map, the room template, the Sliders widget, Room I.4 complete, ticket punch.
   - Done when: Room I.4 looks like the mockup and plays start to finish on a phone.
3. **Weeks 3–5: Wing I.** Sorter, Case File and Story widgets; rooms I.1 to I.6 plus The Server Room; Passport with cards.
   - Done when: a stranger can finish Wing I alone and earn a latch.
4. **Weeks 5–7: Wings II and III.** The Builder widget; the remaining rooms are mostly JSON writing plus renders.
   - Done when: all 18 rooms and 3 escape rooms work.
5. **Weeks 7–8: Field trips.** Supabase tables, join page, teacher page, room builder, uploads, seeded demo trip.
   - Done when: two phones join a trip and show up on the teacher's grid.
6. **Weeks 8–9: Endgame.** Black Box states, certificate, Freeplay, Hall of Failures, the Vault, Calm Mode, Read Aloud.
   - Done when: the Curator Key shows everything in under 3 minutes.
7. **Weeks 9–10: Polish.** Visitor Desk and both PDFs, spelling pass, Chrome/Edge/Firefox/phone testing, image sizes.
   - Done when: the judge checklist below is all ticked.

If time runs short, cut in this order: Vault, Hall of Failures, room builder (keep uploads), Wing III escape room.

## Judge checklist

- [ ] Live URL loads in under 3 seconds on school Wi-Fi
- [ ] No login needed anywhere except the teacher's own trip
- [ ] "Open demo trip" and the Curator Key both work from the homepage
- [ ] Highlights Tour reaches all 3 wings, the gamification and the Visitor Desk in 3 minutes
- [ ] Zero broken links or images (run a link checker)
- [ ] Works in Chrome, Edge and Firefox, and on a phone
- [ ] Every fact has a source on the Visitor Desk
- [ ] Visitor Desk has all four items: sources, permissions, Copyright Checklist, AI Reflection
- [ ] Spelling and grammar pass on every room file
- [ ] Supabase on Pro (no pausing) during the judging window
- [ ] Offline copy of the site on the demo laptop

## Open decisions

- [ ] Approve `@supabase/supabase-js`
- [ ] Host: Vercel (chosen). Keep total image weight low so the free usage limits never run out near judging
- [ ] Confirm the rulebook allows outside libraries and services
- [ ] Confirm the Georgia state submission date, then put real dates on the build order
- [ ] Decide who writes rooms and who renders

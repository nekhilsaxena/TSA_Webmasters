// Achievements: engraved plaques with four tiers, secret badges, and the unlock moment.
// Loaded on every page by shell.js. Storage key glassbox.achievements. No DOM until the body exists.
//   import * as A from './achievements.js';
//   A.list()  A.status(id)  A.name() / A.setName(text)  A.fit(id, tier)  A.onChange(fn)
// Events in: P.onChange, glassbox:open, glassbox:answer, glassbox:secret, glassbox:train,
//   glassbox:widget, glassbox:settings, glassbox:menagerie, museumNav.onArrive. Event out: glassbox:achievement { id, tier }.
import * as P from './progress.js';
import * as S from './settings.js';
import * as M from './learn/mastery.js';

const KEY = 'glassbox.achievements';
export const TIERS = ['Unearned', 'Bronze', 'Silver', 'Gold', 'Marble and gold'];
const TIER_XP = [0, 15, 20, 30, 50];
const SECRET_XP = 40;
const RANK_AT = Object.fromEntries(P.RANK_LIST.map((r, i) => [r.name, i]));

/* ---------- Icons: one stroked path each, 24x24 (also drawn on the 3D plaque via Path2D) ---------- */
export const ICONS = {
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  door: 'M6 21V4h12v17M3 21h18M14 12h1',
  star: 'M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.3l-5.5 3 1-6.2L3 9.7l6.2-.9z',
  lens: 'M10 4a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM14.5 14.5L20 20',
  thermo: 'M10 4a2 2 0 0 1 4 0v9.5a4 4 0 1 1-4 0zM12 9v7',
  flame: 'M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 3 3 5 1-2 1-6 1-9z',
  loop: 'M7 9a3 3 0 1 0 0 6c3 0 7-6 10-6a3 3 0 1 1 0 6c-3 0-7-6-10-6z',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h3v3H8z',
  key: 'M3 12a4 4 0 1 0 8 0 4 4 0 0 0-8 0zM11 12h10M17 12v3M20 12v3',
  latch: 'M6 11h12v10H6zM9 11V7a3 3 0 0 1 6 0M12 15v2',
  flask: 'M9 3h6M10 3v6l-5 10h14l-5-10V3M7 15h10',
  chart: 'M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6',
  target: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2z',
  compass: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15.5 8.5l-2 5-5 2 2-5z',
  cards: 'M7 4h10v16H7zM4 7v12M20 7v12',
  quill: 'M20 4C12 4 7 9 5 19M5 19l4-4M20 4c0 6-4 10-11 11',
  cross: 'M12 2v6M12 16v6M2 12h6M16 12h6M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  again: 'M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5',
  book: 'M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h12M9 8h6',
  wrench: 'M15 4a4 4 0 0 0-1 5l-9 9 2 2 9-9a4 4 0 0 0 5-1l-2.5-.5-.5-2.5-2.5-.5z',
  crown: 'M3 19h18M4 16L3 7l5 4 4-6 4 6 5-4-1 9z',
  beam: 'M12 2v4M8 22l2-14h4l2 14M5 22h14',
  duck: 'M5 14c0 4 3 6 8 6s7-2 7-6c0-2-2-3-4-3 1-1 1-2 1-3a4 4 0 0 0-8 0c0 1 0 2 1 3H5zM16 7h4',
  gear: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2',
  gavel: 'M13 3l7 7M9 7l7 7M11 5l-4 4 5 5 4-4M9 12l-6 6 2 2 6-6M3 22h10',
  arch: 'M5 21V10a7 7 0 0 1 14 0v11zM12 3v18M5 13h14',
  screw: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM7.8 7.8l8.4 8.4',
  fossil: 'M12 12a1.5 1.5 0 1 1 1.5 1.5A3 3 0 1 1 10.5 10.5 4.5 4.5 0 1 1 16.5 15 6.5 6.5 0 1 1 8 7.5M4 20h16',
  critter: 'M5 18a7 6.5 0 0 1 14 0zM9.5 14v.5M14.5 14v.5M9.5 11.5L7 5M14.5 11.5L17 5',
  moon: 'M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z',
  pad: 'M6 9h12a4 4 0 0 1 0 8c-2 0-3-2-6-2s-4 2-6 2a4 4 0 0 1 0-8zM8 11v4M6 13h4M16 12h1M18 14h1',
  letter: 'M4 20L10 4h2l6 16M7 14h8',
  ask: 'M9 9a3 3 0 1 1 4 2.8c-.8.4-1 1-1 2.2M12 18v.5',
  square: 'M4 3v17h17M4 8h3M4 12h2M4 16h3M8 20v-3M12 20v-2M16 20v-3M8 7l9 9',
};

/* ---------- Definitions ----------
   need: four steps, bronze to marble. A number is a count of `metric`; 'rank:Name' means reach that rank;
   { text, ok(c, value), have(c), of, unit } is any other test. Bronze takes real effort; silver, gold and
   marble are roughly 3x, 6x and 10x bronze, capped by what the museum holds, or gated by the top ranks. */
const R = (n) => `rank:${n}`;
const wingsWhere = (fn) => [1, 2, 3].filter(fn).length;
const roomsDone = (c) => P.ALL_ROOMS.filter((id) => c.s.rooms[id]?.done).length;
const longestRun = (dates) => {
  const days = [...new Set(dates)].map((d) => Math.round(Date.parse(d) / 864e5)).filter(Number.isFinite).sort((a, b) => a - b);
  let best = 0, run = 0;
  days.forEach((d, i) => { run = i && d === days[i - 1] + 1 ? run + 1 : 1; best = Math.max(best, run); });
  return best;
};
// The marble tier of one-off plaques: the top rank with the whole museum behind you.
const MASTER = { text: 'Reach Director with all 18 rooms and 3 latches done', ok: (c) => c.rank >= 4 && roomsDone(c) === 18 && c.s.latches.length === 3 };
const TOP = [R('Curator'), R('Director'), MASTER];

// The Menagerie keeps its own save (js/menagerie/store.js); read it plainly so this file needs no game code.
const menagerie = () => { try { return JSON.parse(localStorage.getItem('glassbox.menagerie')) || {}; } catch { return {}; } };

export const DEFS = [
  { id: 'first-guess', title: 'Forecaster', icon: 'eye', what: 'Call predictions right before a room explains itself.', unit: 'right predictions', need: [5, 10, 15, 18], metric: (c) => Object.values(c.s.rooms).filter((r) => r.predict).length },
  { id: 'opening-day', title: 'Room by room', icon: 'door', what: 'Finish rooms across the three wings.', unit: 'rooms finished', need: [6, 12, 18, R('Director')], metric: roomsDone },
  { id: 'perfect-wing', title: 'Perfect wing', icon: 'star', what: 'Get all six check questions right in one wing.', unit: 'perfect wings', need: [1, 2, 3, R('Director')], metric: (c) => wingsWhere((w) => P.ROOM_IDS[w].every((id) => c.s.rooms[id]?.check)) },
  { id: 'fact-checker', title: 'Fact checker', icon: 'lens', what: 'Flag every fake in a casefile without a single miss.', unit: 'perfect casefiles', need: [2, 6, 12, 20], metric: (c) => c.a.n.cleanCases },
  { id: 'temperature-tamer', title: 'Temperature tamer', icon: 'thermo', what: 'Finish I.4, the temperature room, and get its last question right.', unit: '', need: [1, ...TOP], metric: (c) => (c.s.rooms['I.4']?.done && c.s.rooms['I.4']?.check ? 1 : 0) },
  { id: 'on-a-roll', title: 'On a roll', icon: 'flame', what: 'Answer 10 Freeplay questions in a row.', unit: 'in a row', need: [10, 15, 20, R('Director')], metric: () => M.best() },
  { id: 'unbroken', title: 'Unbroken', icon: 'loop', what: 'Stretch a Freeplay streak to 25.', unit: 'in a row', need: [25, 35, 50, 75], metric: () => M.best() },
  { id: 'relic-hunter', title: 'Relic hunter', icon: 'star', what: 'Score points in one game of Relic rush.', unit: 'points', need: [200, 500, 900, 1400], metric: () => { try { return JSON.parse(localStorage.getItem('glassbox.relic'))?.best || 0; } catch { return 0; } } },
  { id: 'daily-regular', title: 'Daily regular', icon: 'calendar', what: 'Play the daily challenge three days running.', unit: 'days in a row', need: [3, 9, 18, 30], metric: (c) => longestRun(Object.keys(c.daily)) },
  { id: 'escape-artist', title: 'Escape artist', icon: 'key', what: 'Break out of an escape room.', unit: 'escape rooms', need: [1, 2, 3, R('Director')], metric: (c) => c.s.latches.length },
  { id: 'the-opener', title: 'The opener', icon: 'latch', what: 'Open all three latches on the Black Box.', unit: 'latches', need: [3, ...TOP], metric: (c) => c.s.latches.length },
  { id: 'lab-rat', title: 'Lab rat', icon: 'flask', what: 'Train models at two different Lab stations.', unit: 'models trained', metric: (c) => c.a.n.trains,
    need: [{ text: 'Train at 2 different stations', ok: (c) => c.a.n.stations.length >= 2, have: (c) => c.a.n.stations.length, of: 2, unit: 'stations' }, 6, 12, 20] },
  { id: 'data-scientist', title: 'Data scientist', icon: 'chart', what: 'Train a model at all five Lab stations.', unit: 'stations', need: [5, ...TOP], metric: (c) => c.a.n.stations.length },
  { id: 'deep-roots', title: 'Deep roots', icon: 'target', what: 'Reach 80% mastery across a wing in Freeplay.', unit: 'wings at 80%', need: [1, 2, 3, R('Director')], metric: () => wingsWhere((w) => M.average(P.ROOM_IDS[w]) >= 0.8) },
  { id: 'grand-tour', title: 'Grand tour', icon: 'compass', what: 'Visit every exhibit, upstairs Lab included.', unit: 'exhibits visited', need: [12, 18, 24, 27], metric: (c) => c.a.n.visited.length },
  { id: 'collector', title: 'Card collector', icon: 'cards', what: 'Turn over the cards you earn in each room.', unit: 'cards', need: [6, 12, 18, 21], metric: (c) => c.s.cards.length },
  { id: 'note-taker', title: 'Note taker', icon: 'quill', what: 'Save lines to your notebook at the end of rooms.', unit: 'notes', need: [5, 15, 30, 50], metric: (c) => c.s.notes.length },
  { id: 'sharp-eye', title: 'Sharp eye', icon: 'cross', what: 'Answer questions correctly in rooms and Freeplay.', unit: 'right answers', need: [25, 75, 150, 250], metric: (c) => c.a.n.right },
  { id: 'comeback', title: 'Comeback', icon: 'again', what: 'Miss a question, then get that room right later.', unit: 'comebacks', need: [3, 9, 18, 30], metric: (c) => c.a.n.comebacks },
  { id: 'full-passport', title: 'Full passport', icon: 'book', what: 'Finish all eighteen rooms and earn the certificate.', unit: 'rooms', need: [18, ...TOP], metric: roomsDone },
  { id: 'workshop', title: 'Master builder', icon: 'square', what: 'Finish the rooms of the Workshop, upstairs beside the Lab.', unit: 'Workshop rooms', need: [2, 4, 6, R('Director')], metric: (c) => P.ROOM_IDS[5].filter((id) => c.s.rooms[id]?.done).length },
  { id: 'keeper', title: 'Keeper of the Menagerie', icon: 'eye', what: 'Raise creatures that pass their job and fill the Menagerie\u2019s cases.', unit: 'creatures', need: [1, 5, 12, 25], metric: () => menagerie().cases?.length || 0 },
  { id: 'small-and-good', title: 'Small and good', icon: 'target', what: 'Earn gold seals: a job done at or under par on neurons and energy.', unit: 'gold seals', need: [1, 3, 8, 15], metric: () => (menagerie().cases || []).filter((c) => c.seal).length },
  { id: 'tool-tester', title: 'Tool tester', icon: 'wrench', what: 'Finish the Tool Gallery in Wing II.', unit: '', need: [1, ...TOP], metric: (c) => (c.s.rooms['II.T']?.done ? 1 : 0) },
  { id: 'rising', title: 'Rising rank', icon: 'crown', what: 'Climb the museum ranks with XP.', unit: '', need: [R('Docent'), ...TOP], metric: () => 0 },
  // Secret plaques: hidden as ??? until found, each behind a deliberate action. Bronze on discovery, then the top ranks.
  { id: 'oculus', secret: true, title: 'Light reader', icon: 'beam', hint: 'Look up where the light comes in.', what: 'Clicked the beam of light under the rotunda oculus.' },
  { id: 'hidden-duck', secret: true, title: 'Rubber duck debugger', icon: 'duck', hint: 'Someone left a friend among the books.', what: 'Found the rubber duck hiding in the Reading Room.' },
  { id: 'big-gear', secret: true, title: 'Gear turner', icon: 'gear', hint: 'Some machines need three tries.', what: 'Turned the great gear in the Hall of Machines three times.' },
  { id: 'gavel', secret: true, title: 'Order in the court', icon: 'gavel', hint: 'Justice waits for a knock.', what: 'Struck the judge’s gavel in the Hall of Justice.' },
  { id: 'lab-window', secret: true, title: 'Skylight', icon: 'arch', hint: 'At the top of the stairs, look out.', what: 'Looked out the window at the top of the Lab stairs.' },
  { id: 'loose-screw', secret: true, title: 'Handy', icon: 'screw', hint: 'Something in the Workshop is coming loose.', what: 'Tightened the loose screw in the Workshop.' },
  { id: 'fossil', secret: true, title: 'Fossil hunter', icon: 'fossil', hint: 'Dig into the rock below.', what: 'Found the fossil hidden in the Undercroft rock.' },
  { id: 'shy-creature', secret: true, title: 'Gentle keeper', icon: 'critter', hint: 'Some creatures hide when watched. Hold still.', what: 'Caught the shy creature in the Menagerie while it peeked out.' },
  { id: 'night-owl', secret: true, title: 'Night owl', icon: 'moon', hint: 'Some lessons are learned after dark.', what: 'Finished a room between 10 pm and 5 am.' },
  { id: 'konami', secret: true, title: 'Old school', icon: 'pad', hint: 'Up, up, and a famous code.', what: 'Entered the Konami code: up up down down left right left right B A.' },
  { id: 'team-quest', secret: true, title: 'Team effort', icon: 'star', hint: 'Some goals take a whole class.', what: 'Your field trip class reached its goal together.' },
  { id: 'reading-font', secret: true, title: 'Accessibility explorer', icon: 'letter', hint: 'Settings hold more than one way to read.', what: 'Switched to a different reading font in Settings.' },
];
for (const d of DEFS) if (d.secret) { d.need = [1, ...TOP]; d.unit = ''; d.metric = (c) => (c.a.n.secrets.includes(d.id) ? 1 : 0); }
// Look up by id, built once from DEFS.
const byId = new Map(DEFS.map((d) => [d.id, d]));

/* ---------- Storage ---------- */
/** The counters the plaques measure, kept beside the tiers already earned. */
const emptyN = () => ({ right: 0, comebacks: 0, trains: 0, cleanCases: 0, stations: [], visited: [], secrets: [], missed: {} });
const empty = () => ({ got: {}, name: '', n: emptyN() });
let memory = null;
function load() {
  let s = memory;
  try { const raw = localStorage.getItem(KEY); if (raw) s = JSON.parse(raw); } catch {}
  s = { ...empty(), ...(s || {}) };
  s.n = { ...emptyN(), ...(s.n || {}) };
  return s;
}
const listeners = new Set();
function save(s) {
  memory = s;
  if (!preview()) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} }
  listeners.forEach((fn) => { try { fn(); } catch {} });
}
export const onChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

/** ?unlock=all (or the Curator Key) previews every plaque at full tier without saving anything. */
export function preview() {
  try { return new URLSearchParams(location.search).get('unlock') === 'all' || P.isCurator(); } catch { return false; }
}

/* ---------- Tiers ---------- */
/** One read of progress, plaque state, daily mastery and rank, shared by every test below. */
function context() { return { s: P.state(), a: load(), daily: (() => { try { return JSON.parse(localStorage.getItem('glassbox.mastery') || '{}').daily || {}; } catch { return {}; } })(), rank: RANK_AT[P.rank().name] ?? 0 }; }
/** A need is met when a number is reached, a rank is climbed, or a custom test says yes. */
const met = (step, value, c) => (typeof step === 'string' ? c.rank >= (RANK_AT[step.slice(5)] ?? 99) : typeof step === 'object' ? step.ok(c, value) : value >= step);
/** Walk up the four tiers while each need is met, and report the value behind them. */
function reached(def, c) {
  const value = def.metric(c);
  let tier = 0;
  while (tier < 4 && met(def.need[tier], value, c)) tier++;
  return { tier, value };
}

/** Everything a page needs to draw one plaque. */
export function status(id, c = context()) {
  const def = byId.get(id);
  const pv = preview();
  const { tier: live, value } = pv ? { tier: 4, value: 0 } : reached(def, c);
  const saved = c.a.got[id] || {};
  const tier = Math.max(live, pv ? 4 : saved.tier || 0);
  const shown = pv ? 4 : Math.min(tier, saved.shown ?? tier);
  return {
    def, id, tier, shown, value, at: saved.at || null, earned: tier > 0,
    hidden: def.secret && tier === 0, upgradeReady: tier > shown,
    steps: def.need.map((step, i) => ({ tier: i + 1, name: TIERS[i + 1], done: tier > i, text: needText(def, step) })),
    next: tier < 4 ? { name: TIERS[tier + 1], text: needText(def, def.need[tier]), progress: progressText(def, def.need[tier], value, c) } : null,
  };
}
/** True progress toward one step, such as "2 of 5 right predictions", or null for one-off steps. */
function progressText(def, step, value, c) {
  if (typeof step === 'object' && step.have) return `${Math.min(step.have(c), step.of)} of ${step.of} ${step.unit}`;
  if (typeof step === 'string') return `${P.rank().name} now`;
  if (typeof step !== 'number' || (step === 1 && !def.unit)) return null;
  return `${Math.min(value, step)} of ${step}${def.unit ? ` ${def.unit}` : ''}`;
}
function needText(def, step) {
  if (typeof step === 'object') return step.text;
  if (typeof step === 'string') return `Reach the ${step.slice(5)} rank`;
  if (def.secret) return 'Find it';
  if (!def.unit) return def.what;
  return `${step} ${def.unit}`;
}
export function list() { const c = context(); return DEFS.map((d) => status(d.id, c)); }
export function counts() {
  const all = list();
  return { earned: all.filter((x) => x.earned).length, total: all.length, secrets: all.filter((x) => x.def.secret && x.earned).length, secretTotal: all.filter((x) => x.def.secret).length };
}

/* ---------- Visitor name, engraved on every plaque ---------- */
export const name = () => (preview() && !load().name ? 'Visitor' : load().name);
export function setName(text) {
  const s = load();
  s.name = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 28);
  save(s);
}

/** Fit an earned upgrade (or show an earlier tier). Returns the tier now shown. */
export function fit(id, tier) {
  const s = load();
  const st = status(id);
  const t = Math.max(1, Math.min(st.tier, tier));
  if (!st.earned) return 0;
  s.got[id] = { ...(s.got[id] || { tier: st.tier, at: Date.now() }), shown: t };
  save(s);
  return t;
}

/* ---------- Evaluate and unlock ---------- */
let busy = false;
const queue = [];
function evaluate() {
  if (busy || preview()) return;
  busy = true;
  try {
    for (let pass = 0; pass < 4; pass++) { // XP from one plaque can lift the rank and upgrade another
      const c = context();
      const s = c.a;
      let xp = 0;
      const fresh = [];
      for (const def of DEFS) {
        const { tier } = reached(def, c);
        const had = s.got[def.id]?.tier || 0;
        if (tier <= had) continue;
        s.got[def.id] = { ...(s.got[def.id] || {}), tier, at: s.got[def.id]?.at || Date.now(), shown: s.got[def.id]?.shown ?? 1 };
        for (let t = had + 1; t <= tier; t++) xp += def.secret && t === 1 ? SECRET_XP : TIER_XP[t];
        fresh.push({ def, tier, first: had === 0 });
      }
      if (!fresh.length) break;
      save(s);
      for (const f of fresh) {
        window.dispatchEvent(new CustomEvent('glassbox:achievement', { detail: { id: f.def.id, tier: f.tier } }));
        queue.push(f);
      }
      if (xp) P.addXp(xp);
    }
  } finally { busy = false; }
  pump();
}

function bump(fn) { const s = load(); fn(s.n); save(s); evaluate(); }
export function trigger(id) {
  if (!byId.get(id)?.secret || load().n.secrets.includes(id)) return;
  bump((n) => { if (!n.secrets.includes(id)) n.secrets.push(id); });
}
const ROOMISH = /^(I|II|III)\.(\d|E|T)$|^L\.\d$/;
function visit(id) {
  if (!id || !ROOMISH.test(id)) return;
  const s = load();
  if (s.n.visited.includes(id)) return;
  bump((n) => n.visited.push(id));
}

/* ---------- The unlock moment ---------- */
export function ensureCss() {
  if (document.getElementById('gb-ach-css')) return;
  const link = document.createElement('link');
  link.id = 'gb-ach-css'; link.rel = 'stylesheet';
  link.href = new URL('../css/achievements.css', import.meta.url).href;
  document.head.append(link);
}
const calm = () => document.documentElement.hasAttribute('data-calm') || matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A small CSS plaque with the icon: used in toasts, the passport and the museum HUD. */
export function miniPlaque(st, { size = 'sm' } = {}) {
  const el = document.createElement('span');
  el.className = `ach-mini ach-mini--${size}`;
  el.dataset.tier = st.hidden ? 'secret' : String(st.earned ? st.shown || st.tier : 0);
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<svg viewBox="0 0 24 24"><path d="${ICONS[st.hidden ? 'ask' : st.def.icon]}"/></svg>`;
  return el;
}

let showing = false;
function pump() {
  if (showing || !queue.length || !document.body) return;
  ensureCss();
  showing = true;
  let items = queue.splice(0, queue.length > 3 ? queue.length : 1);
  const one = items.length === 1 ? items[0] : null;
  const st = one ? { ...status(one.def.id), shown: one.tier } : null;
  const box = document.createElement('div');
  box.className = `ach-toast${one?.def.secret && one.first ? ' ach-toast--secret' : ''}`;
  box.setAttribute('role', 'status');
  const kicker = one ? (one.def.secret && one.first ? 'Secret plaque found' : one.first ? 'Plaque earned' : `${TIERS[one.tier]} upgrade earned`) : `${items.length} plaques earned`;
  const title = one ? one.def.title : items.slice(0, 3).map((x) => x.def.title).join(', ') + (items.length > 3 ? ', and more' : '');
  box.innerHTML = `<span class="ach-toast__plaque"></span><span class="ach-toast__text"><span class="ach-toast__kicker"></span><strong class="ach-toast__title"></strong><a class="ach-toast__link" href="plaques.html${one ? `#${one.def.id}` : ''}">See it in the Plaque Hall</a></span>`;
  box.querySelector('.ach-toast__plaque').append(miniPlaque(st || { def: items[0].def, earned: true, tier: items[0].tier, shown: items[0].tier }, { size: 'md' }));
  box.querySelector('.ach-toast__kicker').textContent = kicker;
  box.querySelector('.ach-toast__title').textContent = title;
  document.body.append(box);
  chime(one?.def.secret && one.first);
  requestAnimationFrame(() => box.classList.add('is-in'));
  const hold = one?.def.secret && one.first ? 5200 : 4200;
  setTimeout(() => {
    box.classList.remove('is-in');
    setTimeout(() => { box.remove(); showing = false; pump(); }, calm() ? 0 : 420);
  }, hold);
}

let audio = null;
function chime(secret) {
  if (!S.get('sound')) return;
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const notes = secret ? [523.25, 659.25, 783.99, 1046.5] : [659.25, 987.77];
    notes.forEach((f, i) => {
      const o = audio.createOscillator(), g = audio.createGain();
      const t = audio.currentTime + i * 0.11;
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      o.connect(g).connect(audio.destination);
      o.start(t); o.stop(t + 1);
    });
  } catch {}
}

/* ---------- Listeners ---------- */
// Night owl: a room finished between 10 pm and 5 am (the finished-room count goes up at night).
const doneCount = (st) => Object.values(st?.rooms || {}).filter((r) => r.done).length;
let doneBefore = doneCount(P.state());
P.onChange((st) => {
  const done = doneCount(st);
  const hr = new Date().getHours();
  if (done > doneBefore && (hr >= 22 || hr < 5) && !P.isCurator()) trigger('night-owl');
  doneBefore = done;
  evaluate();
});
window.addEventListener('glassbox:open', (e) => visit(e.detail?.id));
window.addEventListener('glassbox:answer', (e) => {
  const { room, correct } = e.detail || {};
  bump((n) => {
    if (correct) { n.right += 1; if (room && n.missed[room]) { n.comebacks += 1; delete n.missed[room]; } }
    else if (room) n.missed[room] = 1;
  });
});
window.addEventListener('glassbox:secret', (e) => trigger(e.detail?.id));
window.addEventListener('glassbox:menagerie', () => evaluate()); // a creature handed over
// A station can fire many train events while a student tweaks it; count at most one per station every 20 seconds.
const lastTrain = new Map();
window.addEventListener('glassbox:train', (e) => {
  const st = e.detail?.station || 'lab';
  const now = Date.now();
  if (now - (lastTrain.get(st) || 0) < 20000) return;
  lastTrain.set(st, now);
  bump((n) => { n.trains += 1; if (st !== 'lab' && !n.stations.includes(st)) n.stations.push(st); });
});
window.addEventListener('glassbox:widget', (e) => {
  const d = e.detail || {};
  if (d.type === 'casefile' && d.total && d.score === d.total) bump((n) => { n.cleanCases += 1; });
});
window.addEventListener('glassbox:settings', (e) => {
  if (e.detail?.key === 'font' && e.detail.value !== 'default') trigger('reading-font'); // only a deliberate change
});
window.addEventListener('storage', (e) => { if (e.key === KEY) { memory = null; listeners.forEach((fn) => { try { fn(); } catch {} }); } });

// Konami code on any page
const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
let k = 0;
window.addEventListener('keydown', (e) => {
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  k = key === KONAMI[k] ? k + 1 : key === KONAMI[0] ? 1 : 0;
  if (k === KONAMI.length) { k = 0; trigger('konami'); }
});

// The 3D museum's nav arrives a moment after boot; watch for it for a while.
let navTries = 0;
const navTimer = setInterval(() => {
  const nav = window.museumNav;
  if (nav?.onArrive) { clearInterval(navTimer); nav.onArrive((id) => visit(typeof id === 'string' ? id : id?.id)); }
  else if (++navTries > 40) clearInterval(navTimer);
}, 500);

function start() {
  ensureCss();
  evaluate();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
else setTimeout(start, 0);

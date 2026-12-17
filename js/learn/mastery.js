// track what you know and when to review it
const KEY = 'glassbox.mastery';
export const ROOMS = [
  'I.1', 'I.2', 'I.3', 'I.4', 'I.5', 'I.6',
  'II.1', 'II.2', 'II.3', 'II.4', 'II.5', 'II.6',
  'III.1', 'III.2', 'III.3', 'III.4', 'III.5', 'III.6',
  'II.T', 'L.1', 'L.2', 'L.3', 'L.4', 'L.5', // use the written questions for these rooms
  'W.1', 'W.2', 'W.3', 'W.4', 'W.5', 'W.6',
];
const GAPS = [3, 6, 12, 24, 48]; // how many answers before it comes up again
const DAY_GAPS = [1, 2, 4, 8, 16]; // how many days to wait between reviews
const DAY = 864e5;
/** use today's local date in YYYY-MM-DD format */
export const dayKey = (t = Date.now()) => new Date(t).toLocaleDateString('en-CA');
const ALPHA = 0.3;               // how much the latest answer counts

// start with a blank progress record
const empty = () => ({ n: 0, rooms: {}, xp: 0, best: 0, daily: {}, days: {} });
let memory = null;

// use the copy in memory if storage is blocked
function load() {
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    if (raw) return { ...empty(), ...JSON.parse(raw) };
  } catch {}
  return memory ?? empty();
}
// keep both copies up to date
function save(s) {
  memory = s;
  try { globalThis.localStorage?.setItem(KEY, JSON.stringify(s)); } catch {}
}

/** save the answer and return the new mastery score */
export function record(roomId, correct) {
  if (!roomId) return 0;
  const s = load();
  s.n += 1;
  const r = s.rooms[roomId] ?? { seen: 0, right: 0, score: 0, box: 0, due: 0 };
  r.seen += 1;
  if (correct) r.right += 1;
  r.score = r.score * (1 - ALPHA) + (correct ? 1 : 0) * ALPHA;
  r.box = correct ? Math.min(r.box + 1, GAPS.length - 1) : 0;
  r.due = s.n + GAPS[r.box];
  r.dueDay = dayKey(Date.now() + DAY_GAPS[r.box] * DAY);
  r.at = Date.now();
  s.rooms[roomId] = r;
  // count correct and total answers for each day
  const day = dayKey();
  const d = (s.days ||= {})[day] || [0, 0];
  s.days[day] = [d[0] + (correct ? 1 : 0), d[1] + 1];
  save(s);
  return r.score;
}

// unseen rooms start at zero
export const mastery = (roomId) => load().rooms[roomId]?.score ?? 0;
// fill in any missing stats with zeros
export const stats = (roomId) => load().rooms[roomId] ?? { seen: 0, right: 0, score: 0, box: 0, due: 0 };

/** average the rooms to get the wing score */
export const average = (ids) => ids.reduce((a, id) => a + mastery(id), 0) / (ids.length || 1);

/** find the n rooms that need the most practice */
export function weakest(n = 3) {
  const s = load();
  return ROOMS
    .map((id) => ({ id, m: s.rooms[id]?.score ?? 0, seen: s.rooms[id]?.seen ?? 0 }))
    .sort((a, b) => a.m - b.m || a.seen - b.seen)
    .slice(0, n)
    .map((x) => x.id);
}

/** put the most overdue rooms first */
export function reviewQueue(n = 5) {
  const s = load();
  const due = Object.entries(s.rooms)
    .filter(([, r]) => r.due <= s.n)
    .sort((a, b) => a[1].due - b[1].due || a[1].score - b[1].score)
    .map(([id]) => id);
  const rest = weakest(ROOMS.length).filter((id) => !due.includes(id));
  return [...due, ...rest].slice(0, n);
}

/** find what's due today */
export function dueRooms(finished = {}) {
  const s = load();
  const today = dayKey();
  const when = (id) => s.rooms[id]?.dueDay ?? (s.rooms[id]?.at || finished[id] ? dayKey((s.rooms[id]?.at || finished[id]) + DAY) : null);
  return ROOMS.filter((id) => when(id) && when(id) <= today).sort((a, b) => (when(a) < when(b) ? -1 : 1));
}

/* keep arcade XP and best scores with mastery */
export function addXp(points) {
  const s = load();
  s.xp = (s.xp || 0) + Math.max(0, Math.round(points));
  save(s);
  return s.xp;
}
export const xp = () => load().xp || 0;
export const best = () => load().best || 0;
export function setBest(streak) {
  const s = load();
  if (streak > (s.best || 0)) { s.best = streak; save(s); return true; }
  return false;
}
/** pair each active day with correct and total attempts */
export const days = () => load().days || {};
export const daily = (date) => load().daily?.[date] ?? null;
export function setDaily(date, score) {
  const s = load();
  s.daily = { ...(s.daily || {}), [date]: Math.max(score, s.daily?.[date] ?? 0) };
  save(s);
}
export function resetMastery() { save(empty()); }
